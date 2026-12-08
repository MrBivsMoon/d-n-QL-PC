import type { AppData } from './types';
import { computeStatus } from './qualification';

function download(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportJson(data: AppData) {
  const stamp = new Date().toISOString().slice(0, 10);
  download(`ql-pctvtb-backup-${stamp}.json`, JSON.stringify(data, null, 2), 'application/json');
}

function toCsvCell(v: unknown): string {
  const s = String(v ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

function quickStatusCell(data: AppData, p: AppData['personnel'][number], ex: AppData['exercises'][number]): string {
  const s = computeStatus(data.logs, ex, p, data.settings.yellowDays, undefined, data.levels);
  if (s.status === 'none') return 'Chưa thực hiện';
  if (s.status === 'expired') return `Quá hạn (${s.expiryDate})`;
  if (s.status === 'warning') return `Sắp hết hạn (${s.expiryDate})`;
  return `Còn hạn (${s.expiryDate})`;
}

export function exportCsv(data: AppData) {
  const head = [
    'Mã hiệu', 'Họ và tên', 'Năm sinh', 'Cấp bậc/Chức vụ', 'Đơn vị',
    'Vai trò', 'Loại máy bay', 'Trình độ', 'Trạng thái', ...data.exercises.filter((e) => e.active).map((e) => `${e.code} - ${e.name}`),
  ];
  const rows = data.personnel.map((p) => {
    const roles = p.roleIds
      .map((id) => data.roles.find((r) => r.id === id)?.name)
      .filter(Boolean)
      .join('; ');
    const unit = data.units.find((u) => u.id === p.unitId)?.name ?? '';
    const ac = data.aircraftTypes.find((a) => a.id === p.aircraftTypeId)?.name ?? '';
    const lv = data.levels.find((l) => l.id === p.levelId)?.name ?? '';
    const cells: string[] = [
      p.code, p.fullName, String(p.birthYear), p.rank, unit, roles, ac, lv, p.status,
    ];
    for (const ex of data.exercises.filter((e) => e.active)) {
      cells.push(quickStatusCell(data, p, ex));
    }
    return cells.map(toCsvCell).join(',');
  });
  const csv = '\uFEFF' + [head.map(toCsvCell).join(','), ...rows].join('\r\n');
  const stamp = new Date().toISOString().slice(0, 10);
  download(`ql-pctvtb-${stamp}.csv`, csv, 'text/csv;charset=utf-8');
}

export async function pickImportFile(): Promise<AppData | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result)) as AppData;
          if (parsed && typeof parsed === 'object' && Array.isArray(parsed.personnel)) {
            resolve(parsed);
          } else {
            resolve(null);
          }
        } catch {
          resolve(null);
        }
      };
      reader.onerror = () => resolve(null);
      reader.readAsText(file);
    };
    input.click();
  });
}
