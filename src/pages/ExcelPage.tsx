import { useState } from 'react';
import {
  FileSpreadsheet, Download, Upload, Save, ArchiveRestore, FileDown, Info,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAppData, replaceAll, updateData, newId } from '@/lib/store';
import {
  computeStatus, computePersonnelStatuses, exercisesForPerson,
  formatVN, todayStr, WORK_STATUS_LABEL,
} from '@/lib/qualification';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';
import type { AppData, FlightLog, LogResult, Personnel } from '@/lib/types';

function currentDateTime(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`;
}

function autoWidth(rows: (string | number)[][]): { wch: number }[] {
  const cols = Math.max(...rows.map((r) => r.length));
  const widths: { wch: number }[] = [];
  for (let c = 0; c < cols; c++) {
    let max = 10;
    for (const r of rows) max = Math.max(max, String(r[c] ?? '').length);
    widths.push({ wch: Math.min(45, max + 2) });
  }
  return widths;
}

function writeSheet(wb: XLSX.WorkBook, name: string, rows: (string | number)[][]) {
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = autoWidth(rows);
  ws['!rows'] = [{ hpt: 22 }]; // header row a bit taller
  XLSX.utils.book_append_sheet(wb, ws, name);
}

export function ExcelPage() {
  const data = useAppData();
  const [importing, setImporting] = useState(false);

  // ---------- EXPORT MATRIX ----------
  const exportMatrix = () => {
    const today = todayStr();
    const activeEx = data.exercises.filter((e) => e.active);
    const header = ['Họ và tên', 'Mã hiệu', 'Đơn vị', 'Vai trò', 'Trình độ', 'Loại máy bay'];
    for (const e of activeEx) {
      header.push(`${e.code} - ${e.name} | Bay gần nhất`);
      header.push(`${e.code} - ${e.name} | Hết hạn`);
      header.push(`${e.code} - ${e.name} | Trạng thái`);
    }
    const rows: (string | number)[][] = [header];
    for (const p of data.personnel) {
      const applied = exercisesForPerson(p, data.exercises);
      const roles = p.roleIds
        .map((id) => data.roles.find((r) => r.id === id)?.name)
        .filter(Boolean)
        .join('; ');
      const row: (string | number)[] = [
        p.fullName, p.code,
        data.units.find((u) => u.id === p.unitId)?.name ?? '',
        roles,
        data.levels.find((l) => l.id === p.levelId)?.name ?? '',
        data.aircraftTypes.find((a) => a.id === p.aircraftTypeId)?.name ?? '',
      ];
      for (const e of applied) {
        const s = computeStatus(data.logs, e, p, data.settings.yellowDays, today, data.levels);
        row.push(s.lastPassDate ? formatVN(s.lastPassDate) : '—');
        row.push(s.expiryDate ? formatVN(s.expiryDate) : '—');
        if (s.status === 'expired') row.push(`QUÁ GIÃN CÁCH (${Math.abs(s.daysRemaining ?? 0)} ngày)`);
        else if (s.status === 'warning') row.push(`SẮP HẾT HẠN (còn ${s.daysRemaining} ngày)`);
        else if (s.status === 'ok') row.push(`Còn hạn (còn ${s.daysRemaining} ngày)`);
        else row.push('Chưa thực hiện');
      }
      rows.push(row);
    }
    const wb = XLSX.utils.book_new();
    writeSheet(wb, 'Ma tran giance cach', rows);
    XLSX.writeFile(wb, `Ma-tran-gian-cach_${currentDateTime()}.xlsx`);
    toast.success('Đã xuất Ma trận giám sát giãn cách (.xlsx)');
  };

  // ---------- EXPORT ALERTS ----------
  const exportAlerts = () => {
    const today = todayStr();
    const rows: (string | number)[][] = [[
      'Mức cảnh báo', 'Họ và tên', 'Mã hiệu', 'Đơn vị', 'Khoa mục',
      'Bay gần nhất', 'Hết hạn', 'Số ngày còn lại', 'Trình độ', 'Loại máy bay',
    ]];
    for (const p of data.personnel) {
      const list = computePersonnelStatuses(p, data.exercises, data.logs, data.settings.yellowDays, today, data.levels);
      for (const s of list) {
        if (s.status !== 'expired' && s.status !== 'warning') continue;
        const e = data.exercises.find((x) => x.id === s.exerciseId);
        rows.push([
          s.status === 'expired' ? 'ĐỎ - Quá giãn cách' : 'VÀNG - Sắp hết hạn',
          p.fullName, p.code,
          data.units.find((u) => u.id === p.unitId)?.name ?? '',
          e ? `${e.code} - ${e.name}` : '',
          formatVN(s.lastPassDate), formatVN(s.expiryDate),
          s.daysRemaining ?? '',
          data.levels.find((l) => l.id === p.levelId)?.name ?? '',
          data.aircraftTypes.find((a) => a.id === p.aircraftTypeId)?.name ?? '',
        ]);
      }
    }
    const wb = XLSX.utils.book_new();
    writeSheet(wb, 'Canh bao Do - Vang', rows);
    XLSX.writeFile(wb, `Canh-bao-do-vang_${currentDateTime()}.xlsx`);
    toast.success(`Đã xuất ${rows.length - 1} cảnh báo ra Excel`);
  };

  // ---------- TEMPLATE ----------
  const downloadTemplate = () => {
    const wb = XLSX.utils.book_new();
    const personnelRows: (string | number)[][] = [[
      'Mã hiệu*', 'Họ và tên*', 'Năm sinh', 'Cấp bậc/Chức vụ', 'Đơn vị', 'Vai trò (cách nhau bằng ;)',
      'Loại máy bay', 'Trình độ bay', 'Trạng thái (Đang bay/Tạm dừng bay/Khác)',
    ]];
    for (const [i, p] of data.personnel.slice(0, 3).entries()) {
      personnelRows.push([
        p.code, p.fullName, p.birthYear, p.rank,
        data.units.find((u) => u.id === p.unitId)?.name ?? '',
        p.roleIds.map((id) => data.roles.find((r) => r.id === id)?.name).join('; '),
        data.aircraftTypes.find((a) => a.id === p.aircraftTypeId)?.name ?? '',
        data.levels.find((l) => l.id === p.levelId)?.name ?? '',
        WORK_STATUS_LABEL[p.status],
        ...(i === 0 ? ['← Hàng ví dụ, hãy thay bằng dữ liệu của bạn'] : []),
      ]);
    }
    writeSheet(wb, 'Nhan su', personnelRows);

    const logRows: (string | number)[][] = [[
      'Mã nhân sự*', 'Mã khoa mục*', 'Ngày bay (dd/mm/yyyy)*', 'Kết quả (Đạt/Không đạt/Kiểm tra lại)', 'Ghi chú',
    ]];
    const l0 = data.logs[0];
    if (l0) {
      const p = data.personnel.find((x) => x.id === l0.personnelId);
      const e = data.exercises.find((x) => x.id === l0.exerciseId);
      logRows.push([p?.code ?? '', e?.code ?? '', formatVN(l0.date), 'Đạt', '← Hàng ví dụ']);
    }
    writeSheet(wb, 'Nhat ky bay', logRows);

    const dictRows: (string | number)[][] = [[
      'Đơn vị', 'Chức danh/Vai trò', 'Trình độ bay', 'Loại máy bay',
    ]];
    const maxLen = Math.max(data.units.length, data.roles.length, data.levels.length, data.aircraftTypes.length);
    for (let i = 0; i < maxLen; i++) {
      dictRows.push([
        data.units[i]?.name ?? '', data.roles[i]?.name ?? '',
        data.levels[i]?.name ?? '', data.aircraftTypes[i]?.name ?? '',
      ]);
    }
    writeSheet(wb, 'Danh muc', dictRows);

    XLSX.writeFile(wb, 'File-mau-nhap-hang-loat.xlsx');
    toast.success('Đã tải file mẫu. Mở các trang: Nhân sự, Nhật ký bay, Danh mục.');
  };

  // ---------- IMPORT ----------
  const doImport = async () => {
    setImporting(true);
    try {
      const file = await pickFile('.xlsx,.xls');
      if (!file) return;
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf);
      const summary = { personnel: 0, logs: 0, dicts: 0, errors: [] as string[] };

      const get = (name: string) => {
        const ws = wb.Sheets[wb.SheetNames.find((n) => n.toLowerCase().includes(name.toLowerCase())) ?? ''];
        return ws ? XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' }) : [];
      };

      // Danh mục (nối thêm nếu chưa tồn tại)
      const dictRows = get('danh muc');
      if (dictRows.length > 1) {
        for (const r of dictRows.slice(1)) {
          const [unit, role, level, aircraft] = r as string[];
          for (const [val, key] of [
            [unit, 'units'], [role, 'roles'], [level, 'levels'], [aircraft, 'aircraftTypes'],
          ] as [string, 'units' | 'roles' | 'levels' | 'aircraftTypes'][]) {
            if (val && !(data[key] as { name: string }[]).some((x) => x.name === val)) {
              updateData((d) => ({
                ...d,
                [key]: [...d[key], { id: newId(), name: val, active: true }],
              }));
              summary.dicts++;
            }
          }
        }
      }

      // Nhân sự
      const pRows = get('nhan su');
      for (const r of pRows.slice(1)) {
        const cells = r as (string | number)[];
        const code = String(cells[0] ?? '').trim();
        const fullName = String(cells[1] ?? '').trim();
        if (!code || !fullName || code.startsWith('←')) continue;
        if (data.personnel.some((p) => p.code === code)) {
          summary.errors.push(`Bỏ qua nhân sự trùng mã "${code}"`);
          continue;
        }
        const unitName = String(cells[4] ?? '');
        const unitId = data.units.find((u) => u.name === unitName)?.id
          ?? (unitName ? ensureDict('units', unitName) : '');
        const acName = String(cells[6] ?? '');
        const aircraftTypeId = data.aircraftTypes.find((a) => a.name === acName)?.id
          ?? (acName ? ensureDict('aircraftTypes', acName) : '');
        const lvName = String(cells[7] ?? '');
        const levelId = data.levels.find((l) => l.name === lvName)?.id
          ?? (lvName ? ensureDict('levels', lvName) : '');
        const roleNames = String(cells[5] ?? '').split(';').map((x) => x.trim()).filter(Boolean);
        const roleIds = roleNames.map((rn) => {
          const found = data.roles.find((x) => x.name === rn);
          return found?.id ?? ensureDict('roles', rn);
        });
        const statusLabel = String(cells[8] ?? 'Đang bay');
        const status = statusLabel.includes('Tạm dừng') ? 'paused' : statusLabel.includes('Khác') ? 'other' : 'active';
        const newP: Personnel = {
          id: newId(), code, fullName,
          birthYear: Number(cells[2]) || 0,
          rank: String(cells[3] ?? ''),
          unitId, roleIds, aircraftTypeId, levelId,
          status, statusNote: '', custom: {}, appliedExerciseIds: [],
        };
        updateData((d) => ({ ...d, personnel: [...d.personnel, newP] }));
        summary.personnel++;
      }

      // Nhật ký bay
      const lRows = get('nhat ky');
      for (const r of lRows.slice(1)) {
        const cells = r as (string | number)[];
        const pCode = String(cells[0] ?? '').trim();
        const exCode = String(cells[1] ?? '').trim();
        const dateRaw = String(cells[2] ?? '').trim();
        if (!pCode || !exCode || dateRaw.startsWith('←')) continue;
        const p = data.personnel.find((x) => x.code === pCode);
        const e = data.exercises.find((x) => x.code.toLowerCase() === exCode.toLowerCase());
        if (!p) { summary.errors.push(`Nhật ký: không tìm thấy mã nhân sự "${pCode}"`); continue; }
        if (!e) { summary.errors.push(`Nhật ký: không tìm thấy mã khoa mục "${exCode}"`); continue; }
        const date = parseFlexibleDate(dateRaw);
        if (!date) { summary.errors.push(`Nhật ký: ngày không đọc được "${dateRaw}"`); continue; }
        const resultRaw = String(cells[3] ?? 'Đạt').toLowerCase();
        const result: LogResult = resultRaw.includes('không') ? 'fail' : resultRaw.includes('kiểm') ? 'recheck' : 'pass';
        const log: FlightLog = {
          id: newId(), personnelId: p.id, exerciseId: e.id, date, result,
          aircraftTypeId: p.aircraftTypeId, note: String(cells[4] ?? ''),
        };
        updateData((d) => ({ ...d, logs: [...d.logs, log] }));
        summary.logs++;
      }

      if (summary.personnel || summary.logs || summary.dicts) {
        toast.success(`Đã nhập: ${summary.personnel} nhân sự, ${summary.logs} nhật ký, ${summary.dicts} mục danh mục mới. Giãn cách đã được tính lại.`);
      } else {
        toast.info('Không tìm thấy dữ liệu hợp lệ trong file. Hãy dùng file mẫu để biết định dạng.');
      }
      if (summary.errors.length) {
        console.warn('Lỗi nhập liệu:', summary.errors);
        toast.warning(`${summary.errors.length} dòng bị bỏ qua (xem chi tiết trong Console).`);
      }
    } finally {
      setImporting(false);
    }
  };

  const ensureDict = (key: 'units' | 'roles' | 'levels' | 'aircraftTypes', name: string): string => {
    const id = newId();
    updateData((d) => ({
      ...d,
      [key]: [...d[key], { id, name, active: true }],
    }));
    return id;
  };

  // ---------- BACKUP / RESTORE ----------
  const downloadBackup = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sao-luu-toan-bo_${currentDateTime()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Đã tải bản sao lưu toàn bộ (dữ liệu bay + cấu hình).');
  };

  const restoreBackup = async () => {
    const file = await pickFile('.json');
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as AppData;
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.personnel)) {
        toast.error('File không đúng định dạng bản sao lưu.');
        return;
      }
      if (!confirm('Khôi phục sẽ GHI ĐÈ toàn bộ dữ liệu hiện tại. Tiếp tục?')) return;
      replaceAll(parsed);
      toast.success('Đã khôi phục dữ liệu từ bản sao lưu.');
    } catch {
      toast.error('Không đọc được file sao lưu.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Excel & Sao lưu</h1>
        <p className="text-sm text-muted-foreground">
          Xuất báo cáo định dạng đẹp, nhập hàng loạt từ file mẫu và bảo đảm không mất dữ liệu
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-emerald-700" /> Xuất báo cáo Excel (.xlsx)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2 rounded-md bg-sky-50 border border-sky-200 px-3 py-2 text-sm text-sky-900">
              <Info className="h-4 w-4 mt-0.5 shrink-0" />
              File mở được bằng Excel, Google Sheets; định dạng sẵn để in hoặc báo cáo.
            </div>
            <Button className="w-full" onClick={exportMatrix}>
              <Download className="h-4 w-4 mr-1" /> Xuất Ma trận giám sát giãn cách
            </Button>
            <Button className="w-full" variant="outline" onClick={exportAlerts}>
              <Download className="h-4 w-4 mr-1" /> Xuất Danh sách cảnh báo Đỏ / Vàng
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Upload className="h-4 w-4 text-blue-700" /> Nhập hàng loạt từ Excel
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2 rounded-md bg-sky-50 border border-sky-200 px-3 py-2 text-sm text-sky-900">
              <Info className="h-4 w-4 mt-0.5 shrink-0" />
              Bước 1: Tải file mẫu. Bước 2: điền dữ liệu theo đúng cột. Bước 3: bấm "Nhập từ file Excel" và chọn file.
              Mã đơn vị/trình độ/máy bay chưa có sẽ tự tạo mới trong Danh mục.
            </div>
            <Button className="w-full" variant="outline" onClick={downloadTemplate}>
              <FileDown className="h-4 w-4 mr-1" /> Tải File Excel mẫu
            </Button>
            <Button className="w-full" onClick={doImport} disabled={importing}>
              <Upload className="h-4 w-4 mr-1" /> Nhập từ file Excel
            </Button>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Save className="h-4 w-4 text-amber-700" /> Sao lưu & Khôi phục toàn bộ dữ liệu
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                File sao lưu (.json) chứa TẤT CẢ: hồ sơ, nhật ký bay, khoa mục, danh mục, ngưỡng cảnh báo, màu sắc và các trường tùy biến.
                Nên tải định kỳ hoặc trước khi chuyển máy.
              </p>
              <Button className="w-full" onClick={downloadBackup}>
                <Save className="h-4 w-4 mr-1" /> Tải về bản sao lưu toàn bộ (.json)
              </Button>
            </div>
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                Chọn file sao lưu đã tải trước đó để khôi phục về đúng thời điểm đó — phù hợp khi chuyển sang máy tính khác
                hoặc phục hồi sau sự cố.
              </p>
              <Button className="w-full" variant="outline" onClick={restoreBackup}>
                <ArchiveRestore className="h-4 w-4 mr-1" /> Khôi phục từ file sao lưu
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function pickFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.oncancel = () => resolve(null);
    input.click();
  });
}

function parseFlexibleDate(raw: string): string | null {
  const s = raw.trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  const n = Number(s);
  if (n && n > 20000 && n < 60000) {
    const d = XLSX.SSF.parse_date_code(n);
    if (d) {
      const pad = (x: number) => String(x).padStart(2, '0');
      return `${d.y}-${pad(d.m)}-${pad(d.d)}`;
    }
  }
  return null;
}
