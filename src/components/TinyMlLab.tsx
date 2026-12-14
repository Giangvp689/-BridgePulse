import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Mic,
  MicOff,
  Play,
  RefreshCw,
  Send,
  Sliders,
} from 'lucide-react';
import type { BridgeNode, BridgeStatus } from '../types/bridge';
import {
  generateBridgeSignalFrame,
  runTinyMlPipeline,
} from '../utils/tinymlDsp';
import { STATUS_META, StatusLabel } from './StatusText';

interface TinyMlLabProps {
  bridges: BridgeNode[];
  selectedBridgeId: string;
  onSelectBridge: (bridgeId: string) => void;
  onPushInferenceToGis: (
    bridgeId: string,
    status: BridgeStatus,
    metrics: {
      peakAccelG: number;
      rmsAccelG: number;
      deflectionMm: number;
      dominantFreqHz: number;
      acousticImpactDb: number;
      dampingRatio: number;
      confidence: number;
      lastInferenceMs: number;
    }
  ) => void;
}

export function TinyMlLab({
  bridges,
  selectedBridgeId,
  onSelectBridge,
  onPushInferenceToGis,
}: TinyMlLabProps) {
  const selectedBridge = useMemo(
    () => bridges.find((b) => b.id === selectedBridgeId) ?? bridges[0],
    [bridges, selectedBridgeId]
  );

  const [scenario, setScenario] = useState<BridgeStatus>(selectedBridge.status);
  const [vehicleLoadTons, setVehicleLoadTons] = useState<number>(
    selectedBridge.status === 'overload' ? 42 : 14
  );
  const [jointClearancePct, setJointClearancePct] = useState<number>(
    selectedBridge.status === 'anomaly' ? 78 : 12
  );
  const [ambientNoiseDb, setAmbientNoiseDb] = useState<number>(48);
  const [seedOffset, setSeedOffset] = useState<number>(1);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  // Live microphone INMP441 proxy capture
  const [micActive, setMicActive] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [liveAudioOverride, setLiveAudioOverride] = useState<number[] | null>(null);
  const [pushedNotice, setPushedNotice] = useState<string | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    setScenario(selectedBridge.status);
    setVehicleLoadTons(selectedBridge.status === 'overload' ? 42 : 14);
    setJointClearancePct(selectedBridge.status === 'anomaly' ? 78 : 12);
    setLiveAudioOverride(null);
  }, [selectedBridge.id, selectedBridge.status]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const signalFrame = useMemo(() => {
    const base = generateBridgeSignalFrame({
      scenario,
      vehicleLoadTons,
      jointClearancePct,
      ambientNoiseDb,
      seedOffset,
    });
    if (liveAudioOverride && liveAudioOverride.length === 1024) {
      return {
        ...base,
        audio: liveAudioOverride,
      };
    }
    return base;
  }, [scenario, vehicleLoadTons, jointClearancePct, ambientNoiseDb, seedOffset, liveAudioOverride]);

  const analysis = useMemo(() => runTinyMlPipeline(signalFrame), [signalFrame]);

  const applyPreset = (nextScenario: BridgeStatus) => {
    setLiveAudioOverride(null);
    setScenario(nextScenario);
    if (nextScenario === 'normal') {
      setVehicleLoadTons(12);
      setJointClearancePct(10);
    } else if (nextScenario === 'overload') {
      setVehicleLoadTons(44);
      setJointClearancePct(18);
    } else {
      setVehicleLoadTons(20);
      setJointClearancePct(82);
    }
  };

  const toggleLiveMic = async () => {
    setMicError(null);
    if (micActive) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (audioCtxRef.current) {
        await audioCtxRef.current.close().catch(() => {});
      }
      setMicActive(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = new AudioContext({ sampleRate: 16000 });
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);

      streamRef.current = stream;
      audioCtxRef.current = ctx;
      setMicActive(true);

      const buf = new Float32Array(1024);
      let lastUpdate = 0;
      const tick = (now: number) => {
        if (now - lastUpdate > 140) {
          analyser.getFloatTimeDomainData(buf);
          setLiveAudioOverride(Array.from(buf));
          lastUpdate = now;
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      setMicError(
        'Không thể truy cập micro trình duyệt. Vui lòng cấp quyền micro hoặc sử dụng bộ phát tín hiệu mẫu.'
      );
      setMicActive(false);
    }
  };

  const handlePushToGis = () => {
    const pred = analysis.predictedClass;
    const conf = analysis.probabilities[pred];
    onPushInferenceToGis(selectedBridge.id, pred, {
      peakAccelG: analysis.features.peakAzG,
      rmsAccelG: analysis.features.rmsAzG,
      deflectionMm: analysis.features.estDeflectionMm,
      dominantFreqHz: analysis.features.dominantVibFreqHz,
      acousticImpactDb: analysis.features.acousticPeakDb,
      dampingRatio: analysis.features.dampingRatio,
      confidence: conf,
      lastInferenceMs: analysis.inferenceTimeMs,
    });
    setPushedNotice(
      `Đã gửi gói tin ${analysis.payloadBytes}B lên Web GIS cho ${selectedBridge.name}.`
    );
    window.setTimeout(() => setPushedNotice(null), 4000);
  };

  // SVG Waveform coordinates for MPU6050 az & deflection
  const vibW = 760;
  const vibH = 210;
  const vibPad = { top: 18, right: 16, bottom: 26, left: 46 };
  const plotW = vibW - vibPad.left - vibPad.right;
  const plotH = vibH - vibPad.top - vibPad.bottom;
  const maxAzScale = Math.max(0.5, analysis.features.peakAzG * 1.18);

  const azPath = useMemo(() => {
    return signalFrame.az
      .map((val, i) => {
        const x = vibPad.left + (i / (signalFrame.az.length - 1)) * plotW;
        const y = vibPad.top + plotH / 2 - (val / maxAzScale) * (plotH / 2);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [signalFrame.az, maxAzScale, plotW, plotH]);

  const axPath = useMemo(() => {
    return signalFrame.ax
      .map((val, i) => {
        const x = vibPad.left + (i / (signalFrame.ax.length - 1)) * plotW;
        const y = vibPad.top + plotH / 2 - (val / maxAzScale) * (plotH / 2);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [signalFrame.ax, maxAzScale, plotW, plotH]);

  // SVG Audio Waveform (INMP441)
  const audioPath = useMemo(() => {
    const step = 4;
    const pts: string[] = [];
    for (let i = 0; i < signalFrame.audio.length; i += step) {
      const val = signalFrame.audio[i];
      const x = vibPad.left + (i / (signalFrame.audio.length - 1)) * plotW;
      const y = 70 - val * 54;
      pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [signalFrame.audio, plotW]);

  // SVG Vibration FFT path (0 - 30 Hz)
  const vibFftBins = useMemo(
    () => analysis.vibSpectrum.filter((p) => p.freqHz <= 30),
    [analysis.vibSpectrum]
  );
  const maxVibFft = Math.max(0.05, ...vibFftBins.map((b) => b.magnitude));

  // SVG Audio FFT path (0 - 6500 Hz, binned to 65 bars)
  const audioSpectrumBars = useMemo(() => {
    const bucketCount = 52;
    const maxHz = 6500;
    const stepHz = maxHz / bucketCount;
    const buckets: { freqHz: number; mag: number }[] = [];
    for (let b = 0; b < bucketCount; b++) {
      const lo = b * stepHz;
      const hi = lo + stepHz;
      let peak = 0;
      for (const pt of analysis.audioSpectrum) {
        if (pt.freqHz >= lo && pt.freqHz < hi && pt.magnitude > peak) {
          peak = pt.magnitude;
        }
      }
      buckets.push({ freqHz: Math.round(lo + stepHz / 2), mag: peak });
    }
    return buckets;
  }, [analysis.audioSpectrum]);
  const maxAudioFft = Math.max(0.02, ...audioSpectrumBars.map((b) => b.mag));

  const hoveredSample =
    hoverIdx !== null && hoverIdx >= 0 && hoverIdx < signalFrame.az.length
      ? {
          timeMs: signalFrame.timeVibMs[hoverIdx],
          az: signalFrame.az[hoverIdx],
          ax: signalFrame.ax[hoverIdx],
          defl: signalFrame.deflectionMm[hoverIdx],
          x: vibPad.left + (hoverIdx / (signalFrame.az.length - 1)) * plotW,
        }
      : null;

  const predMeta = STATUS_META[analysis.predictedClass];

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left Control & Parameter Column */}
      <div className="xl:col-span-4 border border-slate-200 bg-white rounded-lg p-5 space-y-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Sliders className="w-3.5 h-3.5 text-blue-700" aria-hidden="true" />
            <span>Nút biên ESP32 · MPU6050 + INMP441</span>
          </div>
          <h2 className="mt-1 text-lg font-bold text-slate-900">
            Bộ phân tích tín hiệu & TinyML 1D-CNN
          </h2>
          <p className="mt-1 text-xs text-slate-600 leading-relaxed">
            Trích xuất đặc trưng tần số FFT và dải Mel (MFCC) trực tiếp từ sóng rung động 3 trục và âm thanh va đập, sau đó phân loại 3 trạng thái kết cấu.
          </p>
        </div>

        {/* Select Bridge Node */}
        <div>
          <label
            htmlFor="tinyml-bridge-select"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Chọn nút cảm biến trên mạng lưới
          </label>
          <select
            id="tinyml-bridge-select"
            value={selectedBridge.id}
            onChange={(e) => onSelectBridge(e.target.value)}
            className="w-full px-3 py-2 text-xs font-medium border border-slate-300 rounded-md bg-white text-slate-900"
          >
            {bridges.map((b) => (
              <option key={b.id} value={b.id}>
                {b.code} — {b.name}
              </option>
            ))}
          </select>
        </div>

        {/* 3 Scenario Presets */}
        <div className="space-y-2 border-t border-slate-200 pt-4">
          <div className="text-xs font-semibold text-slate-700">
            Kịch bản thu nhận tín hiệu mẫu
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            {(
              [
                {
                  id: 'normal',
                  title: '1. Cầu an toàn, xe đúng tải',
                  desc: 'Rung động thấp (<0.2g), tắt dần nhanh, không tiếng va đập.',
                },
                {
                  id: 'overload',
                  title: '2. Xe quá tải vượt cầu (ban đêm)',
                  desc: 'Biên độ az & độ võng tăng vọt, tần số riêng dịch xuống thấp.',
                },
                {
                  id: 'anomaly',
                  title: '3. Bất thường gối cầu / khe co giãn',
                  desc: 'Âm thanh kim loại tần số cao (2–5.5 kHz) kèm dư chấn kéo dài.',
                },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => applyPreset(item.id)}
                className={`text-left px-3 py-2 rounded-md border transition-colors ${
                  scenario === item.id && !liveAudioOverride
                    ? 'border-blue-600 bg-blue-50/70'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="text-xs font-semibold text-slate-900">{item.title}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{item.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Physical Parameter Sliders */}
        <div className="space-y-3.5 border-t border-slate-200 pt-4">
          <div className="text-xs font-semibold text-slate-700">
            Tinh chỉnh thông số vật lý đầu vào
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="load-slider" className="text-slate-600">
                Tải trọng phương tiện
              </label>
              <span className="font-mono tabular-nums font-bold text-slate-900">
                {vehicleLoadTons} tấn
              </span>
            </div>
            <input
              id="load-slider"
              type="range"
              min={6}
              max={54}
              step={2}
              value={vehicleLoadTons}
              onChange={(e) => {
                setLiveAudioOverride(null);
                setVehicleLoadTons(Number(e.target.value));
              }}
              className="w-full accent-blue-700"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="clearance-slider" className="text-slate-600">
                Độ rơ khe co giãn / lỏng gối
              </label>
              <span className="font-mono tabular-nums font-bold text-slate-900">
                {jointClearancePct}%
              </span>
            </div>
            <input
              id="clearance-slider"
              type="range"
              min={0}
              max={100}
              step={5}
              value={jointClearancePct}
              onChange={(e) => {
                setLiveAudioOverride(null);
                setJointClearancePct(Number(e.target.value));
              }}
              className="w-full accent-blue-700"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="noise-slider" className="text-slate-600">
                Nhiễu nền môi trường đô thị
              </label>
              <span className="font-mono tabular-nums font-bold text-slate-900">
                {ambientNoiseDb} dB
              </span>
            </div>
            <input
              id="noise-slider"
              type="range"
              min={35}
              max={70}
              step={1}
              value={ambientNoiseDb}
              onChange={(e) => setAmbientNoiseDb(Number(e.target.value))}
              className="w-full accent-blue-700"
            />
          </div>
        </div>

        {/* Live Microphone Capture + Re-sample + Push to GIS */}
        <div className="border-t border-slate-200 pt-4 space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSeedOffset((s) => s + 1)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-300 rounded-md bg-white text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Lấy mẫu mới</span>
            </button>

            <button
              type="button"
              onClick={toggleLiveMic}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border whitespace-nowrap ${
                micActive
                  ? 'bg-rose-600 border-rose-600 text-white hover:bg-rose-700'
                  : 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
              }`}
            >
              {micActive ? (
                <>
                  <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Dừng Micro</span>
                </>
              ) : (
                <>
                  <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Thu Micro thật</span>
                </>
              )}
            </button>
          </div>

          {micError && (
            <div className="p-2.5 rounded-md bg-rose-50 border border-rose-200 text-[11px] text-rose-800">
              {micError}
            </div>
          )}

          {micActive && (
            <div className="p-2.5 rounded-md bg-blue-50 border border-blue-200 text-[11px] text-blue-900">
              Đang thu âm trực tiếp ở 16 kHz qua micro. Thử gõ nhẹ lên bề mặt kim loại để kiểm tra phát hiện va đập tần số cao.
            </div>
          )}

          <button
            type="button"
            onClick={handlePushToGis}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-md bg-blue-700 text-white hover:bg-blue-800 transition-colors"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Gửi kết quả lên Web GIS ({selectedBridge.code})</span>
          </button>

          {pushedNotice && (
            <div className="p-2.5 rounded-md bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900">
              {pushedNotice}
            </div>
          )}
        </div>
      </div>

      {/* Right Main Signal & Inference Viewport */}
      <div className="xl:col-span-8 space-y-6">
        {/* 1D-CNN Classification Result Header Card */}
        <div className="border border-slate-200 bg-white rounded-lg p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="text-xs text-slate-500 font-mono tabular-nums">
                Kết quả suy luận mô hình 1D-CNN tại biên · {selectedBridge.name}
              </div>
              <div className="mt-1 text-xl font-bold text-slate-900">
                <StatusLabel status={analysis.predictedClass} />
              </div>
            </div>

            <div className="flex items-center gap-6 font-mono tabular-nums text-right">
              <div>
                <div className="text-[11px] text-slate-500">Độ trễ TinyML</div>
                <div className="text-lg font-bold text-emerald-700">
                  {analysis.inferenceTimeMs} ms
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Gói tin MQTT</div>
                <div className="text-lg font-bold text-slate-900">
                  {analysis.payloadBytes} B
                </div>
              </div>
            </div>
          </div>

          {/* 3-Class Softmax Probabilities */}
          <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3 pt-4 border-t border-slate-200">
            {(
              [
                {
                  key: 'normal',
                  label: '1. Cầu an toàn (Đúng tải)',
                  val: analysis.probabilities.normal,
                  bar: 'bg-emerald-600',
                },
                {
                  key: 'overload',
                  label: '2. Xe quá tải vượt cầu',
                  val: analysis.probabilities.overload,
                  bar: 'bg-amber-600',
                },
                {
                  key: 'anomaly',
                  label: '3. Bất thường kết cấu',
                  val: analysis.probabilities.anomaly,
                  bar: 'bg-rose-600',
                },
              ] as const
            ).map((cls) => (
              <div key={cls.key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700">{cls.label}</span>
                  <span className="font-mono font-bold tabular-nums text-slate-900">
                    {(cls.val * 100).toFixed(1)}%
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${cls.bar} transition-all duration-200`}
                    style={{ width: `${Math.round(cls.val * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Extracted Physical Features Strip */}
          <div className="mt-4 pt-3 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
            <div>
              <span className="text-slate-500 block font-sans">Đỉnh gia tốc az</span>
              <span className="font-bold text-slate-900">{analysis.features.peakAzG} g</span>
            </div>
            <div>
              <span className="text-slate-500 block font-sans">Độ võng ước tính</span>
              <span className="font-bold text-slate-900">{analysis.features.estDeflectionMm} mm</span>
            </div>
            <div>
              <span className="text-slate-500 block font-sans">Tỉ lệ năng lượng &gt;1.8kHz</span>
              <span className="font-bold text-slate-900">
                {(analysis.features.highFreqEnergyRatio * 100).toFixed(1)}%
              </span>
            </div>
            <div>
              <span className="text-slate-500 block font-sans">Rung dư chấn / Tắt dần</span>
              <span className="font-bold text-slate-900">
                {analysis.features.ringingDurationMs} ms (ζ={analysis.features.dampingRatio})
              </span>
            </div>
          </div>
        </div>

        {/* MPU6050 3-Axis Vibration Oscilloscope */}
        <div className="border border-slate-200 bg-white rounded-lg overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 bg-slate-50">
            <div className="flex items-center gap-2 text-xs">
              <Activity className="w-4 h-4 text-blue-700" aria-hidden="true" />
              <span className="font-semibold text-slate-900">
                Tín hiệu gia tốc rung động MPU6050 (256 Hz · Cửa sổ 2.0 giây)
              </span>
            </div>
            <div className="flex items-center gap-4 text-xs font-mono">
              <span className="inline-flex items-center gap-1.5 text-cyan-400 bg-slate-900 px-2 py-0.5 rounded">
                az (Đứng)
              </span>
              <span className="inline-flex items-center gap-1.5 text-amber-400 bg-slate-900 px-2 py-0.5 rounded">
                ax (Dọc cầu)
              </span>
            </div>
          </div>

          <div className="bg-slate-950 p-3 relative">
            <svg
              viewBox={`0 0 ${vibW} ${vibH}`}
              className="w-full h-52 cursor-crosshair select-none"
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const relX = ((e.clientX - rect.left) / rect.width) * vibW;
                const norm = (relX - vibPad.left) / plotW;
                const idx = Math.round(norm * (signalFrame.az.length - 1));
                if (idx >= 0 && idx < signalFrame.az.length) setHoverIdx(idx);
              }}
              onMouseLeave={() => setHoverIdx(null)}
            >
              {/* Grid lines */}
              {[-1, -0.5, 0, 0.5, 1].map((frac) => {
                const y = vibPad.top + plotH / 2 - frac * (plotH / 2);
                const label = (frac * maxAzScale).toFixed(2);
                return (
                  <g key={frac}>
                    <line
                      x1={vibPad.left}
                      y1={y}
                      x2={vibW - vibPad.right}
                      y2={y}
                      stroke={frac === 0 ? '#475569' : '#1e293b'}
                      strokeWidth={frac === 0 ? 1.2 : 1}
                    />
                    <text
                      x={vibPad.left - 6}
                      y={y + 3}
                      textAnchor="end"
                      fill="#94a3b8"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {label}
                    </text>
                  </g>
                );
              })}

              {/* Time labels */}
              {[0, 500, 1000, 1500, 2000].map((ms) => {
                const x = vibPad.left + (ms / 2000) * plotW;
                return (
                  <g key={ms}>
                    <line
                      x1={x}
                      y1={vibPad.top}
                      x2={x}
                      y2={vibH - vibPad.bottom}
                      stroke="#1e293b"
                      strokeWidth={1}
                    />
                    <text
                      x={x}
                      y={vibH - 8}
                      textAnchor="middle"
                      fill="#94a3b8"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {ms}ms
                    </text>
                  </g>
                );
              })}

              {/* Waveforms */}
              <path d={axPath} fill="none" stroke="#f59e0b" strokeWidth={1.3} opacity={0.75} />
              <path d={azPath} fill="none" stroke="#22d3ee" strokeWidth={2} />

              {/* Interactive Crosshair */}
              {hoveredSample && (
                <g>
                  <line
                    x1={hoveredSample.x}
                    y1={vibPad.top}
                    x2={hoveredSample.x}
                    y2={vibH - vibPad.bottom}
                    stroke="#cbd5e1"
                    strokeDasharray="3,3"
                    strokeWidth={1}
                  />
                </g>
              )}
            </svg>

            {hoveredSample && (
              <div className="mt-1 px-2 py-1 rounded bg-slate-900 border border-slate-800 text-[11px] font-mono tabular-nums text-slate-200 flex flex-wrap gap-4">
                <span>t = {hoveredSample.timeMs} ms</span>
                <span className="text-cyan-400">az = {hoveredSample.az.toFixed(3)} g</span>
                <span className="text-amber-400">ax = {hoveredSample.ax.toFixed(3)} g</span>
                <span>δ = {hoveredSample.defl.toFixed(2)} mm</span>
              </div>
            )}
          </div>
        </div>

        {/* Dual Spectral Analysis: Vibration FFT + Acoustic Waveform & Mel-Bands */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Vibration FFT (0 - 30 Hz) */}
          <div className="border border-slate-200 bg-white rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900">
                Phổ FFT rung động cầu (0–30 Hz)
              </span>
              <span className="text-xs font-mono tabular-nums text-blue-700 font-semibold">
                f₀ = {analysis.features.dominantVibFreqHz} Hz
              </span>
            </div>
            <div className="bg-slate-950 p-3">
              <svg viewBox="0 0 380 175" className="w-full h-44">
                {[0, 0.5, 1].map((frac) => {
                  const y = 145 - frac * 120;
                  return (
                    <line
                      key={frac}
                      x1={34}
                      y1={y}
                      x2={366}
                      y2={y}
                      stroke="#1e293b"
                      strokeWidth={1}
                    />
                  );
                })}
                {vibFftBins.map((pt, i) => {
                  const x = 34 + (pt.freqHz / 30) * 332;
                  const h = (pt.magnitude / maxVibFft) * 120;
                  return (
                    <rect
                      key={i}
                      x={x - 2}
                      y={145 - h}
                      width={4}
                      height={Math.max(1, h)}
                      fill={
                        Math.abs(pt.freqHz - analysis.features.dominantVibFreqHz) < 0.6
                          ? predMeta.hex
                          : '#38bdf8'
                      }
                    />
                  );
                })}
                {[0, 5, 10, 15, 20, 25, 30].map((hz) => (
                  <text
                    key={hz}
                    x={34 + (hz / 30) * 332}
                    y={163}
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="9.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {hz}Hz
                  </text>
                ))}
              </svg>
            </div>
          </div>

          {/* INMP441 Acoustic FFT & High-Freq Impact Spectrum */}
          <div className="border border-slate-200 bg-white rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900">
                Phổ âm thanh va đập INMP441 (0–6.5 kHz)
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-700 font-semibold">
                {analysis.features.acousticPeakDb} dB
              </span>
            </div>
            <div className="bg-slate-950 p-3 space-y-2">
              <svg viewBox="0 0 380 140" className="w-full h-36">
                {/* Highlight high-frequency metallic impact zone (>1.8 kHz) */}
                <rect
                  x={34 + (1800 / 6500) * 332}
                  y={16}
                  width={332 - (1800 / 6500) * 332}
                  height={102}
                  fill="rgba(225, 29, 72, 0.08)"
                />
                {audioSpectrumBars.map((bar, i) => {
                  const x = 34 + (bar.freqHz / 6500) * 332;
                  const h = (bar.mag / maxAudioFft) * 100;
                  const isHighBand = bar.freqHz >= 1800;
                  return (
                    <rect
                      key={i}
                      x={x - 2.2}
                      y={118 - h}
                      width={4.4}
                      height={Math.max(1, h)}
                      fill={isHighBand ? '#fb7185' : '#60a5fa'}
                    />
                  );
                })}
                {[0, 1.5, 3.0, 4.5, 6.0].map((khz) => (
                  <text
                    key={khz}
                    x={34 + ((khz * 1000) / 6500) * 332}
                    y={134}
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="9.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {khz}k
                  </text>
                ))}
              </svg>

              {/* 10 Mel-filterbank bands strip */}
              <div className="pt-1 border-t border-slate-800">
                <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1">
                  <span>Băng tần Mel (MFCC)</span>
                  <span>Vùng đỏ: ≥ 1.8 kHz (va đập kim loại)</span>
                </div>
                <div className="grid grid-cols-10 gap-1">
                  {analysis.melBands.map((band) => {
                    const norm = Math.max(0.08, (band.energyDb + 72) / 72);
                    const high = band.centerHz >= 1800;
                    return (
                      <div key={band.bandLabel} className="text-center">
                        <div className="h-7 bg-slate-900 rounded-xs flex items-end overflow-hidden">
                          <div
                            className={`w-full ${high ? 'bg-rose-500' : 'bg-cyan-500'}`}
                            style={{ height: `${Math.round(norm * 100)}%` }}
                          />
                        </div>
                        <div className="text-[9px] font-mono text-slate-400 mt-0.5">
                          {band.bandLabel}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Raw INMP441 Time Waveform + JSON Payload Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 border border-slate-200 bg-white rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-900">
                Sóng âm thanh INMP441 (64 ms quanh xung va đập)
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-slate-500">
                <Play className="w-3 h-3" aria-hidden="true" />
                16 kHz I2S
              </span>
            </div>
            <div className="bg-slate-950 p-3">
              <svg viewBox={`0 0 ${vibW} 140`} className="w-full h-28">
                <line
                  x1={vibPad.left}
                  y1={70}
                  x2={vibW - vibPad.right}
                  y2={70}
                  stroke="#334155"
                  strokeWidth={1}
                />
                <path d={audioPath} fill="none" stroke="#a78bfa" strokeWidth={1.6} />
              </svg>
            </div>
          </div>

          <div className="lg:col-span-5 border border-slate-200 bg-white rounded-lg overflow-hidden flex flex-col">
            <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-900">
              Gói tin phân loại gọn gửi máy chủ GIS
            </div>
            <pre className="p-3 bg-slate-950 text-slate-200 font-mono text-[11px] leading-relaxed flex-1 overflow-x-auto">
{JSON.stringify(
  {
    node: selectedBridge.code,
    cls: analysis.predictedClass,
    conf: analysis.probabilities[analysis.predictedClass],
    az_peak_g: analysis.features.peakAzG,
    defl_mm: analysis.features.estDeflectionMm,
    mic_db: analysis.features.acousticPeakDb,
    lat_ms: analysis.inferenceTimeMs,
  },
  null,
  2
)}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
