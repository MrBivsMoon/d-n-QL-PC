import type { StatusKey } from '@/lib/qualification';
import type { SystemSettings } from '@/lib/types';

export function statusColor(status: StatusKey, settings: SystemSettings): string {
  switch (status) {
    case 'expired': return settings.redColor;
    case 'warning': return settings.yellowColor;
    case 'ok': return settings.greenColor;
    default: return settings.grayColor;
  }
}

export function statusTextClass(status: StatusKey, _settings: SystemSettings): string {
  switch (status) {
    case 'expired': return 'bg-red-50 text-red-800 border-red-200';
    case 'warning': return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'ok': return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    default: return 'bg-gray-100 text-gray-600 border-gray-200';
  }
}

export function StatusBadge({
  status, settings, label,
}: { status: StatusKey; settings: SystemSettings; label: string }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap"
      style={{ borderColor: statusColor(status, settings), color: statusColor(status, settings), backgroundColor: statusColor(status, settings) + '14' }}
    >
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: statusColor(status, settings) }} />
      {label}
    </span>
  );
}
