import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import type { BridgeStatus } from '../types/bridge';

export const STATUS_META: Record<
  BridgeStatus,
  {
    label: string;
    shortLabel: string;
    glyph: string;
    textClass: string;
    dotClass: string;
    surfaceClass: string;
    hex: string;
  }
> = {
  normal: {
    label: 'Cầu an toàn · Xe đúng tải',
    shortLabel: 'An toàn',
    glyph: '●',
    textClass: 'text-emerald-700',
    dotClass: 'bg-emerald-600',
    surfaceClass: 'bg-emerald-50 border-emerald-200 text-emerald-800',
    hex: '#059669',
  },
  overload: {
    label: 'Cảnh báo · Xe quá tải vượt cầu',
    shortLabel: 'Xe quá tải',
    glyph: '▲',
    textClass: 'text-amber-700',
    dotClass: 'bg-amber-600',
    surfaceClass: 'bg-amber-50 border-amber-200 text-amber-900',
    hex: '#D97706',
  },
  anomaly: {
    label: 'Nguy hiểm · Bất thường gối / khe co giãn',
    shortLabel: 'Bất thường kết cấu',
    glyph: '✖',
    textClass: 'text-rose-700',
    dotClass: 'bg-rose-600',
    surfaceClass: 'bg-rose-50 border-rose-200 text-rose-900',
    hex: '#DC2626',
  },
};

export function StatusLabel({
  status,
  compact = false,
}: {
  status: BridgeStatus;
  compact?: boolean;
}) {
  const meta = STATUS_META[status];
  const Icon =
    status === 'normal'
      ? CheckCircle2
      : status === 'overload'
      ? AlertTriangle
      : ShieldAlert;

  return (
    <span className={`inline-flex items-center gap-1.5 font-medium ${meta.textClass}`}>
      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>{compact ? meta.shortLabel : meta.label}</span>
    </span>
  );
}
