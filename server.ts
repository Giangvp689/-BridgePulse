import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import {
  INITIAL_ALERTS,
  INITIAL_BRIDGES,
  computeDetourRoute,
  getPresetForBridge,
} from './src/data/hanoiNetwork.ts';
import type { AlertEvent, BridgeNode, BridgeStatus } from './src/types/bridge.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STATE_FILE = path.resolve(DATA_DIR, 'bridge_state.json');

interface ServerState {
  bridges: BridgeNode[];
  alerts: AlertEvent[];
}

function loadInitialState(): ServerState {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<ServerState>;
      if (Array.isArray(parsed.bridges) && Array.isArray(parsed.alerts)) {
        return {
          bridges: parsed.bridges,
          alerts: parsed.alerts,
        };
      }
    }
  } catch {
    // Fallback cleanly to initial dataset
  }
  return {
    bridges: structuredClone(INITIAL_BRIDGES),
    alerts: structuredClone(INITIAL_ALERTS),
  };
}

function persistState(state: ServerState): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf-8');
  } catch {
    // Ignore read-only filesystem edge cases
  }
}

let state: ServerState = loadInitialState();

type SseClient = {
  id: string;
  res: express.Response;
};

const sseClients = new Map<string, SseClient>();

function broadcastSse(eventName: string, payload: unknown): void {
  const dataStr = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients.values()) {
    try {
      client.res.write(dataStr);
    } catch {
      sseClients.delete(client.id);
    }
  }
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function formatNowTime(): string {
  return new Date().toLocaleTimeString('vi-VN', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function verifyDeviceToken(req: express.Request): boolean {
  const configuredToken = process.env.ESP32_INGEST_TOKEN?.trim();
  if (!configuredToken) {
    // Token not configured in environment; allow open prototype testing
    return true;
  }
  const headerToken =
    req.header('x-device-token')?.trim() ||
    req.header('authorization')?.replace(/^Bearer\s+/i, '').trim() ||
    '';

  if (!headerToken) return false;

  const a = Buffer.from(configuredToken, 'utf-8');
  const b = Buffer.from(headerToken, 'utf-8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function createApp() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      clients: sseClients.size,
      bridges: state.bridges.length,
      alerts: state.alerts.length,
    });
  });

  app.get('/api/state', (_req, res) => {
    res.json({
      bridges: state.bridges,
      alerts: state.alerts,
      tokenRequired: Boolean(process.env.ESP32_INGEST_TOKEN?.trim()),
    });
  });

  // Real-time Server-Sent Events stream for Web GIS clients
  app.get('/api/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const clientId = crypto.randomUUID();
    sseClients.set(clientId, { id: clientId, res });

    res.write(
      `event: init\ndata: ${JSON.stringify({
        bridges: state.bridges,
        alerts: state.alerts,
      })}\n\n`
    );

    const heartbeat = setInterval(() => {
      try {
        res.write(': keepalive\n\n');
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(clientId);
      }
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(clientId);
    });
  });

  /**
   * ESP32 Wi-Fi HTTP POST Telemetry Ingestion Endpoint
   * Accepts both compact ESP32 keys (node, cls, az_peak_g, defl_mm, mic_db, lat_ms)
   * and standard camelCase keys (nodeCode, bridgeId, status, peakAccelG, etc.)
   */
  app.post('/api/telemetry', (req, res) => {
    if (!verifyDeviceToken(req)) {
      res.status(401).json({
        ok: false,
        error: 'Sai hoặc thiếu mã xác thực thiết bị (x-device-token).',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawId = typeof body.bridgeId === 'string' ? body.bridgeId.trim() : '';
    const rawCode =
      typeof body.nodeCode === 'string'
        ? body.nodeCode.trim()
        : typeof body.node === 'string'
        ? body.node.trim()
        : '';

    const bridgeIdx = state.bridges.findIndex(
      (b) =>
        (rawId && b.id === rawId) ||
        (rawCode && b.code.toUpperCase() === rawCode.toUpperCase())
    );

    if (bridgeIdx === -1) {
      res.status(400).json({
        ok: false,
        error: 'Không tìm thấy mã nút cảm biến (node / bridgeId) hợp lệ trong hệ thống.',
      });
      return;
    }

    const rawStatus = body.status ?? body.cls;
    if (rawStatus !== 'normal' && rawStatus !== 'overload' && rawStatus !== 'anomaly') {
      res.status(400).json({
        ok: false,
        error: 'Trường status/cls phải là normal, overload hoặc anomaly.',
      });
      return;
    }
    const status: BridgeStatus = rawStatus;

    const current = state.bridges[bridgeIdx];
    const defaults =
      status === 'normal'
        ? {
            peak: 0.13,
            rms: 0.042,
            defl: 1.32,
            freq: current.dominantFreqHz,
            db: 56.4,
            damp: 0.051,
            conf: 0.96,
            lat: 146,
          }
        : status === 'overload'
        ? {
            peak: 0.68,
            rms: 0.258,
            defl: 8.45,
            freq: 2.85,
            db: 72.1,
            damp: 0.039,
            conf: 0.94,
            lat: 168,
          }
        : {
            peak: 0.51,
            rms: 0.174,
            defl: 5.1,
            freq: 6.2,
            db: 87.3,
            damp: 0.017,
            conf: 0.95,
            lat: 179,
          };

    const peakAccelG = clampNumber(body.peakAccelG ?? body.az_peak_g, 0.01, 8.0, defaults.peak);
    const rmsAccelG = clampNumber(body.rmsAccelG ?? body.az_rms_g, 0.005, 4.0, defaults.rms);
    const deflectionMm = clampNumber(body.deflectionMm ?? body.defl_mm, 0.1, 80.0, defaults.defl);
    const dominantFreqHz = clampNumber(body.dominantFreqHz ?? body.freq_hz, 0.5, 40.0, defaults.freq);
    const acousticImpactDb = clampNumber(
      body.acousticImpactDb ?? body.mic_db,
      30.0,
      125.0,
      defaults.db
    );
    const dampingRatio = clampNumber(body.dampingRatio ?? body.damping, 0.005, 0.3, defaults.damp);
    const confidence = clampNumber(body.confidence ?? body.conf, 0.5, 1.0, defaults.conf);
    const lastInferenceMs = Math.round(
      clampNumber(body.inferenceMs ?? body.lat_ms, 20, 299, defaults.lat)
    );

    const updatedBridge: BridgeNode = {
      ...current,
      status,
      peakAccelG: Number(peakAccelG.toFixed(3)),
      rmsAccelG: Number(rmsAccelG.toFixed(3)),
      deflectionMm: Number(deflectionMm.toFixed(2)),
      dominantFreqHz: Number(dominantFreqHz.toFixed(2)),
      acousticImpactDb: Number(acousticImpactDb.toFixed(1)),
      dampingRatio: Number(dampingRatio.toFixed(3)),
      confidence: Number(confidence.toFixed(3)),
      lastInferenceMs,
      lastUpdated: `${formatNowTime()} (Wi-Fi)`,
    };

    state.bridges[bridgeIdx] = updatedBridge;

    let newAlert: AlertEvent | null = null;
    if (status !== 'normal') {
      const preset = getPresetForBridge(updatedBridge.id);
      const route = computeDetourRoute(
        preset.originId,
        preset.destinationId,
        state.bridges,
        preset.truckWeightTons
      );

      const detourSummary =
        route.status === 'detour-active'
          ? `Phân luồng đường vòng ${route.recommendedDistanceKm} km (+${route.detourDeltaKm} km) tránh ${updatedBridge.name}`
          : `Cảnh báo hạn chế tải trọng qua ${updatedBridge.name}`;

      const payloadBytes = Buffer.byteLength(JSON.stringify(body), 'utf8');

      newAlert = {
        id: `alt-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        timestamp: formatNowTime(),
        bridgeId: updatedBridge.id,
        bridgeName: updatedBridge.name,
        nodeCode: updatedBridge.code,
        status,
        summary:
          status === 'overload'
            ? `ESP32 (${updatedBridge.code}) phát hiện xe quá tải: gia tốc ${updatedBridge.peakAccelG.toFixed(2)}g, độ võng ${updatedBridge.deflectionMm.toFixed(2)} mm.`
            : `ESP32 (${updatedBridge.code}) phát hiện va đập kim loại ${updatedBridge.acousticImpactDb.toFixed(1)} dB kèm rung dư chấn kéo dài (ζ=${updatedBridge.dampingRatio.toFixed(3)}).`,
        peakAccelG: updatedBridge.peakAccelG,
        deflectionMm: updatedBridge.deflectionMm,
        acousticImpactDb: updatedBridge.acousticImpactDb,
        inferenceLatencyMs: updatedBridge.lastInferenceMs,
        payloadBytes: Math.max(64, payloadBytes),
        detourSummary,
        acknowledged: false,
      };

      state.alerts = [newAlert, ...state.alerts].slice(0, 40);
    }

    persistState(state);

    const source = body.source === 'ui' ? 'ui' : 'esp32-wifi';
    broadcastSse('telemetry', {
      bridge: updatedBridge,
      alert: newAlert,
      source,
    });

    res.status(200).json({
      ok: true,
      bridge: updatedBridge,
      alert: newAlert,
      connectedClients: sseClients.size,
    });
  });

  app.post('/api/alerts/:id/ack', (req, res) => {
    const alertId = req.params.id;
    const found = state.alerts.find((a) => a.id === alertId);
    if (!found) {
      res.status(404).json({ ok: false, error: 'Không tìm thấy cảnh báo.' });
      return;
    }
    found.acknowledged = true;
    persistState(state);
    broadcastSse('alert:ack', { alertId });
    res.json({ ok: true, alert: found });
  });

  app.post('/api/state/reset', (_req, res) => {
    state = {
      bridges: structuredClone(INITIAL_BRIDGES),
      alerts: structuredClone(INITIAL_ALERTS),
    };
    persistState(state);
    broadcastSse('state:reset', state);
    res.json({ ok: true, ...state });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BridgePulse Web GIS server listening on http://0.0.0.0:${PORT}`);
  });
}

void createApp();
