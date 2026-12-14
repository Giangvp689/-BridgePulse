import { useEffect, useState } from 'react';
import {
  INITIAL_ALERTS,
  INITIAL_BRIDGES,
  computeDetourRoute,
  getPresetForBridge,
} from './data/hanoiNetwork';
import type { AlertEvent, BridgeNode, BridgeStatus } from './types/bridge';
import { WebGisWorkspace } from './components/WebGisWorkspace';
import { TinyMlLab } from './components/TinyMlLab';
import { FieldValidationView } from './components/FieldValidationView';
import { HardwareAndLogsView } from './components/HardwareAndLogsView';

type AppView = 'gis' | 'tinyml' | 'validation' | 'hardware';

function formatNowTime(): string {
  return new Date().toLocaleTimeString('vi-VN', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('gis');
  const [bridges, setBridges] = useState<BridgeNode[]>(INITIAL_BRIDGES);
  const [alerts, setAlerts] = useState<AlertEvent[]>(INITIAL_ALERTS);
  const [selectedBridgeId, setSelectedBridgeId] = useState<string>('nga-tu-so');
  const [simIndex, setSimIndex] = useState<number>(0);
  const [liveWifiNotice, setLiveWifiNotice] = useState<string | null>(null);
  const [tokenRequired, setTokenRequired] = useState<boolean>(false);

  // Sync with authoritative Express server + subscribe to SSE real-time stream
  useEffect(() => {
    let active = true;

    fetch('/api/state')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { bridges?: BridgeNode[]; alerts?: AlertEvent[]; tokenRequired?: boolean } | null) => {
        if (!active || !data) return;
        if (Array.isArray(data.bridges)) setBridges(data.bridges);
        if (Array.isArray(data.alerts)) setAlerts(data.alerts);
        if (typeof data.tokenRequired === 'boolean') setTokenRequired(data.tokenRequired);
      })
      .catch(() => {
        // Keep bundled baseline if server unavailable
      });

    const es = new EventSource('/api/stream');

    es.addEventListener('init', (evt) => {
      if (!active) return;
      try {
        const data = JSON.parse((evt as MessageEvent<string>).data) as {
          bridges?: BridgeNode[];
          alerts?: AlertEvent[];
        };
        if (Array.isArray(data.bridges)) setBridges(data.bridges);
        if (Array.isArray(data.alerts)) setAlerts(data.alerts);
      } catch {
        // ignore parse errors
      }
    });

    es.addEventListener('telemetry', (evt) => {
      if (!active) return;
      try {
        const payload = JSON.parse((evt as MessageEvent<string>).data) as {
          bridge?: BridgeNode;
          alert?: AlertEvent | null;
          source?: string;
        };
        if (payload.bridge) {
          const updated = payload.bridge;
          setBridges((prev) =>
            prev.map((b) => (b.id === updated.id ? updated : b))
          );
          if (payload.source === 'esp32-wifi') {
            setLiveWifiNotice(
              `Vừa nhận dữ liệu qua Wi-Fi từ ${updated.code} (${updated.name}) · Trễ ${updated.lastInferenceMs} ms`
            );
            window.setTimeout(() => setLiveWifiNotice(null), 5000);
          }
        }
        if (payload.alert) {
          const incomingAlert = payload.alert;
          setAlerts((prev) => {
            if (prev.some((a) => a.id === incomingAlert.id)) return prev;
            return [incomingAlert, ...prev].slice(0, 40);
          });
        }
      } catch {
        // ignore parse errors
      }
    });

    es.addEventListener('alert:ack', (evt) => {
      if (!active) return;
      try {
        const { alertId } = JSON.parse((evt as MessageEvent<string>).data) as {
          alertId?: string;
        };
        if (!alertId) return;
        setAlerts((prev) =>
          prev.map((a) => (a.id === alertId ? { ...a, acknowledged: true } : a))
        );
      } catch {
        // ignore
      }
    });

    es.addEventListener('state:reset', (evt) => {
      if (!active) return;
      try {
        const data = JSON.parse((evt as MessageEvent<string>).data) as {
          bridges?: BridgeNode[];
          alerts?: AlertEvent[];
        };
        if (Array.isArray(data.bridges)) setBridges(data.bridges);
        if (Array.isArray(data.alerts)) setAlerts(data.alerts);
      } catch {
        // ignore
      }
    });

    return () => {
      active = false;
      es.close();
    };
  }, []);

  const applyBridgeUpdate = async (
    bridgeId: string,
    status: BridgeStatus,
    customMetrics?: {
      peakAccelG: number;
      rmsAccelG: number;
      deflectionMm: number;
      dominantFreqHz: number;
      acousticImpactDb: number;
      dampingRatio: number;
      confidence: number;
      lastInferenceMs: number;
    }
  ) => {
    const target = bridges.find((b) => b.id === bridgeId);
    if (!target) return;

    const payload = {
      bridgeId,
      nodeCode: target.code,
      status,
      source: 'ui',
      ...(customMetrics
        ? {
            peakAccelG: customMetrics.peakAccelG,
            rmsAccelG: customMetrics.rmsAccelG,
            deflectionMm: customMetrics.deflectionMm,
            dominantFreqHz: customMetrics.dominantFreqHz,
            acousticImpactDb: customMetrics.acousticImpactDb,
            dampingRatio: customMetrics.dampingRatio,
            confidence: customMetrics.confidence,
            inferenceMs: customMetrics.lastInferenceMs,
          }
        : {}),
    };

    try {
      const res = await fetch('/api/telemetry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        return; // SSE broadcast updates React state cleanly
      }
    } catch {
      // Fallback local update below if backend unavailable
    }

    const nextMetrics =
      customMetrics ??
      (status === 'normal'
        ? {
            peakAccelG: 0.13,
            rmsAccelG: 0.042,
            deflectionMm: 1.32,
            dominantFreqHz: 4.35,
            acousticImpactDb: 56.4,
            dampingRatio: 0.051,
            confidence: 0.96,
            lastInferenceMs: 146,
          }
        : status === 'overload'
        ? {
            peakAccelG: 0.68,
            rmsAccelG: 0.258,
            deflectionMm: 8.45,
            dominantFreqHz: 2.85,
            acousticImpactDb: 72.1,
            dampingRatio: 0.039,
            confidence: 0.94,
            lastInferenceMs: 168,
          }
        : {
            peakAccelG: 0.51,
            rmsAccelG: 0.174,
            deflectionMm: 5.1,
            dominantFreqHz: 6.2,
            acousticImpactDb: 87.3,
            dampingRatio: 0.017,
            confidence: 0.95,
            lastInferenceMs: 179,
          });

    const updatedBridges = bridges.map((b) =>
      b.id === bridgeId
        ? { ...b, status, ...nextMetrics, lastUpdated: 'Vừa cập nhật' }
        : b
    );
    setBridges(updatedBridges);

    if (status !== 'normal') {
      const preset = getPresetForBridge(bridgeId);
      const route = computeDetourRoute(
        preset.originId,
        preset.destinationId,
        updatedBridges,
        preset.truckWeightTons
      );
      const newAlert: AlertEvent = {
        id: `alt-${Date.now()}`,
        timestamp: formatNowTime(),
        bridgeId: target.id,
        bridgeName: target.name,
        nodeCode: target.code,
        status,
        summary:
          status === 'overload'
            ? `Phát hiện xe quá tải ban đêm gây gia tốc đứng ${nextMetrics.peakAccelG.toFixed(2)}g.`
            : `Phát hiện tiếng va đập kim loại ${nextMetrics.acousticImpactDb.toFixed(1)} dB kèm rung dư chấn kéo dài.`,
        peakAccelG: nextMetrics.peakAccelG,
        deflectionMm: nextMetrics.deflectionMm,
        acousticImpactDb: nextMetrics.acousticImpactDb,
        inferenceLatencyMs: nextMetrics.lastInferenceMs,
        payloadBytes: 184,
        detourSummary: `Phân luồng đường vòng ${route.recommendedDistanceKm} km (+${route.detourDeltaKm} km)`,
        acknowledged: false,
      };
      setAlerts((prev) => [newAlert, ...prev].slice(0, 40));
    }
  };

  const handleAcknowledgeAlert = async (alertId: string) => {
    setAlerts((prev) =>
      prev.map((a) => (a.id === alertId ? { ...a, acknowledged: true } : a))
    );
    try {
      await fetch(`/api/alerts/${encodeURIComponent(alertId)}/ack`, {
        method: 'POST',
      });
    } catch {
      // keep optimistic update
    }
  };

  const handleResetServerState = async () => {
    try {
      const res = await fetch('/api/state/reset', { method: 'POST' });
      if (res.ok) return;
    } catch {
      // ignore
    }
    setBridges(INITIAL_BRIDGES);
    setAlerts(INITIAL_ALERTS);
  };

  const handleSimulateNightEvent = () => {
    const scenarios: { bridgeId: string; status: BridgeStatus }[] = [
      { bridgeId: 'nga-tu-so', status: 'overload' },
      { bridgeId: 'thai-ha-chua-boc', status: 'anomaly' },
      { bridgeId: 'nguyen-chi-thanh', status: 'overload' },
      { bridgeId: 'nga-tu-so', status: 'normal' },
    ];
    const picked = scenarios[simIndex % scenarios.length];
    setSimIndex((i) => i + 1);
    setSelectedBridgeId(picked.bridgeId);
    void applyBridgeUpdate(picked.bridgeId, picked.status);
    setActiveView('gis');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveView('gis')}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            BridgePulse
          </button>

          <nav
            aria-label="Điều hướng chính"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            {[
              { id: 'gis', label: 'Bản đồ Web GIS' },
              { id: 'tinyml', label: 'Phân tích TinyML' },
              { id: 'validation', label: 'Đối chiếu thực nghiệm' },
              { id: 'hardware', label: 'Phần cứng & Nhật ký' },
            ].map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id as AppView)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                    active
                      ? 'text-blue-700 border-blue-700 font-semibold'
                      : 'border-transparent hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleSimulateNightEvent}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              Mô phỏng sự cố đêm
            </button>
          </div>
        </div>

        <div className="md:hidden border-t border-slate-200 px-4 py-2 flex items-center gap-4 overflow-x-auto text-xs font-medium text-slate-600">
          {[
            { id: 'gis', label: 'Bản đồ Web GIS' },
            { id: 'tinyml', label: 'Phân tích TinyML' },
            { id: 'validation', label: 'Đối chiếu thực nghiệm' },
            { id: 'hardware', label: 'Phần cứng & Nhật ký' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id as AppView)}
              className={`whitespace-nowrap shrink-0 pb-0.5 border-b-2 ${
                activeView === item.id
                  ? 'text-blue-700 border-blue-700 font-semibold'
                  : 'border-transparent'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Real-time ESP32 Wi-Fi Notification Banner */}
      {liveWifiNotice && (
        <div className="bg-blue-700 text-white px-4 py-2 text-xs font-medium text-center">
          {liveWifiNotice}
        </div>
      )}

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        <div className="mb-5">
          <div className="text-xs text-slate-500">
            Đề tài NCKH · AI tại biên (TinyML) & Web GIS giám sát kết cấu cầu đường bộ
          </div>
          <h1 className="mt-1 text-xl sm:text-2xl font-bold text-slate-900 text-balance">
            {activeView === 'gis' &&
              'Mạng lưới giám sát cầu Hà Nội & Phân luồng xe tải theo thời gian thực'}
            {activeView === 'tinyml' &&
              'Phòng thí nghiệm xử lý tín hiệu rung động (MPU6050) & âm thanh (INMP441)'}
            {activeView === 'validation' &&
              'Đối chiếu dao động thực địa tại Hà Nội với mô hình cầu thu nhỏ'}
            {activeView === 'hardware' &&
              'Tích hợp ESP32 Wi-Fi, cấu hình phần cứng & Nhật ký cảnh báo'}
          </h1>
        </div>

        {activeView === 'gis' && (
          <WebGisWorkspace
            bridges={bridges}
            alerts={alerts}
            selectedBridgeId={selectedBridgeId}
            onSelectBridge={setSelectedBridgeId}
            onUpdateBridgeStatus={(bridgeId, status) =>
              void applyBridgeUpdate(bridgeId, status)
            }
            onAcknowledgeAlert={(alertId) => void handleAcknowledgeAlert(alertId)}
            onInspectSignal={(bridgeId) => {
              setSelectedBridgeId(bridgeId);
              setActiveView('tinyml');
            }}
          />
        )}

        {activeView === 'tinyml' && (
          <TinyMlLab
            bridges={bridges}
            selectedBridgeId={selectedBridgeId}
            onSelectBridge={setSelectedBridgeId}
            onPushInferenceToGis={(bridgeId, status, metrics) => {
              void applyBridgeUpdate(bridgeId, status, metrics);
            }}
          />
        )}

        {activeView === 'validation' && <FieldValidationView />}

        {activeView === 'hardware' && (
          <HardwareAndLogsView
            bridges={bridges}
            alerts={alerts}
            tokenRequired={tokenRequired}
            onAcknowledgeAlert={(alertId) => void handleAcknowledgeAlert(alertId)}
            onResetState={() => void handleResetServerState()}
            onOpenGisMap={(bridgeId) => {
              setSelectedBridgeId(bridgeId);
              setActiveView('gis');
            }}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 px-4 sm:px-6">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            BridgePulse · Giám sát sức khỏe công trình cầu đường bộ bằng TinyML & Web GIS
          </span>
          <span>Cảm biến ESP32 + MPU6050 + INMP441 · HTTP POST /api/telemetry & SSE</span>
        </div>
      </footer>
    </div>
  );
}
