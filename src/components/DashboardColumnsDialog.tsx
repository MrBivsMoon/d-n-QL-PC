import { useState } from 'react';
import {
  Plus,
  ArrowUp,
  ArrowDown,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { newId, updateData, useAppData } from '@/lib/store';
import type { DashboardColumnDef, DashboardColumnSource } from '@/lib/types';

export const DEFAULT_DASHBOARD_COLUMNS: DashboardColumnDef[] = [
  { id: 'col_total', label: 'Tổng giờ bay', source: 'builtin_totalHours', visible: true, unitSuffix: 'h' },
  { id: 'col_year', label: 'Giờ bay năm', source: 'builtin_yearHours', visible: true, unitSuffix: 'h' },
  { id: 'col_day_simple', label: 'Ngày GĐ', source: 'builtin_day_simple', visible: true, unitSuffix: 'h' },
  { id: 'col_day_complex', label: 'Ngày PT', source: 'builtin_day_complex', visible: true, unitSuffix: 'h' },
  { id: 'col_night_simple', label: 'Đêm GĐ', source: 'builtin_night_simple', visible: true, unitSuffix: 'h' },
  { id: 'col_night_complex', label: 'Đêm PT', source: 'builtin_night_complex', visible: true, unitSuffix: 'h' },
  { id: 'col_target', label: 'Chỉ tiêu (giờ)', source: 'builtin_annualTarget', visible: true, unitSuffix: 'h' },
  { id: 'col_progress', label: 'Tiến độ năm (%)', source: 'builtin_progressPct', visible: true },
];

export const COLUMN_SOURCE_LABEL: Record<DashboardColumnSource, string> = {
  builtin_totalHours: 'Tự động: Tổng giờ bay tích lũy',
  builtin_yearHours: 'Tự động: Giờ bay trong năm',
  builtin_day_simple: 'Tự động: Bay ngày giản đơn',
  builtin_day_complex: 'Tự động: Bay ngày phức tạp',
  builtin_night_simple: 'Tự động: Bay đêm giản đơn',
  builtin_night_complex: 'Tự động: Bay đêm phức tạp',
  builtin_annualTarget: 'Nhập trực tiếp: Chỉ tiêu giờ năm',
  builtin_progressPct: 'Tự động: Tiến độ bay năm (%)',
  auto_monthHours: 'Tự động: Giờ bay tháng hiện tại',
  auto_yearFlights: 'Tự động: Số lượt bay trong năm',
  auto_level: 'Hồ sơ: Trình độ bay',
  auto_aircraft: 'Hồ sơ: Loại máy bay',
  auto_expiredCount: 'Tự động: Khoa mục quá hạn / sắp hạn',
  custom_field: 'Hồ sơ: Trường mở rộng',
  manual_number: 'Tự nhập trực tiếp: Số (có cộng tổng)',
  manual_text: 'Tự nhập trực tiếp: Văn bản / Ghi chú',
};

const ADDABLE_SOURCES: DashboardColumnSource[] = [
  'manual_number',
  'manual_text',
  'auto_monthHours',
  'auto_yearFlights',
  'auto_level',
  'auto_aircraft',
  'auto_expiredCount',
  'custom_field',
  'builtin_totalHours',
  'builtin_yearHours',
  'builtin_day_simple',
  'builtin_day_complex',
  'builtin_night_simple',
  'builtin_night_complex',
  'builtin_annualTarget',
  'builtin_progressPct',
];

export function resolveDashboardColumns(saved?: DashboardColumnDef[]): DashboardColumnDef[] {
  if (!saved || saved.length === 0) return DEFAULT_DASHBOARD_COLUMNS;
  return saved;
}

export function DashboardColumnsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) {
  const data = useAppData();
  const columns = resolveDashboardColumns(data.dashboardColumns);

  const [newLabel, setNewLabel] = useState('');
  const [newSource, setNewSource] = useState<DashboardColumnSource>('manual_number');
  const [newUnitSuffix, setNewUnitSuffix] = useState('');
  const [newCustomFieldId, setNewCustomFieldId] = useState<string>(data.customFields[0]?.id ?? '');

  const setCols = (next: DashboardColumnDef[]) => {
    updateData((d) => ({ ...d, dashboardColumns: next }));
  };

  const patchCol = (id: string, patch: Partial<DashboardColumnDef>) => {
    setCols(columns.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const moveCol = (idx: number, dir: -1 | 1) => {
    const j = idx + dir;
    if (j < 0 || j >= columns.length) return;
    const next = [...columns];
    [next[idx], next[j]] = [next[j], next[idx]];
    setCols(next);
  };

  const removeCol = (id: string) => {
    if (columns.length <= 1) {
      toast.warning('Cần giữ lại ít nhất 1 cột hiển thị.');
      return;
    }
    setCols(columns.filter((c) => c.id !== id));
    toast.success('Đã xóa cột khỏi bảng tổng quan.');
  };

  const addColumn = () => {
    const label = newLabel.trim();
    if (!label) {
      toast.error('Vui lòng nhập tên cột mới.');
      return;
    }
    if (newSource === 'custom_field' && !newCustomFieldId) {
      toast.error('Chưa có trường hồ sơ mở rộng để liên kết.');
      return;
    }
    const created: DashboardColumnDef = {
      id: `dcol_${newId()}`,
      label,
      source: newSource,
      visible: true,
      ...(newUnitSuffix.trim() ? { unitSuffix: newUnitSuffix.trim() } : {}),
      ...(newSource === 'custom_field' ? { customFieldId: newCustomFieldId } : {}),
    };
    setCols([...columns, created]);
    setNewLabel('');
    setNewUnitSuffix('');
    toast.success(`Đã thêm cột "${created.label}".`);
  };

  const resetDefaults = () => {
    if (!confirm('Khôi phục danh sách cột mặc định ban đầu?')) return;
    setCols(DEFAULT_DASHBOARD_COLUMNS);
    toast.success('Đã khôi phục cột hiển thị mặc định.');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Tùy chỉnh &amp; Thêm cột hiển thị bảng Tổng quan</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Thêm cột mới */}
          <div className="rounded-lg border bg-muted/25 p-3 space-y-3">
            <div className="text-sm font-semibold flex items-center gap-1.5">
              <Plus className="h-4 w-4 text-primary" />
              Thêm cột mới theo nhu cầu sử dụng
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs">Tên cột hiển thị *</Label>
                <Input
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="VD: Giờ tháng, Số chuyến, Ghi chú..."
                  className="h-8 text-xs bg-card"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Nguồn / Loại dữ liệu cột</Label>
                <Select
                  value={newSource}
                  onValueChange={(v) => {
                    const src = v as DashboardColumnSource;
                    setNewSource(src);
                    if (src === 'custom_field' && !newCustomFieldId && data.customFields[0]) {
                      setNewCustomFieldId(data.customFields[0].id);
                    }
                  }}
                >
                  <SelectTrigger className="h-8 text-xs bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ADDABLE_SOURCES.map((src) => (
                      <SelectItem key={src} value={src} disabled={src === 'custom_field' && data.customFields.length === 0}>
                        {COLUMN_SOURCE_LABEL[src]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {newSource === 'custom_field' && data.customFields.length > 0 && (
                <div className="space-y-1">
                  <Label className="text-xs">Chọn trường hồ sơ</Label>
                  <Select value={newCustomFieldId} onValueChange={setNewCustomFieldId}>
                    <SelectTrigger className="h-8 text-xs bg-card">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {data.customFields.map((cf) => (
                        <SelectItem key={cf.id} value={cf.id}>{cf.name || cf.id}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-1">
                <Label className="text-xs">Đơn vị (tùy chọn)</Label>
                <Input
                  value={newUnitSuffix}
                  onChange={(e) => setNewUnitSuffix(e.target.value)}
                  placeholder="VD: h, chuyến, % (hoặc bỏ trống)"
                  className="h-8 text-xs bg-card"
                />
              </div>
            </div>
            <div className="flex justify-end">
              <Button type="button" size="sm" className="h-8 text-xs" onClick={addColumn}>
                <Plus className="h-3.5 w-3.5 mr-1" /> Thêm cột vào bảng
              </Button>
            </div>
          </div>

          {/* Danh sách cột hiện có: bật/tắt, đổi tên, chỉnh đơn vị, sắp xếp, xóa */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold">
                Danh sách cột hiện tại ({columns.length})
              </div>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 text-xs text-muted-foreground"
                onClick={resetDefaults}
              >
                <RotateCcw className="h-3.5 w-3.5 mr-1" /> Khôi phục mặc định
              </Button>
            </div>

            <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
              {columns.map((col, idx) => (
                <div
                  key={col.id}
                  className="flex flex-wrap items-center gap-2 rounded-md border bg-card px-2.5 py-2"
                >
                  <Checkbox
                    checked={col.visible}
                    onCheckedChange={(v) => patchCol(col.id, { visible: Boolean(v) })}
                    aria-label={`Hiện cột ${col.label}`}
                  />
                  <div className="flex items-center gap-0.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      disabled={idx === 0}
                      onClick={() => moveCol(idx, -1)}
                      title="Đưa lên / sang trái"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      disabled={idx === columns.length - 1}
                      onClick={() => moveCol(idx, 1)}
                      title="Đưa xuống / sang phải"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <Input
                    value={col.label}
                    onChange={(e) => patchCol(col.id, { label: e.target.value })}
                    className="h-8 flex-1 min-w-[140px] text-xs font-medium"
                    placeholder="Tên cột"
                  />
                  <Input
                    value={col.unitSuffix ?? ''}
                    onChange={(e) => patchCol(col.id, { unitSuffix: e.target.value })}
                    className="h-8 w-20 text-xs"
                    placeholder="Đơn vị"
                    title="Đơn vị hiển thị sau giá trị (VD: h)"
                  />
                  <span className="text-[11px] text-muted-foreground min-w-[155px] truncate">
                    {COLUMN_SOURCE_LABEL[col.source]}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 ml-auto"
                    title="Xóa cột này"
                    onClick={() => removeCol(col.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" onClick={() => onOpenChange(false)}>
            Xong
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
