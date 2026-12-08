import { useMemo, useState } from 'react';
import {
  Plus, Pencil, Trash2, Search, Users, Clock, ChevronDown, ChevronUp,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { newId, updateData, useAppData } from '@/lib/store';
import {
  computeFlightHoursStats,
  DEFAULT_ANNUAL_TARGET_HOURS,
  formatVN,
  RESULT_LABEL,
  roundHours,
  WEATHER_CONDITION_KEYS,
  WEATHER_CONDITION_LABEL,
} from '@/lib/qualification';
import { toast } from 'sonner';
import type { FlightLog, LogResult, WeatherCondition } from '@/lib/types';

const emptyLog = (): FlightLog => ({
  id: '', personnelId: '', exerciseId: '', date: new Date().toISOString().slice(0, 10),
  result: 'pass', aircraftTypeId: '', note: '', flightHours: 1.5, weatherCondition: 'day_simple',
});

const todayInput = () => new Date().toISOString().slice(0, 10);

function formatMonthLabel(ym: string): string {
  const [y, m] = ym.split('-');
  return `Tháng ${m}/${y}`;
}

export function LogsPage() {
  const data = useAppData();
  const currentYear = new Date().getFullYear();
  const currentYearMonth = new Date().toISOString().slice(0, 7);

  const [batchOpen, setBatchOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState<FlightLog | null>(null);
  const [q, setQ] = useState('');
  const [resultFilter, setResultFilter] = useState<'all' | LogResult>('all');
  const [exFilter, setExFilter] = useState('all');
  const [unitFilter, setUnitFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [summaryOpen, setSummaryOpen] = useState(true);
  const [summaryMonth, setSummaryMonth] = useState<string>(currentYearMonth);

  const availableMonths = useMemo(() => {
    const set = new Set<string>([currentYearMonth]);
    for (const l of data.logs) {
      if (/^\d{4}-\d{2}/.test(l.date)) {
        set.add(l.date.slice(0, 7));
      }
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [data.logs, currentYearMonth]);

  // Tổng giờ bay theo (personnelId, YYYY-MM) và (personnelId, YYYY)
  const { monthPilotHours, yearPilotHours } = useMemo(() => {
    const mMap = new Map<string, number>();
    const yMap = new Map<string, number>();
    for (const l of data.logs) {
      const hrs = Number(l.flightHours ?? 0);
      if (!Number.isFinite(hrs) || hrs <= 0) continue;
      if (l.date.length >= 7) {
        const ymKey = `${l.personnelId}|${l.date.slice(0, 7)}`;
        mMap.set(ymKey, roundHours((mMap.get(ymKey) ?? 0) + hrs));
      }
      if (l.date.length >= 4) {
        const yKey = `${l.personnelId}|${l.date.slice(0, 4)}`;
        yMap.set(yKey, roundHours((yMap.get(yKey) ?? 0) + hrs));
      }
    }
    return { monthPilotHours: mMap, yearPilotHours: yMap };
  }, [data.logs]);

  const sorted = useMemo(
    () => [...data.logs].sort((a, b) => b.date.localeCompare(a.date)),
    [data.logs],
  );

  const filtered = sorted.filter((l) => {
    if (resultFilter !== 'all' && l.result !== resultFilter) return false;
    if (exFilter !== 'all' && l.exerciseId !== exFilter) return false;
    if (monthFilter !== 'all' && !l.date.startsWith(monthFilter)) return false;
    const p = data.personnel.find((x) => x.id === l.personnelId);
    if (unitFilter !== 'all' && p?.unitId !== unitFilter) return false;
    if (q) {
      const e = data.exercises.find((x) => x.id === l.exerciseId);
      const hay = `${p?.fullName ?? ''} ${p?.code ?? ''} ${e?.code ?? ''} ${e?.name ?? ''} ${l.note}`.toLowerCase();
      if (!hay.includes(q.toLowerCase())) return false;
    }
    return true;
  });

  const activeSummaryMonth = monthFilter !== 'all' ? monthFilter : summaryMonth;
  const summaryYear = Number(activeSummaryMonth.slice(0, 4)) || currentYear;
  const summaryMonthNum = Number(activeSummaryMonth.slice(5, 7)) || (new Date().getMonth() + 1);

  const pilotProgressRows = useMemo(() => {
    return data.personnel
      .filter((p) => unitFilter === 'all' || p.unitId === unitFilter)
      .filter((p) => {
        if (!q) return true;
        const hay = `${p.fullName} ${p.code} ${p.rank}`.toLowerCase();
        return hay.includes(q.toLowerCase());
      })
      .map((p) => {
        const stats = computeFlightHoursStats(p, data.logs, summaryYear, summaryMonthNum);
        const unitName = data.units.find((u) => u.id === p.unitId)?.name ?? '—';
        const levelName = data.levels.find((l) => l.id === p.levelId)?.name ?? '—';
        return { person: p, stats, unitName, levelName };
      });
  }, [data.personnel, data.logs, data.units, data.levels, unitFilter, q, summaryYear, summaryMonthNum]);

  const summaryTotals = useMemo(() => {
    let monthFlights = 0;
    let monthHours = 0;
    let yearHours = 0;
    let targetHours = 0;
    let totalHours = 0;
    for (const r of pilotProgressRows) {
      monthFlights += r.stats.monthFlights;
      monthHours += r.stats.monthHours;
      yearHours += r.stats.yearHours;
      targetHours += r.stats.targetHours;
      totalHours += r.stats.totalHours;
    }
    return {
      monthFlights,
      monthHours: roundHours(monthHours),
      yearHours: roundHours(yearHours),
      targetHours: roundHours(targetHours),
      totalHours: roundHours(totalHours),
      progressPct: targetHours > 0 ? Math.round((yearHours / targetHours) * 1000) / 10 : 0,
    };
  }, [pilotProgressRows]);

  const remove = (id: string) => {
    if (!confirm('Xóa bản ghi nhật ký này? Ngày hết hạn trên toàn hệ thống sẽ được tính lại ngay.')) return;
    updateData((d) => ({ ...d, logs: d.logs.filter((l) => l.id !== id) }));
    toast.success('Đã xóa bản ghi. Giãn cách đã được tính lại.');
  };

  const personOf = (id: string) => data.personnel.find((x) => x.id === id);
  const personName = (id: string) => {
    const p = personOf(id);
    return p ? `${p.fullName} (${p.code})` : '—';
  };
  const exName = (id: string) => {
    const e = data.exercises.find((x) => x.id === id);
    return e ? `${e.code} - ${e.name}` : '—';
  };
  const acName = (id: string) => data.aircraftTypes.find((a) => a.id === id)?.name ?? '—';

  const resultBadge = (r: LogResult) => {
    const cls = r === 'pass'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : r === 'fail'
        ? 'bg-red-50 text-red-700 border-red-200'
        : 'bg-amber-50 text-amber-700 border-amber-200';
    return <span className={`inline-block rounded border px-2 py-0.5 text-xs ${cls}`}>{RESULT_LABEL[r]}</span>;
  };

  const saveEdit = () => {
    if (!editing || !editing.personnelId || !editing.exerciseId || !editing.date) return;
    updateData((d) => {
      const exists = d.logs.some((l) => l.id === editing.id);
      const logs = exists
        ? d.logs.map((l) => (l.id === editing.id ? editing : l))
        : [...d.logs, { ...editing, id: newId() }];
      return { ...d, logs };
    });
    setEditOpen(false);
    toast.success('Đã cập nhật bản ghi. Giãn cách đã được tính lại.');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Nhật ký bay</h1>
          <p className="text-sm text-muted-foreground">
            {data.logs.length} bản ghi · Chỉ bản ghi &quot;Đạt&quot; được tính giãn cách · Theo dõi giờ bay tháng/năm của từng phi công
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setBatchOpen(true)}>
            <Users className="h-4 w-4 mr-1" /> Nhập nhanh theo ban bay
          </Button>
          <Button variant="outline" onClick={() => { setEditing(emptyLog()); setEditOpen(true); }}>
            <Plus className="h-4 w-4 mr-1" /> Ghi đơn lẻ
          </Button>
        </div>
      </div>

      {/* Bộ lọc lịch sử */}
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Tìm nhân sự, khoa mục, ghi chú..." value={q} onChange={(e) => setQ(e.target.value)} className="pl-8" />
        </div>
        <Select value={unitFilter} onValueChange={setUnitFilter}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tất cả đơn vị</SelectItem>
            {data.units.filter((u) => u.active).map((u) => (
              <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={monthFilter} onValueChange={setMonthFilter}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Mọi tháng</SelectItem>
            {availableMonths.map((ym) => (
              <SelectItem key={ym} value={ym}>{formatMonthLabel(ym)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={exFilter} onValueChange={setExFilter}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tất cả khoa mục</SelectItem>
            {data.exercises.map((e) => <SelectItem key={e.id} value={e.id}>{e.code} - {e.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={resultFilter} onValueChange={(v) => setResultFilter(v as 'all' | LogResult)}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Mọi kết quả</SelectItem>
            <SelectItem value="pass">Đạt</SelectItem>
            <SelectItem value="fail">Không đạt</SelectItem>
            <SelectItem value="recheck">Kiểm tra lại</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Bảng theo dõi tổng giờ bay tháng / năm theo từng phi công */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary shrink-0" />
              <CardTitle className="text-base">
                Tổng hợp giờ bay tháng &amp; năm từng phi công ({formatMonthLabel(activeSummaryMonth)})
              </CardTitle>
            </div>
            <div className="flex items-center gap-2">
              {monthFilter === 'all' && (
                <Select value={summaryMonth} onValueChange={setSummaryMonth}>
                  <SelectTrigger className="h-8 w-36 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {availableMonths.map((ym) => (
                      <SelectItem key={ym} value={ym}>{formatMonthLabel(ym)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 text-xs gap-1"
                onClick={() => setSummaryOpen((v) => !v)}
              >
                {summaryOpen ? (
                  <>
                    Thu gọn <ChevronUp className="h-3.5 w-3.5" />
                  </>
                ) : (
                  <>
                    Xem bảng giờ bay ({pilotProgressRows.length}) <ChevronDown className="h-3.5 w-3.5" />
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardHeader>
        {summaryOpen && (
          <CardContent>
            <div className="rounded-md border overflow-x-auto max-h-72 overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>Phi công / TVTB</TableHead>
                    <TableHead>Đơn vị · Trình độ</TableHead>
                    <TableHead className="text-right">Lượt bay T{String(summaryMonthNum).padStart(2, '0')}</TableHead>
                    <TableHead className="text-right">Tổng giờ tháng</TableHead>
                    <TableHead className="text-right">Tổng giờ năm {summaryYear}</TableHead>
                    <TableHead className="text-right">Chỉ tiêu năm</TableHead>
                    <TableHead className="min-w-[140px]">Tiến độ bay năm</TableHead>
                    <TableHead className="text-right">Tổng tích lũy</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pilotProgressRows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center text-muted-foreground">
                        Không có nhân sự phù hợp
                      </TableCell>
                    </TableRow>
                  ) : (
                    pilotProgressRows.map(({ person, stats, unitName, levelName }) => {
                      const pctBar = Math.min(100, Math.max(0, stats.progressPct));
                      return (
                        <TableRow key={person.id}>
                          <TableCell>
                            <div className="font-medium text-sm">{person.fullName}</div>
                            <div className="text-xs text-muted-foreground">{person.code}</div>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                            {unitName} · {levelName}
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-sm">
                            {stats.monthFlights}
                          </TableCell>
                          <TableCell className="text-right tabular-nums font-semibold text-primary">
                            {stats.monthHours}h
                          </TableCell>
                          <TableCell className="text-right tabular-nums font-semibold">
                            {stats.yearHours}h
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-muted-foreground">
                            {stats.targetHours}h
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <div className="h-2 flex-1 rounded-full bg-muted overflow-hidden min-w-[65px]">
                                <div
                                  className="h-full rounded-full transition-all"
                                  style={{
                                    width: `${pctBar}%`,
                                    backgroundColor:
                                      stats.progressPct >= 100
                                        ? '#16a34a'
                                        : stats.progressPct >= 50
                                          ? 'hsl(211 80% 35%)'
                                          : '#d97706',
                                  }}
                                />
                              </div>
                              <span className="text-xs font-semibold tabular-nums w-11 text-right">
                                {stats.progressPct}%
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="text-right tabular-nums text-muted-foreground">
                            {stats.totalHours}h
                          </TableCell>
                        </TableRow>
                      );
                    })
                  )}
                </TableBody>
                {pilotProgressRows.length > 0 && (
                  <tfoot>
                    <tr className="border-t bg-muted/40 font-semibold text-xs">
                      <td className="px-3 py-2" colSpan={2}>
                        Tổng cộng ({pilotProgressRows.length} người)
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{summaryTotals.monthFlights}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-primary">{summaryTotals.monthHours}h</td>
                      <td className="px-3 py-2 text-right tabular-nums">{summaryTotals.yearHours}h</td>
                      <td className="px-3 py-2 text-right tabular-nums">{summaryTotals.targetHours}h</td>
                      <td className="px-3 py-2 text-right tabular-nums">{summaryTotals.progressPct}%</td>
                      <td className="px-3 py-2 text-right tabular-nums">{summaryTotals.totalHours}h</td>
                    </tr>
                  </tfoot>
                )}
              </Table>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Bảng chi tiết từng nhật ký bay */}
      <div className="rounded-md border bg-card overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Ngày</TableHead>
              <TableHead>Nhân sự</TableHead>
              <TableHead>Khoa mục</TableHead>
              <TableHead>Máy bay</TableHead>
              <TableHead>Giờ chuyến</TableHead>
              <TableHead>Tổng giờ tháng</TableHead>
              <TableHead>Tổng giờ năm</TableHead>
              <TableHead>Khí tượng</TableHead>
              <TableHead>Kết quả</TableHead>
              <TableHead>Ghi chú</TableHead>
              <TableHead className="w-24 text-right">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 && (
              <TableRow><TableCell colSpan={11} className="text-center text-muted-foreground">Không có bản ghi phù hợp</TableCell></TableRow>
            )}
            {filtered.map((l) => {
              const p = personOf(l.personnelId);
              const ym = l.date.slice(0, 7);
              const yr = l.date.slice(0, 4);
              const mHours = monthPilotHours.get(`${l.personnelId}|${ym}`) ?? 0;
              const yHours = yearPilotHours.get(`${l.personnelId}|${yr}`) ?? 0;
              const target =
                p?.annualTargetHours && p.annualTargetHours > 0
                  ? p.annualTargetHours
                  : DEFAULT_ANNUAL_TARGET_HOURS;
              const pct = target > 0 ? Math.round((yHours / target) * 1000) / 10 : 0;

              return (
                <TableRow key={l.id}>
                  <TableCell className="whitespace-nowrap">{formatVN(l.date)}</TableCell>
                  <TableCell className="font-medium">{personName(l.personnelId)}</TableCell>
                  <TableCell>{exName(l.exerciseId)}</TableCell>
                  <TableCell>{acName(l.aircraftTypeId)}</TableCell>
                  <TableCell className="whitespace-nowrap tabular-nums">
                    {(l.flightHours ?? 0) > 0 ? `${l.flightHours}h` : '—'}
                  </TableCell>
                  <TableCell className="whitespace-nowrap tabular-nums">
                    <div className="font-semibold text-primary text-xs">{mHours}h</div>
                    <div className="text-[10px] text-muted-foreground">T{ym.slice(5, 7)}/{yr}</div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap tabular-nums">
                    <div className="font-semibold text-xs">{yHours}h</div>
                    <div className="text-[10px] text-muted-foreground">
                      {yHours}/{target}h ({pct}%)
                    </div>
                  </TableCell>
                  <TableCell className="text-xs whitespace-nowrap">
                    {l.weatherCondition ? WEATHER_CONDITION_LABEL[l.weatherCondition] : '—'}
                  </TableCell>
                  <TableCell>{resultBadge(l.result)}</TableCell>
                  <TableCell className="max-w-[200px] truncate text-muted-foreground">{l.note || '—'}</TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <Button variant="ghost" size="icon" onClick={() => { setEditing({ ...l }); setEditOpen(true); }}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => remove(l.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {/* Nhập nhanh theo ban bay */}
      <BatchEntryDialog open={batchOpen} onOpenChange={setBatchOpen} />

      {/* Sửa / Ghi đơn lẻ */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing?.id ? 'Sửa bản ghi nhật ký' : 'Ghi nhật ký bay'}</DialogTitle></DialogHeader>
          {editing && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Nhân sự *</Label>
                <Select value={editing.personnelId} onValueChange={(v) => setEditing({ ...editing, personnelId: v })}>
                  <SelectTrigger><SelectValue placeholder="Chọn nhân sự" /></SelectTrigger>
                  <SelectContent>
                    {data.personnel.map((p) => <SelectItem key={p.id} value={p.id}>{p.fullName} ({p.code})</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Khoa mục *</Label>
                <Select value={editing.exerciseId} onValueChange={(v) => setEditing({ ...editing, exerciseId: v })}>
                  <SelectTrigger><SelectValue placeholder="Chọn khoa mục" /></SelectTrigger>
                  <SelectContent>
                    {data.exercises.map((e) => <SelectItem key={e.id} value={e.id}>{e.code} - {e.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Ngày thực hiện *</Label>
                <Input type="date" value={editing.date} onChange={(e) => setEditing({ ...editing, date: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Kết quả</Label>
                <Select value={editing.result} onValueChange={(v) => setEditing({ ...editing, result: v as LogResult })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pass">Đạt</SelectItem>
                    <SelectItem value="fail">Không đạt</SelectItem>
                    <SelectItem value="recheck">Kiểm tra lại</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Loại máy bay</Label>
                <Select value={editing.aircraftTypeId} onValueChange={(v) => setEditing({ ...editing, aircraftTypeId: v })}>
                  <SelectTrigger><SelectValue placeholder="Chọn" /></SelectTrigger>
                  <SelectContent>
                    {data.aircraftTypes.map((a) => <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Số giờ bay</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  step="0.1"
                  value={editing.flightHours ?? ''}
                  onChange={(e) => setEditing({ ...editing, flightHours: Math.max(0, Number(e.target.value) || 0) })}
                  placeholder="VD: 1.5"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Điều kiện khí tượng</Label>
                <Select
                  value={editing.weatherCondition ?? 'day_simple'}
                  onValueChange={(v) => setEditing({ ...editing, weatherCondition: v as WeatherCondition })}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {WEATHER_CONDITION_KEYS.map((k) => (
                      <SelectItem key={k} value={k}>{WEATHER_CONDITION_LABEL[k]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Ghi chú</Label>
                <Input value={editing.note} onChange={(e) => setEditing({ ...editing, note: e.target.value })} />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>Hủy</Button>
            <Button
              onClick={saveEdit}
              disabled={!editing?.personnelId || !editing?.exerciseId}
            >
              Lưu
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Nhập nhanh cả ban bay: 1 ngày + 1 khoa mục + máy bay, tích nhiều nhân sự, lưu 1 lần. */
function BatchEntryDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const data = useAppData();
  const [date, setDate] = useState(todayInput());
  const [exerciseId, setExerciseId] = useState('');
  const [aircraftTypeId, setAircraftTypeId] = useState('');
  const [result, setResult] = useState<LogResult>('pass');
  const [flightHours, setFlightHours] = useState<string>('1.5');
  const [weatherCondition, setWeatherCondition] = useState<WeatherCondition>('day_simple');
  const [note, setNote] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [q, setQ] = useState('');

  const activeExercises = data.exercises.filter((e) => e.active);
  const candidates = data.personnel.filter((p) => {
    if (q) {
      const hay = `${p.code} ${p.fullName}`.toLowerCase();
      if (!hay.includes(q.toLowerCase())) return false;
    }
    return true;
  });

  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };
  const selectAll = () => setSelected(new Set(candidates.map((p) => p.id)));
  const clearAll = () => setSelected(new Set());

  const save = () => {
    if (!date || !exerciseId || selected.size === 0) return;
    const ex = data.exercises.find((e) => e.id === exerciseId);
    const hrs = Math.max(0, Math.min(100, Number(flightHours) || 0));
    const logs: FlightLog[] = Array.from(selected).map((pid) => {
      const p = data.personnel.find((x) => x.id === pid);
      return {
        id: newId(), personnelId: pid, exerciseId, date, result,
        aircraftTypeId: aircraftTypeId || p?.aircraftTypeId || '', note,
        flightHours: hrs,
        weatherCondition,
      };
    });
    updateData((d) => ({ ...d, logs: [...d.logs, ...logs] }));
    const days = ex ? ex.defaultDays : 0;
    toast.success(
      result === 'pass'
        ? `Đã ghi ${logs.length} bản ghi "Đạt" cho ${logs.length} nhân sự — hết hạn mới: ${formatVN(date)} + ${days} ngày giãn cách (tính theo trình độ từng người)`
        : `Đã ghi ${logs.length} bản ghi "${RESULT_LABEL[result]}" (không tính giãn cách)`,
    );
    setSelected(new Set());
    setNote('');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Nhập nhanh theo ban bay / tổ bay</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Ngày bay *</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Khoa mục bay *</Label>
            <Select value={exerciseId} onValueChange={setExerciseId}>
              <SelectTrigger><SelectValue placeholder="Chọn khoa mục" /></SelectTrigger>
              <SelectContent>
                {activeExercises.map((e) => <SelectItem key={e.id} value={e.id}>{e.code} - {e.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Loại máy bay (bỏ trống = theo hồ sơ từng người)</Label>
            <Select value={aircraftTypeId || '__default__'} onValueChange={(v) => setAircraftTypeId(v === '__default__' ? '' : v)}>
              <SelectTrigger><SelectValue placeholder="Theo hồ sơ" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__default__">Theo hồ sơ từng người</SelectItem>
                {data.aircraftTypes.map((a) => <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Kết quả (áp dụng cho cả ban)</Label>
            <Select value={result} onValueChange={(v) => setResult(v as LogResult)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="pass">Đạt</SelectItem>
                <SelectItem value="fail">Không đạt</SelectItem>
                <SelectItem value="recheck">Kiểm tra lại</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Số giờ bay (mỗi người)</Label>
            <Input
              type="number"
              min={0}
              max={100}
              step="0.1"
              value={flightHours}
              onChange={(e) => setFlightHours(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Điều kiện khí tượng</Label>
            <Select value={weatherCondition} onValueChange={(v) => setWeatherCondition(v as WeatherCondition)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {WEATHER_CONDITION_KEYS.map((k) => (
                  <SelectItem key={k} value={k}>{WEATHER_CONDITION_LABEL[k]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Ghi chú chung</Label>
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="VD: Chuyến số 2, cú giờ A..." />
          </div>
        </div>

        <div className="border rounded-md">
          <div className="flex items-center gap-2 p-2 border-b">
            <div className="relative flex-1">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Lọc nhân sự..." value={q} onChange={(e) => setQ(e.target.value)} className="pl-8 h-8" />
            </div>
            <Button size="sm" variant="outline" onClick={selectAll}>Chọn tất cả</Button>
            <Button size="sm" variant="outline" onClick={clearAll}>Bỏ chọn</Button>
          </div>
          <div className="max-h-64 overflow-y-auto p-2 space-y-1">
            {candidates.map((p) => {
              const unit = data.units.find((u) => u.id === p.unitId)?.name ?? '';
              const lv = data.levels.find((l) => l.id === p.levelId)?.name ?? '';
              return (
                <label
                  key={p.id}
                  className="flex items-center gap-2.5 rounded px-2 py-1.5 hover:bg-accent cursor-pointer text-sm"
                >
                  <Checkbox checked={selected.has(p.id)} onCheckedChange={() => toggle(p.id)} />
                  <span className="font-medium">{p.fullName}</span>
                  <span className="text-muted-foreground text-xs">{p.code} · {unit} · {lv}</span>
                </label>
              );
            })}
            {candidates.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-4">Không có nhân sự phù hợp</p>
            )}
          </div>
        </div>

        <DialogFooter className="items-center">
          <span className="text-sm text-muted-foreground mr-auto">
            Đã chọn <b>{selected.size}</b> nhân sự — mỗi người tạo 1 bản ghi nhật ký
          </span>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Hủy</Button>
          <Button onClick={save} disabled={!date || !exerciseId || selected.size === 0}>
            Lưu cho {selected.size || 0} nhân sự
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
