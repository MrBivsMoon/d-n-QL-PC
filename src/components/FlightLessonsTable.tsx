import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Columns3,
  Copy,
  Download,
  ListChecks,
  Palette,
  Pencil,
  Plane,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { newId, updateData, useAppData } from '@/lib/store';
import type {
  AircraftType,
  FlightLessonRow,
  LessonColumnDef,
  LessonTableConfig,
} from '@/lib/types';

const COLOR_PRESETS: Array<{ hex: string; name: string }> = [
  { hex: '#16a34a', name: 'Xanh lá' },
  { hex: '#0284c7', name: 'Xanh dương' },
  { hex: '#d97706', name: 'Hổ phách' },
  { hex: '#dc2626', name: 'Đỏ' },
  { hex: '#7c3aed', name: 'Tím' },
  { hex: '#0891b2', name: 'Xanh ngọc' },
  { hex: '#db2777', name: 'Hồng đậm' },
  { hex: '#334155', name: 'Xám đậm' },
];

interface ResolvedTable {
  aircraftTypeId: string;
  aircraftName: string;
  title: string;
  syllabusName: string;
  color: string;
  visible: boolean;
  columns: LessonColumnDef[];
  rows: FlightLessonRow[];
}

function InlineLessonCell({
  value,
  placeholder,
  isNumber = false,
  alignRight = false,
  unitSuffix,
  className = '',
  onCommit,
}: {
  value: string;
  placeholder?: string;
  isNumber?: boolean;
  alignRight?: boolean;
  unitSuffix?: string;
  className?: string;
  onCommit: (nextVal: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const [prevProp, setPrevProp] = useState(value);

  if (prevProp !== value) {
    setPrevProp(value);
    setDraft(value);
  }

  const commit = () => {
    const trimmed = draft.trim();
    setDraft(trimmed);
    if (trimmed !== value) {
      onCommit(trimmed);
    }
  };

  return (
    <div className="flex items-center gap-1">
      <Input
        type={isNumber ? 'number' : 'text'}
        step={isNumber ? 'any' : undefined}
        value={draft}
        placeholder={placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        }}
        className={`h-8 text-xs sm:text-sm bg-transparent border-transparent hover:border-input focus:bg-background focus:border-input px-2 ${
          alignRight ? 'text-right' : 'text-left'
        } ${className}`}
      />
      {unitSuffix && value && (
        <span className="text-[11px] text-muted-foreground shrink-0">{unitSuffix}</span>
      )}
    </div>
  );
}

export function FlightLessonsTable() {
  const data = useAppData();
  const rawRows = useMemo(() => data.lessonRows ?? [], [data.lessonRows]);
  const sharedColumns = useMemo(() => data.lessonColumns ?? [], [data.lessonColumns]);
  const activeAircraft = useMemo(
    () => data.aircraftTypes.filter((a) => a.active),
    [data.aircraftTypes],
  );
  const tableConfigs = useMemo(() => data.lessonTableConfigs ?? [], [data.lessonTableConfigs]);

  const [selectedAircraftFilter, setSelectedAircraftFilter] = useState<string>('all');
  const [queryText, setQueryText] = useState('');

  // Quản lý bảng & màu sắc & thêm loại máy bay
  const [managerOpen, setManagerOpen] = useState(false);
  const [newAcName, setNewAcName] = useState('');
  const [newAcSyllabus, setNewAcSyllabus] = useState('');
  const [newAcColor, setNewAcColor] = useState('#7c3aed');

  // Chỉnh sửa tên / giáo trình / màu của 1 bảng cụ thể
  const [editTableId, setEditTableId] = useState<string | null>(null);
  const [editTableTitle, setEditTableTitle] = useState('');
  const [editTableSyllabus, setEditTableSyllabus] = useState('');
  const [editTableColor, setEditTableColor] = useState('#0284c7');

  // Tùy chỉnh cột cho 1 bảng máy bay cụ thể
  const [colDialogTableId, setColDialogTableId] = useState<string | null>(null);
  const [newColLabel, setNewColLabel] = useState('');
  const [newColKind, setNewColKind] = useState<'text' | 'number'>('text');
  const [newColUnit, setNewColUnit] = useState('');

  // Thêm hàng bài bay cho 1 bảng máy bay cụ thể
  const [newRowTableId, setNewRowTableId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftNumber, setDraftNumber] = useState('');
  const [draftSymbol, setDraftSymbol] = useState('');
  const [draftDuration, setDraftDuration] = useState("0h45'");
  const [draftCustom, setDraftCustom] = useState<Record<string, string>>({});

  const fallbackAircraftId = activeAircraft[0]?.id ?? data.aircraftTypes[0]?.id ?? 'a1';

  const resolvedTables: ResolvedTable[] = useMemo(() => {
    const configByAc = new Map<string, LessonTableConfig>();
    for (const cfg of tableConfigs) {
      configByAc.set(cfg.aircraftTypeId, cfg);
    }

    const acList: AircraftType[] = [...activeAircraft];
    // Include any config whose aircraftTypeId might not be in activeAircraft just in case
    for (const cfg of tableConfigs) {
      if (!acList.some((a) => a.id === cfg.aircraftTypeId)) {
        const found = data.aircraftTypes.find((a) => a.id === cfg.aircraftTypeId);
        acList.push(found ?? { id: cfg.aircraftTypeId, name: cfg.title || cfg.aircraftTypeId, active: true });
      }
    }

    return acList.map((ac, idx) => {
      const cfg = configByAc.get(ac.id);
      const color = cfg?.color || COLOR_PRESETS[idx % COLOR_PRESETS.length].hex;
      const title = cfg?.title?.trim() || `Giáo trình bài bay ${ac.name}`;
      const syllabusName = cfg?.syllabusName?.trim() || `Áp dụng cho loại máy bay ${ac.name}`;
      const visible = cfg?.visible ?? true;
      const columns = cfg?.columns ? cfg.columns : sharedColumns;
      const rows = rawRows.filter(
        (r) => (r.aircraftTypeId || fallbackAircraftId) === ac.id,
      );
      return {
        aircraftTypeId: ac.id,
        aircraftName: ac.name,
        title,
        syllabusName,
        color,
        visible,
        columns,
        rows,
      };
    });
  }, [activeAircraft, data.aircraftTypes, tableConfigs, sharedColumns, rawRows, fallbackAircraftId]);

  const visibleTables = useMemo(
    () =>
      resolvedTables
        .filter((t) => t.visible)
        .filter((t) => selectedAircraftFilter === 'all' || t.aircraftTypeId === selectedAircraftFilter),
    [resolvedTables, selectedAircraftFilter],
  );

  const totalLessonCount = useMemo(
    () => resolvedTables.filter((t) => t.visible).reduce((sum, t) => sum + t.rows.length, 0),
    [resolvedTables],
  );

  const upsertTableConfig = (
    aircraftTypeId: string,
    updater: (prev: LessonTableConfig, table: ResolvedTable) => LessonTableConfig,
  ) => {
    const table = resolvedTables.find((t) => t.aircraftTypeId === aircraftTypeId);
    if (!table) return;
    updateData((d) => {
      const list = [...(d.lessonTableConfigs ?? [])];
      const existing = list.find((c) => c.aircraftTypeId === aircraftTypeId);
      const base: LessonTableConfig = existing ?? {
        aircraftTypeId,
        title: table.title,
        syllabusName: table.syllabusName,
        color: table.color,
        visible: table.visible,
      };
      const updated = updater(base, table);
      const next = existing
        ? list.map((c) => (c.aircraftTypeId === aircraftTypeId ? updated : c))
        : [...list, updated];
      return { ...d, lessonTableConfigs: next };
    });
  };

  const updateRowField = (
    rowId: string,
    patch: Partial<Pick<FlightLessonRow, 'name' | 'lessonNumber' | 'symbol' | 'duration' | 'aircraftTypeId'>>,
  ) => {
    updateData((d) => ({
      ...d,
      lessonRows: (d.lessonRows ?? []).map((r) => (r.id === rowId ? { ...r, ...patch } : r)),
    }));
  };

  const updateRowCustom = (rowId: string, colId: string, val: string) => {
    updateData((d) => ({
      ...d,
      lessonRows: (d.lessonRows ?? []).map((r) =>
        r.id === rowId ? { ...r, custom: { ...(r.custom ?? {}), [colId]: val } } : r,
      ),
    }));
  };

  const openAddRowModal = (table: ResolvedTable) => {
    const nextIdx = table.rows.length + 1;
    const prefix = table.aircraftName.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 5) || 'BB';
    setNewRowTableId(table.aircraftTypeId);
    setDraftName('');
    setDraftNumber(`Bài ${nextIdx}`);
    setDraftSymbol(`${prefix}-${String(nextIdx).padStart(2, '0')}`);
    setDraftDuration("0h45'");
    setDraftCustom({});
  };

  const saveNewRow = () => {
    if (!newRowTableId || !draftName.trim()) return;
    const item: FlightLessonRow = {
      id: newId(),
      aircraftTypeId: newRowTableId,
      name: draftName.trim(),
      lessonNumber: draftNumber.trim() || 'Bài mới',
      symbol: draftSymbol.trim(),
      duration: draftDuration.trim(),
      custom: Object.fromEntries(
        Object.entries(draftCustom).map(([k, v]) => [k, v.trim()]),
      ),
    };
    updateData((d) => ({
      ...d,
      lessonRows: [...(d.lessonRows ?? []), item],
    }));
    setNewRowTableId(null);
    toast.success(`Đã thêm bài bay "${item.name}".`);
  };

  const duplicateRow = (row: FlightLessonRow, aircraftTypeId: string) => {
    const copy: FlightLessonRow = {
      ...row,
      id: newId(),
      aircraftTypeId: row.aircraftTypeId || aircraftTypeId,
      name: `${row.name} (bản sao)`,
      custom: { ...(row.custom ?? {}) },
    };
    updateData((d) => {
      const list = d.lessonRows ?? [];
      const idx = list.findIndex((x) => x.id === row.id);
      const next = [...list];
      next.splice(idx >= 0 ? idx + 1 : next.length, 0, copy);
      return { ...d, lessonRows: next };
    });
    toast.success('Đã nhân bản bài bay.');
  };

  const moveRowInTable = (rowId: string, aircraftTypeId: string, dir: -1 | 1) => {
    updateData((d) => {
      const list = [...(d.lessonRows ?? [])];
      const sameTableIndices: number[] = [];
      list.forEach((r, i) => {
        if ((r.aircraftTypeId || fallbackAircraftId) === aircraftTypeId) {
          sameTableIndices.push(i);
        }
      });
      const pos = sameTableIndices.findIndex((i) => list[i].id === rowId);
      const targetPos = pos + dir;
      if (pos < 0 || targetPos < 0 || targetPos >= sameTableIndices.length) return d;
      const a = sameTableIndices[pos];
      const b = sameTableIndices[targetPos];
      const temp = list[a];
      list[a] = list[b];
      list[b] = temp;
      return { ...d, lessonRows: list };
    });
  };

  const deleteRow = (rowId: string) => {
    updateData((d) => ({
      ...d,
      lessonRows: (d.lessonRows ?? []).filter((r) => r.id !== rowId),
    }));
    toast.success('Đã xóa bài bay.');
  };

  const openEditTableModal = (table: ResolvedTable) => {
    setEditTableId(table.aircraftTypeId);
    setEditTableTitle(table.title);
    setEditTableSyllabus(table.syllabusName);
    setEditTableColor(table.color);
  };

  const saveEditTableModal = () => {
    if (!editTableId) return;
    upsertTableConfig(editTableId, (prev) => ({
      ...prev,
      title: editTableTitle.trim() || prev.title,
      syllabusName: editTableSyllabus.trim(),
      color: editTableColor,
    }));
    setEditTableId(null);
    toast.success('Đã cập nhật cấu hình bảng & màu sắc.');
  };

  const addAircraftAndTable = () => {
    const name = newAcName.trim();
    if (!name) return;
    const acId = `ac_${newId()}`;
    updateData((d) => ({
      ...d,
      aircraftTypes: [...d.aircraftTypes, { id: acId, name, active: true }],
      lessonTableConfigs: [
        ...(d.lessonTableConfigs ?? []),
        {
          aircraftTypeId: acId,
          title: `Giáo trình bài bay ${name}`,
          syllabusName: newAcSyllabus.trim() || `Giáo trình huấn luyện ${name}`,
          color: newAcColor,
          visible: true,
        },
      ],
    }));
    setNewAcName('');
    setNewAcSyllabus('');
    toast.success(`Đã tạo bảng giáo trình mới cho máy bay "${name}".`);
  };

  // Per-table column operations
  const activeColTable = resolvedTables.find((t) => t.aircraftTypeId === colDialogTableId) ?? null;

  const setTableColumns = (aircraftTypeId: string, nextCols: LessonColumnDef[]) => {
    upsertTableConfig(aircraftTypeId, (prev) => ({
      ...prev,
      columns: nextCols,
    }));
  };

  const addColumnToTable = () => {
    if (!activeColTable) return;
    const label = newColLabel.trim();
    if (!label) return;
    const col: LessonColumnDef = {
      id: `lc_${newId()}`,
      label,
      kind: newColKind,
      unitSuffix: newColUnit.trim() || undefined,
      visible: true,
    };
    setTableColumns(activeColTable.aircraftTypeId, [...activeColTable.columns, col]);
    setNewColLabel('');
    setNewColUnit('');
    toast.success(`Đã thêm cột "${label}" vào bảng ${activeColTable.aircraftName}.`);
  };

  const updateTableColumn = (
    table: ResolvedTable,
    colId: string,
    patch: Partial<LessonColumnDef>,
  ) => {
    setTableColumns(
      table.aircraftTypeId,
      table.columns.map((c) => (c.id === colId ? { ...c, ...patch } : c)),
    );
  };

  const moveTableColumn = (table: ResolvedTable, colId: string, dir: -1 | 1) => {
    const list = [...table.columns];
    const idx = list.findIndex((c) => c.id === colId);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= list.length) return;
    const [item] = list.splice(idx, 1);
    list.splice(target, 0, item);
    setTableColumns(table.aircraftTypeId, list);
  };

  const removeTableColumn = (table: ResolvedTable, colId: string) => {
    setTableColumns(
      table.aircraftTypeId,
      table.columns.filter((c) => c.id !== colId),
    );
    toast.success('Đã xóa cột tùy chỉnh.');
  };

  const exportTableCsv = (table: ResolvedTable, tableRows: FlightLessonRow[]) => {
    const visCols = table.columns.filter((c) => c.visible);
    const headers = [
      'Loại máy bay',
      'Tên các bài bay',
      'Số hiệu bài bay',
      'Ký hiệu bài bay',
      'Thời gian của từng bài',
      ...visCols.map((c) => (c.unitSuffix ? `${c.label} (${c.unitSuffix})` : c.label)),
    ];
    const esc = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [
      headers.map(esc).join(','),
      ...tableRows.map((r) =>
        [
          table.aircraftName,
          r.name,
          r.lessonNumber,
          r.symbol,
          r.duration,
          ...visCols.map((c) => r.custom?.[c.id] ?? ''),
        ]
          .map(esc)
          .join(','),
      ),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bai-bay-${table.aircraftName.toLowerCase().replace(/\s+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeNewRowTable = resolvedTables.find((t) => t.aircraftTypeId === newRowTableId) ?? null;

  return (
    <div id="section-lessons" className="space-y-4">
      {/* Thanh điều khiển tổng thể & chọn loại máy bay */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base font-semibold flex items-center gap-2">
                <ListChecks className="h-4 w-4 text-primary" />
                Bảng danh mục bài bay theo giáo trình &amp; từng loại máy bay ({visibleTables.length} bảng · {totalLessonCount} bài)
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                Mỗi loại máy bay là một bảng phân biệt theo màu sắc; thứ tự cột chuẩn: Tên bài bay · Số hiệu · Ký hiệu · Thời gian. Có thể tùy chỉnh màu, cột và hàng cho từng loại.
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={() => setManagerOpen(true)}>
              <SlidersHorizontal className="h-3.5 w-3.5 mr-1.5" />
              Quản lý loại máy bay &amp; Màu bảng
            </Button>
          </div>

          {/* Bộ lọc theo loại máy bay phân màu + tìm kiếm */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedAircraftFilter('all')}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  selectedAircraftFilter === 'all'
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-background hover:bg-muted'
                }`}
              >
                Tất cả loại máy bay ({resolvedTables.filter((t) => t.visible).length})
              </button>
              {resolvedTables
                .filter((t) => t.visible)
                .map((t) => {
                  const active = selectedAircraftFilter === t.aircraftTypeId;
                  return (
                    <button
                      key={t.aircraftTypeId}
                      type="button"
                      onClick={() =>
                        setSelectedAircraftFilter(active ? 'all' : t.aircraftTypeId)
                      }
                      className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-all"
                      style={
                        active
                          ? {
                              backgroundColor: t.color,
                              borderColor: t.color,
                              color: '#ffffff',
                            }
                          : {
                              borderColor: `${t.color}66`,
                              backgroundColor: `${t.color}12`,
                              color: t.color,
                            }
                      }
                    >
                      <span
                        className="h-2 w-2 rounded-full shrink-0"
                        style={{ backgroundColor: active ? '#ffffff' : t.color }}
                      />
                      <span>{t.aircraftName}</span>
                      <span className="opacity-80">({t.rows.length})</span>
                    </button>
                  );
                })}
            </div>

            <div className="relative min-w-[210px] sm:w-64">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="Tìm bài bay, số hiệu, ký hiệu..."
                className="h-8 pl-8 text-xs"
              />
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Mỗi loại máy bay là 1 bảng riêng biệt với màu sắc nhận diện */}
      {visibleTables.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground space-y-2">
            <div>Không có bảng loại máy bay nào đang bật hiển thị.</div>
            <Button size="sm" variant="outline" onClick={() => setManagerOpen(true)}>
              Mở quản lý loại máy bay &amp; Màu bảng
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {visibleTables.map((table) => {
            const visibleCols = table.columns.filter((c) => c.visible);
            const q = queryText.trim().toLowerCase();
            const filteredRows = q
              ? table.rows.filter((r) => {
                  const customText = Object.values(r.custom ?? {}).join(' ');
                  const hay = `${r.name} ${r.lessonNumber} ${r.symbol} ${r.duration} ${customText}`.toLowerCase();
                  return hay.includes(q);
                })
              : table.rows;

            return (
              <Card
                key={table.aircraftTypeId}
                className="overflow-hidden border shadow-xs"
                style={{
                  borderLeftWidth: '5px',
                  borderLeftColor: table.color,
                  borderColor: `${table.color}44`,
                }}
              >
                <CardHeader
                  className="pb-2.5 border-b"
                  style={{
                    backgroundColor: `${table.color}12`,
                    borderBottomColor: `${table.color}30`,
                  }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          className="text-xs font-semibold text-white border-0"
                          style={{ backgroundColor: table.color }}
                        >
                          <Plane className="h-3 w-3 mr-1" />
                          {table.aircraftName}
                        </Badge>
                        <span className="font-bold text-sm sm:text-base text-foreground">
                          {table.title}
                        </span>
                        <Badge variant="outline" className="text-[11px] bg-white/80">
                          {filteredRows.length} bài bay · {4 + visibleCols.length} cột
                        </Badge>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {table.syllabusName}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {/* Bộ chọn màu nhanh ngay trên đầu bảng */}
                      <div
                        className="inline-flex items-center gap-1 rounded-md border bg-white/90 px-1.5 py-1"
                        title="Đổi màu nhận diện bảng"
                      >
                        {COLOR_PRESETS.slice(0, 6).map((c) => (
                          <button
                            key={c.hex}
                            type="button"
                            onClick={() =>
                              upsertTableConfig(table.aircraftTypeId, (prev) => ({
                                ...prev,
                                color: c.hex,
                              }))
                            }
                            title={`Đổi sang màu ${c.name}`}
                            className={`h-3.5 w-3.5 rounded-full transition-transform hover:scale-125 ${
                              table.color.toLowerCase() === c.hex.toLowerCase()
                                ? 'ring-2 ring-offset-1 ring-slate-800 scale-110'
                                : ''
                            }`}
                            style={{ backgroundColor: c.hex }}
                          />
                        ))}
                        <label
                          className="cursor-pointer pl-0.5 text-muted-foreground hover:text-foreground"
                          title="Chọn màu tùy ý"
                        >
                          <Palette className="h-3.5 w-3.5" />
                          <input
                            type="color"
                            value={table.color}
                            onChange={(e) =>
                              upsertTableConfig(table.aircraftTypeId, (prev) => ({
                                ...prev,
                                color: e.target.value,
                              }))
                            }
                            className="sr-only"
                          />
                        </label>
                      </div>

                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs bg-white/90"
                        onClick={() => openEditTableModal(table)}
                        title="Đổi tên bảng / giáo trình"
                      >
                        <Pencil className="h-3 w-3 mr-1" /> Sửa tiêu đề
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs bg-white/90"
                        onClick={() => exportTableCsv(table, filteredRows)}
                        disabled={filteredRows.length === 0}
                      >
                        <Download className="h-3 w-3 mr-1" /> CSV
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs bg-white/90"
                        onClick={() => setColDialogTableId(table.aircraftTypeId)}
                      >
                        <Columns3 className="h-3 w-3 mr-1" /> Cột ({table.columns.length})
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        className="h-7 px-2.5 text-xs text-white"
                        style={{ backgroundColor: table.color }}
                        onClick={() => openAddRowModal(table)}
                      >
                        <Plus className="h-3.5 w-3.5 mr-1" /> Thêm bài bay
                      </Button>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow
                          style={{
                            backgroundColor: `${table.color}14`,
                            borderBottomColor: `${table.color}33`,
                          }}
                        >
                          <TableHead className="w-10 text-center text-xs">#</TableHead>
                          <TableHead className="min-w-[230px]">Tên các bài bay</TableHead>
                          <TableHead className="min-w-[115px]">Số hiệu bài bay</TableHead>
                          <TableHead className="min-w-[120px]">Ký hiệu bài bay</TableHead>
                          <TableHead className="min-w-[130px]">Thời gian của từng bài</TableHead>
                          {visibleCols.map((col) => (
                            <TableHead
                              key={col.id}
                              className={`min-w-[125px] ${col.kind === 'number' ? 'text-right' : ''}`}
                            >
                              {col.label}
                              {col.unitSuffix ? (
                                <span className="text-[11px] font-normal text-muted-foreground ml-1">
                                  ({col.unitSuffix})
                                </span>
                              ) : null}
                            </TableHead>
                          ))}
                          <TableHead className="w-28 text-right">Hàng</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredRows.length === 0 ? (
                          <TableRow>
                            <TableCell
                              colSpan={6 + visibleCols.length}
                              className="text-center py-6 text-muted-foreground text-xs sm:text-sm"
                            >
                              {q
                                ? `Không tìm thấy bài bay phù hợp với "${queryText}" trong bảng ${table.aircraftName}.`
                                : `Chưa có bài bay nào cho ${table.aircraftName}. Nhấn "Thêm bài bay" để nhập dữ liệu.`}
                            </TableCell>
                          </TableRow>
                        ) : (
                          filteredRows.map((row, idx) => (
                            <TableRow key={row.id} className="hover:bg-muted/20">
                              <TableCell className="text-center text-xs text-muted-foreground font-mono">
                                {idx + 1}
                              </TableCell>
                              <TableCell className="p-1">
                                <InlineLessonCell
                                  value={row.name}
                                  placeholder="Nhập tên bài bay..."
                                  className="font-medium"
                                  onCommit={(v) => updateRowField(row.id, { name: v || row.name })}
                                />
                              </TableCell>
                              <TableCell className="p-1">
                                <InlineLessonCell
                                  value={row.lessonNumber}
                                  placeholder="VD: Bài 1"
                                  onCommit={(v) => updateRowField(row.id, { lessonNumber: v })}
                                />
                              </TableCell>
                              <TableCell className="p-1">
                                <InlineLessonCell
                                  value={row.symbol}
                                  placeholder="VD: Y52-VK"
                                  className="font-mono font-semibold"
                                  onCommit={(v) => updateRowField(row.id, { symbol: v })}
                                />
                              </TableCell>
                              <TableCell className="p-1">
                                <InlineLessonCell
                                  value={row.duration}
                                  placeholder="VD: 0h45'"
                                  onCommit={(v) => updateRowField(row.id, { duration: v })}
                                />
                              </TableCell>
                              {visibleCols.map((col) => (
                                <TableCell key={col.id} className="p-1">
                                  <InlineLessonCell
                                    value={row.custom?.[col.id] ?? ''}
                                    isNumber={col.kind === 'number'}
                                    alignRight={col.kind === 'number'}
                                    unitSuffix={col.unitSuffix}
                                    placeholder={col.kind === 'number' ? '0' : 'Nhập...'}
                                    onCommit={(v) => updateRowCustom(row.id, col.id, v)}
                                  />
                                </TableCell>
                              ))}
                              <TableCell className="text-right p-1 whitespace-nowrap">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7"
                                  title="Đưa lên"
                                  disabled={Boolean(q) || idx === 0}
                                  onClick={() => moveRowInTable(row.id, table.aircraftTypeId, -1)}
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7"
                                  title="Đưa xuống"
                                  disabled={Boolean(q) || idx === filteredRows.length - 1}
                                  onClick={() => moveRowInTable(row.id, table.aircraftTypeId, 1)}
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7"
                                  title="Nhân bản hàng"
                                  onClick={() => duplicateRow(row, table.aircraftTypeId)}
                                >
                                  <Copy className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-destructive"
                                  title="Xóa hàng"
                                  onClick={() => deleteRow(row.id)}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Dialog thêm bài bay mới vào 1 bảng máy bay cụ thể */}
      <Dialog open={Boolean(activeNewRowTable)} onOpenChange={(v) => { if (!v) setNewRowTableId(null); }}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {activeNewRowTable && (
                <Badge
                  className="text-xs text-white border-0"
                  style={{ backgroundColor: activeNewRowTable.color }}
                >
                  {activeNewRowTable.aircraftName}
                </Badge>
              )}
              <span>Thêm hàng bài bay mới</span>
            </DialogTitle>
          </DialogHeader>
          {activeNewRowTable && (
            <div className="grid gap-3 sm:grid-cols-2 py-1">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Tên các bài bay *</Label>
                <Input
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder="VD: Bay hồi phục kỹ thuật lái vòng kín đơn giản"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Số hiệu bài bay</Label>
                <Input
                  value={draftNumber}
                  onChange={(e) => setDraftNumber(e.target.value)}
                  placeholder="VD: Bài 1"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Ký hiệu bài bay</Label>
                <Input
                  value={draftSymbol}
                  onChange={(e) => setDraftSymbol(e.target.value)}
                  placeholder="VD: Y52-VK"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Thời gian của từng bài</Label>
                <Input
                  value={draftDuration}
                  onChange={(e) => setDraftDuration(e.target.value)}
                  placeholder="VD: 0h45' hoặc 45 phút"
                />
              </div>
              {activeNewRowTable.columns.map((col) => (
                <div key={col.id} className="space-y-1.5">
                  <Label>
                    {col.label}
                    {col.unitSuffix ? ` (${col.unitSuffix})` : ''}
                  </Label>
                  <Input
                    type={col.kind === 'number' ? 'number' : 'text'}
                    value={draftCustom[col.id] ?? ''}
                    onChange={(e) =>
                      setDraftCustom((prev) => ({ ...prev, [col.id]: e.target.value }))
                    }
                  />
                </div>
              ))}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewRowTableId(null)}>
              Hủy
            </Button>
            <Button onClick={saveNewRow} disabled={!draftName.trim()}>
              Thêm vào bảng
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog tùy chỉnh / thêm cột riêng cho 1 loại máy bay */}
      <Dialog open={Boolean(activeColTable)} onOpenChange={(v) => { if (!v) setColDialogTableId(null); }}>
        <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {activeColTable && (
                <Badge
                  className="text-xs text-white border-0"
                  style={{ backgroundColor: activeColTable.color }}
                >
                  {activeColTable.aircraftName}
                </Badge>
              )}
              <span>Tùy chỉnh cột riêng cho bảng bài bay</span>
            </DialogTitle>
          </DialogHeader>
          {activeColTable && (
            <div className="space-y-4">
              <div className="rounded-md border bg-muted/30 p-3 text-xs text-muted-foreground space-y-1">
                <div className="font-semibold text-foreground">4 cột mặc định luôn hiển thị theo thứ tự:</div>
                <div>1. Tên các bài bay → 2. Số hiệu bài bay → 3. Ký hiệu bài bay → 4. Thời gian của từng bài</div>
              </div>

              <div className="rounded-md border p-3 space-y-2.5 bg-card">
                <div className="text-sm font-semibold">
                  Thêm cột bổ sung cho {activeColTable.aircraftName}
                </div>
                <div className="grid gap-2 sm:grid-cols-4">
                  <div className="sm:col-span-2">
                    <Input
                      value={newColLabel}
                      onChange={(e) => setNewColLabel(e.target.value)}
                      placeholder="Tên cột (VD: ĐKKT, Dây bay, Giãn cách...)"
                    />
                  </div>
                  <Select value={newColKind} onValueChange={(v) => setNewColKind(v as 'text' | 'number')}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="text">Chữ / văn bản</SelectItem>
                      <SelectItem value="number">Số</SelectItem>
                    </SelectContent>
                  </Select>
                  <Input
                    value={newColUnit}
                    onChange={(e) => setNewColUnit(e.target.value)}
                    placeholder="Đơn vị (VD: ngày)"
                  />
                </div>
                <Button size="sm" onClick={addColumnToTable} disabled={!newColLabel.trim()}>
                  <Plus className="h-3.5 w-3.5 mr-1" /> Thêm cột vào bảng {activeColTable.aircraftName}
                </Button>
              </div>

              <div className="space-y-2">
                <div className="text-sm font-semibold">
                  Các cột tùy chỉnh của {activeColTable.aircraftName} ({activeColTable.columns.length})
                </div>
                {activeColTable.columns.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-2">
                    Chưa có cột bổ sung nào cho bảng này.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {activeColTable.columns.map((col, idx) => (
                      <div
                        key={col.id}
                        className="flex flex-wrap items-center gap-2 rounded-md border p-2 bg-background"
                      >
                        <Switch
                          checked={col.visible}
                          onCheckedChange={(v) => updateTableColumn(activeColTable, col.id, { visible: v })}
                          title="Hiện / Ẩn cột"
                        />
                        <Input
                          value={col.label}
                          onChange={(e) => updateTableColumn(activeColTable, col.id, { label: e.target.value })}
                          className="h-8 flex-1 min-w-[140px] text-xs"
                        />
                        <Input
                          value={col.unitSuffix ?? ''}
                          onChange={(e) =>
                            updateTableColumn(activeColTable, col.id, { unitSuffix: e.target.value || undefined })
                          }
                          placeholder="Đơn vị"
                          className="h-8 w-20 text-xs"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          disabled={idx === 0}
                          onClick={() => moveTableColumn(activeColTable, col.id, -1)}
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          disabled={idx === activeColTable.columns.length - 1}
                          onClick={() => moveTableColumn(activeColTable, col.id, 1)}
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive"
                          onClick={() => removeTableColumn(activeColTable, col.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setColDialogTableId(null)}>Xong</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog chỉnh tiêu đề, giáo trình & màu của 1 bảng */}
      <Dialog open={Boolean(editTableId)} onOpenChange={(v) => { if (!v) setEditTableId(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Điều chỉnh thông tin &amp; màu sắc bảng</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div className="space-y-1.5">
              <Label>Tiêu đề bảng</Label>
              <Input
                value={editTableTitle}
                onChange={(e) => setEditTableTitle(e.target.value)}
                placeholder="VD: Giáo trình bài bay Su-30MK2"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Mô tả giáo trình / ghi chú bảng</Label>
              <Input
                value={editTableSyllabus}
                onChange={(e) => setEditTableSyllabus(e.target.value)}
                placeholder="VD: Huấn luyện tiêm kích đa năng..."
              />
            </div>
            <div className="space-y-1.5">
              <Label>Màu nhận diện bảng</Label>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {COLOR_PRESETS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => setEditTableColor(c.hex)}
                    title={c.name}
                    className={`h-6 w-6 rounded-full border transition-transform hover:scale-110 ${
                      editTableColor.toLowerCase() === c.hex.toLowerCase()
                        ? 'ring-2 ring-offset-2 ring-slate-900 scale-110'
                        : ''
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
                <Input
                  type="color"
                  value={editTableColor}
                  onChange={(e) => setEditTableColor(e.target.value)}
                  className="h-8 w-12 p-1 cursor-pointer"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTableId(null)}>Hủy</Button>
            <Button onClick={saveEditTableModal}>Lưu thay đổi</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog quản lý tất cả các bảng máy bay & thêm loại máy bay mới */}
      <Dialog open={managerOpen} onOpenChange={setManagerOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Quản lý bảng danh mục theo loại máy bay &amp; Màu sắc</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="rounded-md border p-3 space-y-2.5 bg-muted/20">
              <div className="text-sm font-semibold">Thêm loại máy bay &amp; bảng giáo trình mới</div>
              <div className="grid gap-2 sm:grid-cols-6 items-center">
                <Input
                  value={newAcName}
                  onChange={(e) => setNewAcName(e.target.value)}
                  placeholder="Tên máy bay (VD: MiG-21, Mi-17...)"
                  className="sm:col-span-2 bg-white"
                />
                <Input
                  value={newAcSyllabus}
                  onChange={(e) => setNewAcSyllabus(e.target.value)}
                  placeholder="Tên giáo trình áp dụng..."
                  className="sm:col-span-3 bg-white"
                />
                <div className="flex items-center gap-2">
                  <Input
                    type="color"
                    value={newAcColor}
                    onChange={(e) => setNewAcColor(e.target.value)}
                    className="h-9 w-14 p-1 cursor-pointer bg-white"
                    title="Chọn màu cho bảng máy bay mới"
                  />
                </div>
              </div>
              <Button size="sm" onClick={addAircraftAndTable} disabled={!newAcName.trim()}>
                <Plus className="h-3.5 w-3.5 mr-1" /> Thêm loại máy bay &amp; tạo bảng
              </Button>
            </div>

            <div className="space-y-2">
              <div className="text-sm font-semibold">
                Danh sách các bảng loại máy bay ({resolvedTables.length})
              </div>
              <div className="space-y-2">
                {resolvedTables.map((t) => (
                  <div
                    key={t.aircraftTypeId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-2.5 bg-card"
                    style={{ borderLeftWidth: '4px', borderLeftColor: t.color }}
                  >
                    <div className="flex items-center gap-2 min-w-[180px] flex-1">
                      <Switch
                        checked={t.visible}
                        onCheckedChange={(v) =>
                          upsertTableConfig(t.aircraftTypeId, (prev) => ({
                            ...prev,
                            visible: v,
                          }))
                        }
                        title="Hiện / Ẩn bảng này"
                      />
                      <div>
                        <div className="font-semibold text-sm flex items-center gap-1.5">
                          <span
                            className="h-2.5 w-2.5 rounded-full inline-block"
                            style={{ backgroundColor: t.color }}
                          />
                          <span>{t.aircraftName}</span>
                          <span className="text-xs font-normal text-muted-foreground">
                            ({t.rows.length} bài)
                          </span>
                        </div>
                        <div className="text-xs text-muted-foreground">{t.syllabusName}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {COLOR_PRESETS.slice(0, 6).map((c) => (
                        <button
                          key={c.hex}
                          type="button"
                          onClick={() =>
                            upsertTableConfig(t.aircraftTypeId, (prev) => ({
                              ...prev,
                              color: c.hex,
                            }))
                          }
                          className={`h-4 w-4 rounded-full ${
                            t.color.toLowerCase() === c.hex.toLowerCase()
                              ? 'ring-2 ring-offset-1 ring-slate-900'
                              : ''
                          }`}
                          style={{ backgroundColor: c.hex }}
                          title={c.name}
                        />
                      ))}
                      <Input
                        type="color"
                        value={t.color}
                        onChange={(e) =>
                          upsertTableConfig(t.aircraftTypeId, (prev) => ({
                            ...prev,
                            color: e.target.value,
                          }))
                        }
                        className="h-7 w-10 p-0.5 cursor-pointer"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs"
                        onClick={() => openEditTableModal(t)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => setManagerOpen(false)}>Đóng</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
