import { useState } from 'react';
import {
  CONFUSION_MATRIX,
  FIELD_VS_MODEL_SPECTRUM,
  VALIDATION_BENCHMARKS,
} from '../data/validationData';

export function FieldValidationView() {
  const [hoverPointIdx, setHoverPointIdx] = useState<number | null>(null);
  const [showFieldCurve, setShowFieldCurve] = useState(true);
  const [showModelCurve, setShowModelCurve] = useState(true);

  const w = 720;
  const h = 260;
  const pad = { top: 20, right: 24, bottom: 34, left: 48 };
  const plotW = w - pad.left - pad.right;
  const plotH = h - pad.top - pad.bottom;

  const minFreq = 1.0;
  const maxFreq = 16.0;

  const toX = (freq: number) =>
    pad.left + ((freq - minFreq) / (maxFreq - minFreq)) * plotW;
  const toY = (val: number) => pad.top + (1 - val) * plotH;

  const fieldPath = FIELD_VS_MODEL_SPECTRUM.map(
    (pt, i) => `${i === 0 ? 'M' : 'L'}${toX(pt.freqHz).toFixed(1)},${toY(pt.hanoiFieldNorm).toFixed(1)}`
  ).join(' ');

  const modelPath = FIELD_VS_MODEL_SPECTRUM.map(
    (pt, i) => `${i === 0 ? 'M' : 'L'}${toX(pt.freqHz).toFixed(1)},${toY(pt.scaleModelNorm).toFixed(1)}`
  ).join(' ');

  const hovered =
    hoverPointIdx !== null ? FIELD_VS_MODEL_SPECTRUM[hoverPointIdx] : null;

  const totalCorrect =
    CONFUSION_MATRIX[0].predNormal +
    CONFUSION_MATRIX[1].predOverload +
    CONFUSION_MATRIX[2].predAnomaly;
  const totalSamples = 600;
  const overallAccuracy = ((totalCorrect / totalSamples) * 100).toFixed(1);

  return (
    <div className="space-y-6">
      {/* KPI Proof Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 bg-white rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Độ chính xác 3 trạng thái</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-bold tabular-nums text-emerald-700">
              {overallAccuracy}%
            </span>
            <span className="text-xs font-mono text-slate-500">Mục tiêu &gt; 90%</span>
          </div>
          <div className="mt-1 text-xs text-slate-600 tabular-nums">
            {totalCorrect} / {totalSamples} mẫu kiểm thử đúng
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Độ trễ xử lý tại biên</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-bold tabular-nums text-slate-900">
              164
            </span>
            <span className="text-xs font-mono text-slate-500">ms (&lt; 300 ms)</span>
          </div>
          <div className="mt-1 text-xs text-slate-600">
            ESP32 240 MHz · TFLite Micro int8
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Tần số riêng Cầu Ngã Tư Sở</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-bold tabular-nums text-blue-700">
              4.35
            </span>
            <span className="text-xs font-mono text-slate-500">Hz (thực địa)</span>
          </div>
          <div className="mt-1 text-xs text-slate-600 tabular-nums">
            Mô hình thu nhỏ quy đổi: 4.48 Hz
          </div>
        </div>

        <div className="p-4">
          <div className="text-xs font-medium text-slate-500">Sai lệch phổ dao động</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-mono font-bold tabular-nums text-slate-900">
              2.9%
            </span>
            <span className="text-xs font-mono text-slate-500">Mode 1</span>
          </div>
          <div className="mt-1 text-xs text-slate-600">
            Tương đồng hình thái phổ 0.962
          </div>
        </div>
      </div>

      {/* Overlay Comparison Chart: Hanoi Overpass vs 1:20 Scale Lab Model */}
      <div className="border border-slate-200 bg-white rounded-lg overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 bg-slate-50">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Đối chiếu đáp ứng tần số: Cầu vượt Ngã Tư Sở (Hà Nội) và Mô hình thu nhỏ 1:20
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Biên độ phổ FFT chuẩn hóa (1.0 – 16.0 Hz) đo bằng MPU6050 cho thấy đỉnh cộng hưởng bậc 1 trùng khớp tại ~4.35–4.48 Hz.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFieldCurve((v) => !v)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border whitespace-nowrap ${
                showFieldCurve
                  ? 'bg-blue-50 border-blue-200 text-blue-800'
                  : 'bg-white border-slate-200 text-slate-500'
              }`}
            >
              Đo thực tế (Cầu vượt HN)
            </button>
            <button
              type="button"
              onClick={() => setShowModelCurve((v) => !v)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border whitespace-nowrap ${
                showModelCurve
                  ? 'bg-amber-50 border-amber-200 text-amber-900'
                  : 'bg-white border-slate-200 text-slate-500'
              }`}
            >
              Mô hình cầu thu nhỏ (Lab)
            </button>
          </div>
        </div>

        <div className="p-4 bg-white">
          <div className="relative">
            <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-64 select-none">
              {[0, 0.25, 0.5, 0.75, 1].map((yVal) => {
                const y = toY(yVal);
                return (
                  <g key={yVal}>
                    <line
                      x1={pad.left}
                      y1={y}
                      x2={w - pad.right}
                      y2={y}
                      stroke="#e2e8f0"
                      strokeWidth={1}
                    />
                    <text
                      x={pad.left - 8}
                      y={y + 3}
                      textAnchor="end"
                      fill="#64748b"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {yVal.toFixed(2)}
                    </text>
                  </g>
                );
              })}

              {[1, 2.5, 4.35, 6.5, 9.2, 12, 14, 16].map((hz) => {
                const x = toX(hz);
                return (
                  <g key={hz}>
                    <line
                      x1={x}
                      y1={pad.top}
                      x2={x}
                      y2={h - pad.bottom}
                      stroke={hz === 4.35 ? '#cbd5e1' : '#f1f5f9'}
                      strokeDasharray={hz === 4.35 ? '4,4' : undefined}
                      strokeWidth={1}
                    />
                    <text
                      x={x}
                      y={h - 10}
                      textAnchor="middle"
                      fill="#64748b"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {hz} Hz
                    </text>
                  </g>
                );
              })}

              {showFieldCurve && (
                <path
                  d={fieldPath}
                  fill="none"
                  stroke="#1d4ed8"
                  strokeWidth={2.5}
                />
              )}
              {showModelCurve && (
                <path
                  d={modelPath}
                  fill="none"
                  stroke="#d97706"
                  strokeWidth={2.2}
                  strokeDasharray="6,4"
                />
              )}

              {/* Interactive Hover Nodes */}
              {FIELD_VS_MODEL_SPECTRUM.map((pt, idx) => {
                const x = toX(pt.freqHz);
                const isHover = hoverPointIdx === idx;
                return (
                  <g key={pt.freqHz}>
                    {showFieldCurve && (
                      <circle
                        cx={x}
                        cy={toY(pt.hanoiFieldNorm)}
                        r={isHover ? 5 : 3}
                        fill="#1d4ed8"
                      />
                    )}
                    {showModelCurve && (
                      <circle
                        cx={x}
                        cy={toY(pt.scaleModelNorm)}
                        r={isHover ? 5 : 3}
                        fill="#d97706"
                      />
                    )}
                    <rect
                      x={x - 16}
                      y={pad.top}
                      width={32}
                      height={plotH}
                      fill="transparent"
                      className="cursor-crosshair"
                      onMouseEnter={() => setHoverPointIdx(idx)}
                      onMouseLeave={() => setHoverPointIdx(null)}
                    />
                  </g>
                );
              })}
            </svg>

            {hovered && (
              <div className="mt-2 px-3 py-2 rounded-md bg-slate-50 border border-slate-200 text-xs font-mono tabular-nums flex flex-wrap items-center gap-6">
                <span className="font-semibold text-slate-900">
                  Tần số: {hovered.freqHz.toFixed(2)} Hz
                </span>
                <span className="text-blue-700">
                  Cầu vượt Ngã Tư Sở: {hovered.hanoiFieldNorm.toFixed(2)}
                </span>
                <span className="text-amber-700">
                  Mô hình thu nhỏ: {hovered.scaleModelNorm.toFixed(2)}
                </span>
                <span className="text-slate-600">
                  Chênh lệch: {Math.abs(hovered.hanoiFieldNorm - hovered.scaleModelNorm).toFixed(2)}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Confusion Matrix + Benchmark Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 3x3 Confusion Matrix */}
        <div className="lg:col-span-6 border border-slate-200 bg-white rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
            <h3 className="text-sm font-bold text-slate-900">
              Ma trận nhầm lẫn mô hình TinyML 1D-CNN (600 mẫu)
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Đánh giá phân loại 3 trạng thái trên tập kiểm chứng độc lập (200 mẫu mỗi lớp).
            </p>
          </div>
          <div className="p-4 overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 text-left font-medium">Nhãn thực tế \ Dự đoán</th>
                  <th className="py-2 px-2 text-right font-medium">An toàn</th>
                  <th className="py-2 px-2 text-right font-medium">Quá tải</th>
                  <th className="py-2 px-2 text-right font-medium">Hư hỏng</th>
                  <th className="py-2 pl-3 text-right font-medium">F1-Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                {CONFUSION_MATRIX.map((row, idx) => (
                  <tr key={row.actual} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-sans font-medium text-slate-900">
                      {row.actual}
                    </td>
                    <td
                      className={`py-2.5 px-2 text-right ${
                        idx === 0 ? 'font-bold text-emerald-700 bg-emerald-50/70' : 'text-slate-600'
                      }`}
                    >
                      {row.predNormal}
                    </td>
                    <td
                      className={`py-2.5 px-2 text-right ${
                        idx === 1 ? 'font-bold text-amber-700 bg-amber-50/70' : 'text-slate-600'
                      }`}
                    >
                      {row.predOverload}
                    </td>
                    <td
                      className={`py-2.5 px-2 text-right ${
                        idx === 2 ? 'font-bold text-rose-700 bg-rose-50/70' : 'text-slate-600'
                      }`}
                    >
                      {row.predAnomaly}
                    </td>
                    <td className="py-2.5 pl-3 text-right font-semibold text-slate-900">
                      {row.f1Pct.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Benchmark Goals vs Achieved */}
        <div className="lg:col-span-6 border border-slate-200 bg-white rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50">
            <h3 className="text-sm font-bold text-slate-900">
              Bảng đối chiếu chỉ tiêu nghiên cứu khoa học
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              So sánh ngưỡng mục tiêu đề ra với kết quả đo trên mô hình thu nhỏ và thực địa Hà Nội.
            </p>
          </div>
          <div className="p-4 overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-2 text-left font-medium">Chỉ tiêu đánh giá</th>
                  <th className="py-2 px-2 text-left font-medium">Mục tiêu</th>
                  <th className="py-2 px-2 text-left font-medium">Kết quả thực nghiệm</th>
                  <th className="py-2 pl-2 text-right font-medium">Đánh giá</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {VALIDATION_BENCHMARKS.map((row) => (
                  <tr key={row.metric} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-2 font-medium text-slate-900">{row.metric}</td>
                    <td className="py-2.5 px-2 font-mono tabular-nums text-slate-600">
                      {row.target}
                    </td>
                    <td className="py-2.5 px-2 font-mono tabular-nums text-slate-900">
                      {row.hanoiOverpass}
                    </td>
                    <td className="py-2.5 pl-2 text-right font-semibold text-emerald-700 whitespace-nowrap">
                      {row.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
