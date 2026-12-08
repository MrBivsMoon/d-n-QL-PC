import { useMemo, useState } from 'react';
import {
  CalendarDays,
  Plus,
  Pencil,
  Trash2,
  List,
  Grid2X2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { formatVN, todayStr } from '@/lib/qualification';
import type { FlightSession, FlightSessionType } from '@/lib/types';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const SESSION_TYPE_LABEL: Record<FlightSessionType, string> = {
  training: 'Huấn luyện',
  mission: 'Nhiệm vụ',
  night: 'Ban bay đêm',
  mixed: 'Huấn luyện + Nhiệm vụ',
};

function defaultTitleForType(t: FlightSessionType): string {
  switch (t) {
    case 'training':
      return 'Ban bay huấn luyện';
    case 'mission':
      return 'Ban bay nhiệm vụ';
    case 'night':
      return 'Ban bay đêm';
    case 'mixed':
      return 'Ban bay huấn luyện & nhiệm vụ';
  }
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function daysInMonth(year: number, month1to12: number): number {
  return new Date(year, month1to12, 0).getDate();
}

/** Thứ 2 = 0 ... Chủ nhật = 6 */
function firstWeekdayMon0(year: number, month1to12: number): number {
  const jsDay = new Date(year, month1to12 - 1, 1).getDay(); // 0=Sun, 1=Mon...
  return (jsDay + 6) % 7;
}

function SessionSwatch({ type, className = 'h-3 w-3' }: { type: FlightSessionType; className?: string }) {
  if (type === 'mixed') {
    return (
      <span
        className={`${className} rounded-sm inline-block shrink-0`}
        style={{ background: 'linear-gradient(135deg, #16a34a 50%, #dc2626 50%)' }}
      />
    );
  }
  const cls =
    type === 'training'
      ? 'bg-emerald-600'
      : type === 'mission'
        ? 'bg-red-600'
        : 'bg-neutral-950';
  return <span className={`${className} rounded-sm inline-block shrink-0 ${cls}`} />;
}

function SessionTypeBadge({ type }: { type: FlightSessionType }) {
  const cls =
    type === 'training'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
      : type === 'mission'
        ? 'border-red-200 bg-red-50 text-red-800'
        : type === 'night'
          ? 'border-neutral-800 bg-neutral-900 text-white'
          : 'border-emerald-300 bg-gradient-to-r from-emerald-50 to-red-50 text-slate-900';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${cls}`}>
      <SessionSwatch type={type} className="h-2.5 w-2.5" />
      {SESSION_TYPE_LABEL[type]}
    </span>
  );
}

export function AnnualFlightCalendar({
  year,
  unitFilter,
}: {
  year: number;
  unitFilter: string;
}) {
  const data = useAppData();
  const today = todayStr();
  const [typeFilter, setTypeFilter] = useState<'all' | FlightSessionType>('all');
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('calendar');

  // Dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formDate, setFormDate] = useState<string>(today);
  const [formType, setFormType] = useState<FlightSessionType>('training');
  const [formTitle, setFormTitle] = useState<string>('');
  const [formUnitId, setFormUnitId] = useState<string>('');
  const [formNote, setFormNote] = useState<string>('');

  const sessions = useMemo(() => data.flightSessions ?? [], [data.flightSessions]);

  const scopedYearSessions = useMemo(() => {
    const prefix = `${year}-`;
    return sessions
      .filter((s) => s.date.startsWith(prefix))
      .filter((s) => unitFilter === 'all' || !s.unitId || s.unitId === unitFilter)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [sessions, year, unitFilter]);

  const mixedCombinedDates = useMemo(() => {
    const map = new Map<string, { tr: boolean; ms: boolean; mx: boolean }>();
    for (const s of scopedYearSessions) {
      const cur = map.get(s.date) ?? { tr: false, ms: false, mx: false };
      if (s.type === 'training') cur.tr = true;
      if (s.type === 'mission') cur.ms = true;
      if (s.type === 'mixed') cur.mx = true;
      map.set(s.date, cur);
    }
    const set = new Set<string>();
    for (const [dt, v] of map) {
      if (v.mx || (v.tr && v.ms)) set.add(dt);
    }
    return set;
  }, [scopedYearSessions]);

  const yearSessions = useMemo(() => {
    if (typeFilter === 'all') return scopedYearSessions;
    if (typeFilter === 'mixed') {
      return scopedYearSessions.filter(
        (s) => s.type === 'mixed' || mixedCombinedDates.has(s.date),
      );
    }
    return scopedYearSessions.filter((s) => s.type === typeFilter);
  }, [scopedYearSessions, typeFilter, mixedCombinedDates]);

  const byDate = useMemo(() => {
    const map = new Map<string, FlightSession[]>();
    for (const s of yearSessions) {
      const list = map.get(s.date) ?? [];
      list.push(s);
      map.set(s.date, list);
    }
    return map;
  }, [yearSessions]);

  const stats = useMemo(() => {
    const training = scopedYearSessions.filter((s) => s.type === 'training');
    const mission = scopedYearSessions.filter((s) => s.type === 'mission');
    const night = scopedYearSessions.filter((s) => s.type === 'night');
    const mixed = scopedYearSessions.filter((s) => s.type === 'mixed');
    return {
      totalCount: scopedYearSessions.length,
      trainingCount: training.length,
      trainingDays: new Set(training.map((s) => s.date)).size,
      missionCount: mission.length,
      missionDays: new Set(mission.map((s) => s.date)).size,
      nightCount: night.length,
      nightDays: new Set(night.map((s) => s.date)).size,
      mixedCount: mixed.length,
      mixedDays: mixedCombinedDates.size,
    };
  }, [scopedYearSessions, mixedCombinedDates]);

  const openForDate = (dateStr: string) => {
    setEditingId(null);
    setFormDate(dateStr);
    setFormType('training');
    setFormTitle('');
    setFormUnitId(unitFilter !== 'all' ? unitFilter : '');
    setFormNote('');
    setDialogOpen(true);
  };

  const openEditSession = (s: FlightSession) => {
    setEditingId(s.id);
    setFormDate(s.date);
    setFormType(s.type);
    setFormTitle(s.title);
    setFormUnitId(s.unitId || '');
    setFormNote(s.note || '');
    setDialogOpen(true);
  };

  const resetFormToNew = () => {
    setEditingId(null);
    setFormType('training');
    setFormTitle('');
    setFormUnitId(unitFilter !== 'all' ? unitFilter : '');
    setFormNote('');
  };

  const saveSession = () => {
    if (!formDate) return;
    const cleanTitle = formTitle.trim() || defaultTitleForType(formType);

    updateData((d) => {
      const existing = d.flightSessions ?? [];
      if (editingId) {
        return {
          ...d,
          flightSessions: existing.map((item) =>
            item.id === editingId
              ? {
                  ...item,
                  date: formDate,
                  type: formType,
                  title: cleanTitle,
                  unitId: formUnitId,
                  note: formNote.trim(),
                }
              : item,
          ),
        };
      }
      const created: FlightSession = {
        id: newId(),
        date: formDate,
        type: formType,
        title: cleanTitle,
        unitId: formUnitId,
        note: formNote.trim(),
      };
      return {
        ...d,
        flightSessions: [...existing, created],
      };
    });

    toast.success(
      editingId
        ? `Đã cập nhật ban bay ngày ${formatVN(formDate)}.`
        : `Đã thêm ${SESSION_TYPE_LABEL[formType].toLowerCase()} ngày ${formatVN(formDate)}.`,
    );
    setEditingId(null);
    setFormTitle('');
    setFormNote('');
  };

  const deleteSession = (id: string) => {
    if (!confirm('Xóa ban bay này khỏi lịch năm?')) return;
    updateData((d) => ({
      ...d,
      flightSessions: (d.flightSessions ?? []).filter((s) => s.id !== id),
    }));
    if (editingId === id) {
      resetFormToNew();
    }
    toast.success('Đã xóa ban bay khỏi lịch.');
  };

  const sessionsOnFormDate = useMemo(
    () =>
      sessions
        .filter((s) => s.date === formDate)
        .filter((s) => unitFilter === 'all' || !s.unitId || s.unitId === unitFilter),
    [sessions, formDate, unitFilter],
  );

  const unitNameOf = (id: string) =>
    id ? (data.units.find((u) => u.id === id)?.name ?? '—') : 'Toàn đơn vị';

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-primary shrink-0" />
              Lịch các ban bay trong năm {year}
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              Nhấp trực tiếp vào ngày bất kỳ trên lịch để thêm mới, sửa hoặc xóa ban bay nếu nhập sai
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Bộ lọc loại ban bay */}
            <div className="inline-flex flex-wrap rounded-md border bg-muted/30 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setTypeFilter('all')}
                className={`px-2 py-1 rounded-sm font-medium transition-colors ${
                  typeFilter === 'all' ? 'bg-card shadow-xs text-foreground' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Tất cả ({stats.totalCount})
              </button>
              <button
                type="button"
                onClick={() => setTypeFilter('training')}
                className={`px-2 py-1 rounded-sm font-medium transition-colors flex items-center gap-1 ${
                  typeFilter === 'training' ? 'bg-emerald-600 text-white shadow-xs' : 'text-emerald-700 hover:bg-emerald-50'
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-current" />
                Huấn luyện ({stats.trainingCount})
              </button>
              <button
                type="button"
                onClick={() => setTypeFilter('mission')}
                className={`px-2 py-1 rounded-sm font-medium transition-colors flex items-center gap-1 ${
                  typeFilter === 'mission' ? 'bg-red-600 text-white shadow-xs' : 'text-red-700 hover:bg-red-50'
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-current" />
                Nhiệm vụ ({stats.missionCount})
              </button>
              <button
                type="button"
                onClick={() => setTypeFilter('night')}
                className={`px-2 py-1 rounded-sm font-medium transition-colors flex items-center gap-1 ${
                  typeFilter === 'night' ? 'bg-neutral-950 text-white shadow-xs' : 'text-neutral-900 hover:bg-neutral-200/70'
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-current" />
                Bay đêm ({stats.nightCount})
              </button>
              <button
                type="button"
                onClick={() => setTypeFilter('mixed')}
                className={`px-2 py-1 rounded-sm font-medium transition-colors flex items-center gap-1 ${
                  typeFilter === 'mixed'
                    ? 'bg-slate-800 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <SessionSwatch type="mixed" className="h-2.5 w-2.5" />
                HL + NV ({stats.mixedDays})
              </button>
            </div>

            {/* Chuyển chế độ Lịch / Danh sách */}
            <div className="inline-flex rounded-md border bg-muted/30 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className={`px-2 py-1 rounded-sm flex items-center gap-1 font-medium ${
                  viewMode === 'calendar' ? 'bg-card shadow-xs text-foreground' : 'text-muted-foreground'
                }`}
              >
                <Grid2X2 className="h-3.5 w-3.5" /> Lịch 12 tháng
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`px-2 py-1 rounded-sm flex items-center gap-1 font-medium ${
                  viewMode === 'list' ? 'bg-card shadow-xs text-foreground' : 'text-muted-foreground'
                }`}
              >
                <List className="h-3.5 w-3.5" /> Danh sách ({yearSessions.length})
              </button>
            </div>

            <Button
              size="sm"
              className="h-8 text-xs"
              onClick={() =>
                openForDate(
                  today.startsWith(`${year}-`) ? today : `${year}-${pad2(new Date().getMonth() + 1)}-01`,
                )
              }
            >
              <Plus className="h-3.5 w-3.5 mr-1" /> Nhập ban bay
            </Button>
          </div>
        </div>

        {/* Chú thích màu sắc & thống kê nhanh */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-2 text-xs">
          <div className="flex items-center gap-1.5">
            <SessionSwatch type="training" />
            <span>
              <b>Ban bay huấn luyện</b>: {stats.trainingCount} ban ({stats.trainingDays} ngày)
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <SessionSwatch type="mission" />
            <span>
              <b>Ban bay nhiệm vụ</b>: {stats.missionCount} ban ({stats.missionDays} ngày)
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <SessionSwatch type="night" />
            <span>
              <b>Ban bay đêm</b>: {stats.nightCount} ban ({stats.nightDays} ngày)
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <SessionSwatch type="mixed" />
            <span>
              <b>Cả huấn luyện &amp; nhiệm vụ</b>: {stats.mixedDays} ngày
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {viewMode === 'calendar' ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 12 }, (_, idx) => idx + 1).map((month) => {
              const totalDays = daysInMonth(year, month);
              const offset = firstWeekdayMon0(year, month);
              const monthPrefix = `${year}-${pad2(month)}-`;
              const monthList = yearSessions.filter((s) => s.date.startsWith(monthPrefix));
              const hlCount = monthList.filter((s) => s.type === 'training').length;
              const nvCount = monthList.filter((s) => s.type === 'mission').length;
              const nightCount = monthList.filter((s) => s.type === 'night').length;
              const mixedCount = monthList.filter((s) => s.type === 'mixed').length;

              return (
                <div key={month} className="rounded-lg border bg-card/60 p-2.5">
                  <div className="flex items-center justify-between gap-1 mb-2">
                    <span className="text-xs font-bold text-foreground">
                      Tháng {month}
                    </span>
                    <div className="flex flex-wrap items-center justify-end gap-1 text-[10px] font-semibold">
                      {hlCount > 0 && (
                        <span className="rounded bg-emerald-100 text-emerald-800 px-1.5 py-0.5">
                          {hlCount} HL
                        </span>
                      )}
                      {nvCount > 0 && (
                        <span className="rounded bg-red-100 text-red-800 px-1.5 py-0.5">
                          {nvCount} NV
                        </span>
                      )}
                      {nightCount > 0 && (
                        <span className="rounded bg-neutral-900 text-white px-1.5 py-0.5">
                          {nightCount} Đêm
                        </span>
                      )}
                      {mixedCount > 0 && (
                        <span
                          className="rounded text-white px-1.5 py-0.5"
                          style={{ background: 'linear-gradient(135deg, #16a34a 50%, #dc2626 50%)' }}
                        >
                          {mixedCount} HL+NV
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-7 gap-0.5 text-center mb-1">
                    {WEEKDAYS.map((w, wi) => (
                      <div
                        key={w}
                        className={`text-[10px] font-medium ${
                          wi === 6 ? 'text-red-500/80' : 'text-muted-foreground'
                        }`}
                      >
                        {w}
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-7 gap-0.5">
                    {Array.from({ length: offset }).map((_, i) => (
                      <div key={`empty-${i}`} className="h-7" />
                    ))}
                    {Array.from({ length: totalDays }, (_, di) => di + 1).map((day) => {
                      const dateStr = `${year}-${pad2(month)}-${pad2(day)}`;
                      const daySessions = byDate.get(dateStr) ?? [];
                      const hasTraining = daySessions.some((s) => s.type === 'training');
                      const hasMission = daySessions.some((s) => s.type === 'mission');
                      const hasNight = daySessions.some((s) => s.type === 'night');
                      const hasMixed = daySessions.some((s) => s.type === 'mixed') || (hasTraining && hasMission);
                      const isToday = dateStr === today;

                      let cellClass =
                        'h-7 w-full rounded text-[11px] flex items-center justify-center transition-transform hover:scale-105 cursor-pointer relative ';
                      let style: React.CSSProperties | undefined;

                      if (hasMixed && hasNight) {
                        cellClass += 'text-white font-bold shadow-xs';
                        style = {
                          background: 'linear-gradient(135deg, #16a34a 34%, #dc2626 34% 67%, #09090b 67%)',
                        };
                      } else if (hasMixed) {
                        cellClass += 'text-white font-bold shadow-xs';
                        style = {
                          background: 'linear-gradient(135deg, #16a34a 50%, #dc2626 50%)',
                        };
                      } else if (hasTraining && hasNight) {
                        cellClass += 'text-white font-bold shadow-xs';
                        style = {
                          background: 'linear-gradient(135deg, #16a34a 50%, #09090b 50%)',
                        };
                      } else if (hasMission && hasNight) {
                        cellClass += 'text-white font-bold shadow-xs';
                        style = {
                          background: 'linear-gradient(135deg, #dc2626 50%, #09090b 50%)',
                        };
                      } else if (hasNight) {
                        cellClass += 'bg-neutral-950 text-white font-semibold hover:bg-neutral-800 shadow-xs';
                      } else if (hasTraining) {
                        cellClass += 'bg-emerald-600 text-white font-semibold hover:bg-emerald-700 shadow-xs';
                      } else if (hasMission) {
                        cellClass += 'bg-red-600 text-white font-semibold hover:bg-red-700 shadow-xs';
                      } else {
                        cellClass += 'hover:bg-accent text-foreground/85';
                      }

                      if (isToday) {
                        cellClass += ' ring-2 ring-primary ring-offset-1';
                      }

                      const tooltip =
                        daySessions.length > 0
                          ? daySessions
                              .map(
                                (s) =>
                                  `[${SESSION_TYPE_LABEL[s.type]}] ${s.title}${s.unitId ? ` (${unitNameOf(s.unitId)})` : ''}`,
                              )
                              .join('\n')
                          : `Nhấp để thêm ban bay ngày ${formatVN(dateStr)}`;

                      return (
                        <button
                          key={dateStr}
                          type="button"
                          onClick={() => openForDate(dateStr)}
                          title={tooltip}
                          className={cellClass}
                          style={style}
                        >
                          {day}
                          {daySessions.length > 1 && (
                            <span className="absolute -top-0.5 -right-0.5 h-3 min-w-3 px-0.5 rounded-full bg-amber-400 text-slate-950 text-[8px] leading-3 font-bold border border-white">
                              {daySessions.length}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-md border max-h-96 overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/40">
                  <TableHead>Ngày</TableHead>
                  <TableHead>Loại ban bay</TableHead>
                  <TableHead>Nội dung / Tên ban bay</TableHead>
                  <TableHead>Đơn vị</TableHead>
                  <TableHead>Ghi chú</TableHead>
                  <TableHead className="w-24 text-right">Điều chỉnh</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {yearSessions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground py-6">
                      Chưa có ban bay nào trong năm {year}. Bấm &quot;Nhập ban bay&quot; hoặc nhấp vào ngày trên lịch để thêm.
                    </TableCell>
                  </TableRow>
                ) : (
                  yearSessions.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium whitespace-nowrap">{formatVN(s.date)}</TableCell>
                      <TableCell>
                        <SessionTypeBadge type={s.type} />
                      </TableCell>
                      <TableCell className="font-medium">{s.title}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{unitNameOf(s.unitId)}</TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">
                        {s.note || '—'}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          title="Sửa ban bay"
                          onClick={() => openEditSession(s)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          title="Xóa ban bay"
                          onClick={() => deleteSession(s.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>

      {/* Dialog nhập / sửa / xóa ban bay */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingId ? 'Điều chỉnh ban bay' : `Lịch ban bay ngày ${formatVN(formDate)}`}
            </DialogTitle>
          </DialogHeader>

          {/* Danh sách ban bay hiện có trong ngày */}
          {sessionsOnFormDate.length > 0 && (
            <div className="space-y-1.5 border-b pb-3">
              <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Ban bay đã ghi trong ngày {formatVN(formDate)} ({sessionsOnFormDate.length})
              </div>
              {sessionsOnFormDate.map((s) => {
                const cardCls =
                  editingId === s.id
                    ? 'border-primary bg-primary/5'
                    : s.type === 'training'
                      ? 'border-emerald-200 bg-emerald-50/60'
                      : s.type === 'mission'
                        ? 'border-red-200 bg-red-50/60'
                        : s.type === 'night'
                          ? 'border-neutral-300 bg-neutral-100'
                          : 'border-emerald-300 bg-gradient-to-r from-emerald-50/70 to-red-50/70';
                return (
                  <div
                    key={s.id}
                    className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-xs ${cardCls}`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 font-semibold">
                        <SessionSwatch type={s.type} className="h-2.5 w-2.5" />
                        <span className="truncate">{s.title}</span>
                      </div>
                      <div className="text-muted-foreground mt-0.5">
                        {SESSION_TYPE_LABEL[s.type]} · {unitNameOf(s.unitId)}
                        {s.note ? ` · ${s.note}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        title="Sửa ban bay này"
                        onClick={() => openEditSession(s)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        title="Xóa ban bay này"
                        onClick={() => deleteSession(s.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-destructive" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Form thêm mới hoặc điều chỉnh */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold">
                {editingId ? 'Chỉnh sửa thông tin ban bay' : 'Thêm ban bay mới'}
              </div>
              {editingId && (
                <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={resetFormToNew}>
                  + Chuyển sang thêm mới
                </Button>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Ngày ban bay *</Label>
                <Input
                  type="date"
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Đơn vị phụ trách</Label>
                <Select
                  value={formUnitId || '__all__'}
                  onValueChange={(v) => setFormUnitId(v === '__all__' ? '' : v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__all__">Toàn đơn vị</SelectItem>
                    {data.units.filter((u) => u.active).map((u) => (
                      <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Loại ban bay *</Label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFormType('training')}
                  className={`flex items-center justify-center gap-2 rounded-md border px-2.5 py-2 text-xs sm:text-sm font-medium transition-all ${
                    formType === 'training'
                      ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                      : 'border-emerald-200 bg-emerald-50/50 text-emerald-800 hover:bg-emerald-50'
                  }`}
                >
                  <span
                    className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                      formType === 'training' ? 'bg-white' : 'bg-emerald-600'
                    }`}
                  />
                  Ban bay huấn luyện
                </button>
                <button
                  type="button"
                  onClick={() => setFormType('mission')}
                  className={`flex items-center justify-center gap-2 rounded-md border px-2.5 py-2 text-xs sm:text-sm font-medium transition-all ${
                    formType === 'mission'
                      ? 'border-red-600 bg-red-600 text-white shadow-xs'
                      : 'border-red-200 bg-red-50/50 text-red-800 hover:bg-red-50'
                  }`}
                >
                  <span
                    className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                      formType === 'mission' ? 'bg-white' : 'bg-red-600'
                    }`}
                  />
                  Ban bay nhiệm vụ
                </button>
                <button
                  type="button"
                  onClick={() => setFormType('night')}
                  className={`flex items-center justify-center gap-2 rounded-md border px-2.5 py-2 text-xs sm:text-sm font-medium transition-all ${
                    formType === 'night'
                      ? 'border-neutral-950 bg-neutral-950 text-white shadow-xs'
                      : 'border-neutral-300 bg-neutral-100 text-neutral-900 hover:bg-neutral-200/70'
                  }`}
                >
                  <span
                    className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                      formType === 'night' ? 'bg-white' : 'bg-neutral-950'
                    }`}
                  />
                  Ban bay đêm
                </button>
                <button
                  type="button"
                  onClick={() => setFormType('mixed')}
                  className={`flex items-center justify-center gap-2 rounded-md border px-2.5 py-2 text-xs sm:text-sm font-medium transition-all ${
                    formType === 'mixed'
                      ? 'border-slate-900 text-white shadow-xs'
                      : 'border-emerald-300 bg-gradient-to-r from-emerald-50 to-red-50 text-slate-900 hover:opacity-90'
                  }`}
                  style={
                    formType === 'mixed'
                      ? { background: 'linear-gradient(135deg, #16a34a 50%, #dc2626 50%)' }
                      : undefined
                  }
                >
                  <SessionSwatch type="mixed" className="h-2.5 w-2.5 border border-white/60" />
                  Huấn luyện + Nhiệm vụ
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Tên / Nội dung ban bay</Label>
              <Input
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder={
                  formType === 'training'
                    ? 'VD: Ban bay huấn luyện ngày GĐ'
                    : formType === 'mission'
                      ? 'VD: Bay nhiệm vụ trực chiến / tuần tra'
                      : formType === 'night'
                        ? 'VD: Ban bay đêm giản đơn / xuyên mây'
                        : 'VD: Ban bay huấn luyện kết hợp nhiệm vụ'
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label>Ghi chú</Label>
              <Input
                value={formNote}
                onChange={(e) => setFormNote(e.target.value)}
                placeholder="Tùy chọn (máy bay, thời tiết, số chuyến...)"
              />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
              Đóng
            </Button>
            <Button type="button" onClick={saveSession} disabled={!formDate}>
              {editingId ? 'Lưu điều chỉnh' : 'Thêm ban bay'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
