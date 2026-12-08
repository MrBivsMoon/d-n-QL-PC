import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  CheckCircle2,
  Users,
  CalendarPlus,
  PieChart as PieIcon,
  BarChart3,
  Columns3,
  Settings2,
  Layers,
  UserX,
  UserCheck,
  Pencil,
  Copy,
  Check,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip as RechartsTooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { updateData, useAppData } from '@/lib/store';
import {
  ABSENCE_ONLY_KEYS,
  ABSENCE_REASON_KEYS,
  ABSENCE_REASON_LABEL,
  computeFlightHoursStats,
  computePersonnelStatuses,
  formatVN,
  inferAbsenceReason,
  roundHours,
  todayStr,
  WEATHER_CONDITION_KEYS,
  WEATHER_CONDITION_LABEL,
  WORK_STATUS_LABEL,
  type StatusKey,
} from '@/lib/qualification';
import { statusColor } from '@/components/StatusBadge';
import { QuickFlightDialog } from '@/components/QuickFlightDialog';
import { AnnualFlightCalendar } from '@/components/AnnualFlightCalendar';
import {
  DashboardColumnsDialog,
  resolveDashboardColumns,
} from '@/components/DashboardColumnsDialog';
import type { AbsenceReason, DashboardColumnDef, Personnel, WorkStatus } from '@/lib/types';

interface AlertRow {
  person: Personnel;
  exerciseId: string;
  exerciseName: string;
  expiry: string | null;
  lastDate: string | null;
  days: number | null;
  status: StatusKey;
}

type RoleFilter = 'all' | 'pilot' | 'crew' | 'commander';
type StatusFilter = 'all' | 'expired' | 'warning';

function StatusTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; payload?: { pct?: number; color?: string } }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0];
  return (
    <div className="rounded-lg border bg-card px-3 py-2 text-xs shadow-md">
      <div className="font-semibold flex items-center gap-1.5">
        <span
          className="h-2.5 w-2.5 rounded-full inline-block"
          style={{ backgroundColor: item.payload?.color }}
        />
        <span>{item.name}</span>
      </div>
      <div className="text-muted-foreground mt-0.5">
        <b>{item.value ?? 0}</b> lượt khoa mục ({item.payload?.pct ?? 0}%)
      </div>
    </div>
  );
}

function WeatherTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value?: number }>;
  label?: string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-lg border bg-card px-3 py-2 text-xs shadow-md">
      <div className="font-semibold">{label}</div>
      <div className="text-muted-foreground mt-0.5">
        Tổng: <b>{payload[0]?.value ?? 0}</b> giờ bay
      </div>
    </div>
  );
}

function InlineTargetInput({
  personId,
  value,
}: {
  personId: string;
  value: number;
}) {
  const [draft, setDraft] = useState(String(value));
  const [prevProp, setPrevProp] = useState(value);

  if (prevProp !== value) {
    setPrevProp(value);
    setDraft(String(value));
  }

  const commit = () => {
    const parsed = Math.max(1, Math.min(5000, Number(draft) || value));
    setDraft(String(parsed));
    if (parsed !== value) {
      updateData((d) => ({
        ...d,
        personnel: d.personnel.map((p) =>
          p.id === personId ? { ...p, annualTargetHours: parsed } : p,
        ),
      }));
    }
  };

  return (
    <Input
      type="number"
      min={1}
      max={5000}
      step={5}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
      }}
      className="h-8 w-20 text-right text-xs"
      aria-label="Chỉ tiêu giờ bay năm"
    />
  );
}

function InlineCustomCellInput({
  personId,
  colId,
  value,
  isNumber,
  unitSuffix,
}: {
  personId: string;
  colId: string;
  value: string;
  isNumber: boolean;
  unitSuffix?: string;
}) {
  const [draft, setDraft] = useState(value);
  const [prevProp, setPrevProp] = useState(value);

  if (prevProp !== value) {
    setPrevProp(value);
    setDraft(value);
  }

  const commit = () => {
    const nextVal = draft.trim().slice(0, 500);
    if (nextVal !== value) {
      updateData((d) => ({
        ...d,
        personnel: d.personnel.map((p) =>
          p.id === personId
            ? { ...p, custom: { ...(p.custom ?? {}), [colId]: nextVal } }
            : p,
        ),
      }));
    }
  };

  return (
    <div className="inline-flex items-center gap-1 justify-end">
      <Input
        type={isNumber ? 'number' : 'text'}
        step={isNumber ? 'any' : undefined}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        }}
        placeholder={isNumber ? '0' : 'Nhập...'}
        className={`h-7 text-xs ${isNumber ? 'w-20 text-right' : 'w-28 text-left'}`}
      />
      {unitSuffix && <span className="text-[11px] text-muted-foreground">{unitSuffix}</span>}
    </div>
  );
}

export function DashboardPage() {
  const data = useAppData();
  const today = todayStr();
  const currentYear = new Date().getFullYear();

  const [unitFilter, setUnitFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [showColPicker, setShowColPicker] = useState(false);
  const [colsDialogOpen, setColsDialogOpen] = useState(false);

  const [dialogPerson, setDialogPerson] = useState<Personnel | null>(null);
  const [dialogExercise, setDialogExercise] = useState<string | undefined>(undefined);
  const [dialogOpen, setDialogOpen] = useState(false);

  const [roleDrilldown, setRoleDrilldown] = useState<{
    title: string;
    people: Personnel[];
  } | null>(null);
  const [copiedDrilldown, setCopiedDrilldown] = useState(false);

  const [absenceFilter, setAbsenceFilter] = useState<'all' | Exclude<AbsenceReason, 'present'>>('all');
  const [absenceModalOpen, setAbsenceModalOpen] = useState(false);
  const [editAbsencePersonId, setEditAbsencePersonId] = useState<string>('');
  const [draftAbsenceReason, setDraftAbsenceReason] = useState<AbsenceReason>('study');
  const [draftWorkStatus, setDraftWorkStatus] = useState<WorkStatus>('paused');
  const [draftStatusNote, setDraftStatusNote] = useState<string>('');

  const activeExercises = useMemo(() => data.exercises.filter((e) => e.active), [data.exercises]);
  const dashboardColumns = useMemo(
    () => resolveDashboardColumns(data.dashboardColumns),
    [data.dashboardColumns],
  );
  const visibleColumns = useMemo(
    () => dashboardColumns.filter((c) => c.visible),
    [dashboardColumns],
  );

  const toggleColumnVisible = (colId: string, visible: boolean) => {
    const next = dashboardColumns.map((c) => (c.id === colId ? { ...c, visible } : c));
    updateData((d) => ({ ...d, dashboardColumns: next }));
  };

  const availableYears = useMemo(() => {
    const yrs = new Set<number>([currentYear - 1, currentYear, currentYear + 1]);
    for (const l of data.logs) {
      const y = Number(l.date.slice(0, 4));
      if (y >= 2000 && y <= 2100) yrs.add(y);
    }
    for (const s of data.flightSessions ?? []) {
      const y = Number(s.date.slice(0, 4));
      if (y >= 2000 && y <= 2100) yrs.add(y);
    }
    return Array.from(yrs).sort((a, b) => b - a);
  }, [data.logs, data.flightSessions, currentYear]);

  const allAlerts = useMemo(() => {
    const rows: AlertRow[] = [];
    for (const p of data.personnel) {
      const list = computePersonnelStatuses(p, activeExercises, data.logs, data.settings.yellowDays, today, data.levels);
      for (const s of list) {
        if (s.status !== 'expired' && s.status !== 'warning') continue;
        const ex = data.exercises.find((e) => e.id === s.exerciseId);
        rows.push({
          person: p,
          exerciseId: s.exerciseId,
          exerciseName: ex ? `${ex.code} - ${ex.name}` : '—',
          expiry: s.expiryDate,
          lastDate: s.lastPassDate,
          days: s.daysRemaining,
          status: s.status,
        });
      }
    }
    rows.sort((a, b) => (a.days ?? 0) - (b.days ?? 0));
    return rows;
  }, [data, activeExercises, today]);

  const filtered = allAlerts.filter((a) => {
    if (unitFilter !== 'all' && a.person.unitId !== unitFilter) return false;
    if (roleFilter !== 'all' && !a.person.roleIds.includes(
      roleFilter === 'commander' ? 'r6' : roleFilter === 'pilot' ? 'r1' : 'r2',
    )) return false;
    if (statusFilter !== 'all' && a.status !== statusFilter) return false;
    return true;
  });

  const scopedPersonnel = useMemo(
    () => data.personnel.filter((p) => unitFilter === 'all' || p.unitId === unitFilter),
    [data.personnel, unitFilter],
  );

  const totals = useMemo(() => {
    const t = { expired: 0, warning: 0, ok: 0, none: 0 };
    const activeScoped = scopedPersonnel.filter((p) => p.status === 'active');
    for (const p of activeScoped) {
      const list = computePersonnelStatuses(p, activeExercises, data.logs, data.settings.yellowDays, today, data.levels);
      for (const s of list) {
        if (s.status === 'expired') t.expired += 1;
        else if (s.status === 'warning') t.warning += 1;
        else if (s.status === 'ok') t.ok += 1;
        else t.none += 1;
      }
    }
    return t;
  }, [scopedPersonnel, activeExercises, data.logs, data.settings.yellowDays, today, data.levels]);

  const pieData = useMemo(() => {
    const evaluatedTotal = totals.ok + totals.warning + totals.expired;
    const pct = (count: number) =>
      evaluatedTotal > 0 ? Math.round((count / evaluatedTotal) * 1000) / 10 : 0;
    return [
      {
        key: 'ok',
        name: 'Đạt (Còn hạn)',
        value: totals.ok,
        pct: pct(totals.ok),
        color: data.settings.greenColor,
      },
      {
        key: 'warning',
        name: 'Sắp hết hạn',
        value: totals.warning,
        pct: pct(totals.warning),
        color: data.settings.yellowColor,
      },
      {
        key: 'expired',
        name: 'Quá hạn',
        value: totals.expired,
        pct: pct(totals.expired),
        color: data.settings.redColor,
      },
    ];
  }, [totals, data.settings.greenColor, data.settings.yellowColor, data.settings.redColor]);

  const currentMonth = new Date().getMonth() + 1;

  const hoursRows = useMemo(() => {
    return scopedPersonnel.map((person) => {
      const stats = computeFlightHoursStats(person, data.logs, selectedYear, currentMonth);
      const statuses = computePersonnelStatuses(person, activeExercises, data.logs, data.settings.yellowDays, today, data.levels);
      const alertCount = statuses.filter((s) => s.status === 'expired' || s.status === 'warning').length;
      const expiredCount = statuses.filter((s) => s.status === 'expired').length;
      return {
        person,
        unitName: data.units.find((u) => u.id === person.unitId)?.name ?? '—',
        levelName: data.levels.find((l) => l.id === person.levelId)?.name ?? '—',
        aircraftName: data.aircraftTypes.find((a) => a.id === person.aircraftTypeId)?.name ?? '—',
        stats,
        alertCount,
        expiredCount,
      };
    });
  }, [scopedPersonnel, data.units, data.levels, data.aircraftTypes, data.logs, activeExercises, data.settings.yellowDays, selectedYear, currentMonth, today]);

  const weatherChartData = useMemo(() => {
    const sums: Record<(typeof WEATHER_CONDITION_KEYS)[number], number> = {
      day_simple: 0,
      day_complex: 0,
      night_simple: 0,
      night_complex: 0,
    };
    for (const row of hoursRows) {
      for (const k of WEATHER_CONDITION_KEYS) {
        sums[k] += row.stats.weatherYear[k];
      }
    }
    const colors: Record<(typeof WEATHER_CONDITION_KEYS)[number], string> = {
      day_simple: '#0284c7',
      day_complex: '#2563eb',
      night_simple: '#7c3aed',
      night_complex: '#4338ca',
    };
    return WEATHER_CONDITION_KEYS.map((k) => ({
      key: k,
      name: WEATHER_CONDITION_LABEL[k],
      hours: roundHours(sums[k]),
      color: colors[k],
    }));
  }, [hoursRows]);

  const aggregateHours = useMemo(() => {
    let totalHours = 0;
    let monthHours = 0;
    let yearHours = 0;
    let yearFlights = 0;
    let targetHours = 0;
    let expiredTotal = 0;
    const weatherYear = {
      day_simple: 0,
      day_complex: 0,
      night_simple: 0,
      night_complex: 0,
    };
    for (const r of hoursRows) {
      totalHours += r.stats.totalHours;
      monthHours += r.stats.monthHours;
      yearHours += r.stats.yearHours;
      yearFlights += r.stats.yearFlights;
      targetHours += r.stats.targetHours;
      expiredTotal += r.expiredCount;
      for (const k of WEATHER_CONDITION_KEYS) {
        weatherYear[k] += r.stats.weatherYear[k];
      }
    }
    const overallPct = targetHours > 0 ? Math.round((yearHours / targetHours) * 1000) / 10 : 0;
    return {
      totalHours: roundHours(totalHours),
      monthHours: roundHours(monthHours),
      yearHours: roundHours(yearHours),
      yearFlights,
      targetHours: roundHours(targetHours),
      expiredTotal,
      overallPct,
      weatherYear: {
        day_simple: roundHours(weatherYear.day_simple),
        day_complex: roundHours(weatherYear.day_complex),
        night_simple: roundHours(weatherYear.night_simple),
        night_complex: roundHours(weatherYear.night_complex),
      },
    };
  }, [hoursRows]);

  const openQuickFlight = (person: Personnel, exerciseId?: string) => {
    setDialogPerson(person);
    setDialogExercise(exerciseId);
    setDialogOpen(true);
  };

  const activeRoles = useMemo(
    () => data.roles.filter((r) => r.active),
    [data.roles],
  );

  const roleMatrix = useMemo(() => {
    const activeUnits = data.units.filter((u) => u.active);
    const unitsToShow =
      unitFilter === 'all'
        ? activeUnits
        : activeUnits.filter((u) => u.id === unitFilter);
    const knownUnitIds = new Set(activeUnits.map((u) => u.id));
    const unassignedPeople =
      unitFilter === 'all'
        ? scopedPersonnel.filter((p) => !knownUnitIds.has(p.unitId))
        : [];

    const buildRow = (id: string, name: string, people: Personnel[]) => {
      const byRole: Record<string, Personnel[]> = {};
      for (const r of activeRoles) {
        byRole[r.id] = people.filter((p) => p.roleIds.includes(r.id));
      }
      const noRole = people.filter((p) => p.roleIds.length === 0);
      const presentCount = people.filter((p) => inferAbsenceReason(p) === 'present').length;
      return { id, name, people, byRole, noRole, presentCount };
    };

    const rows = unitsToShow.map((u) =>
      buildRow(
        u.id,
        u.name,
        scopedPersonnel.filter((p) => p.unitId === u.id),
      ),
    );
    if (unassignedPeople.length > 0) {
      rows.push(buildRow('__unassigned__', 'Chưa gán đầu mối', unassignedPeople));
    }

    const totalByRole: Record<string, Personnel[]> = {};
    for (const r of activeRoles) {
      totalByRole[r.id] = scopedPersonnel.filter((p) => p.roleIds.includes(r.id));
    }
    const totalNoRole = scopedPersonnel.filter((p) => p.roleIds.length === 0);

    return {
      rows,
      totalByRole,
      totalNoRole,
      hasNoRole: totalNoRole.length > 0,
    };
  }, [data.units, activeRoles, scopedPersonnel, unitFilter]);

  const absenceSummary = useMemo(() => {
    const counts: Record<Exclude<AbsenceReason, 'present'>, number> = {
      study: 0,
      mission: 0,
      hospital: 0,
      leave: 0,
      sick: 0,
      other: 0,
    };
    const absent: Array<{ person: Personnel; reason: Exclude<AbsenceReason, 'present'> }> = [];
    for (const p of scopedPersonnel) {
      const reason = inferAbsenceReason(p);
      if (reason !== 'present') {
        counts[reason] += 1;
        absent.push({ person: p, reason });
      }
    }
    const filteredAbsent =
      absenceFilter === 'all' ? absent : absent.filter((x) => x.reason === absenceFilter);
    return {
      presentCount: scopedPersonnel.length - absent.length,
      absentTotal: absent.length,
      counts,
      filteredAbsent,
    };
  }, [scopedPersonnel, absenceFilter]);

  const openAbsenceEditor = (person?: Personnel) => {
    const target = person ?? scopedPersonnel[0] ?? data.personnel[0];
    if (!target) return;
    setEditAbsencePersonId(target.id);
    setDraftAbsenceReason(inferAbsenceReason(target));
    setDraftWorkStatus(target.status);
    setDraftStatusNote(target.statusNote ?? '');
    setAbsenceModalOpen(true);
  };

  const handleSelectAbsencePerson = (personId: string) => {
    setEditAbsencePersonId(personId);
    const found = data.personnel.find((p) => p.id === personId);
    if (found) {
      setDraftAbsenceReason(inferAbsenceReason(found));
      setDraftWorkStatus(found.status);
      setDraftStatusNote(found.statusNote ?? '');
    }
  };

  const saveAbsenceEditor = () => {
    if (!editAbsencePersonId) return;
    updateData((d) => ({
      ...d,
      personnel: d.personnel.map((p) =>
        p.id === editAbsencePersonId
          ? {
              ...p,
              absenceReason: draftAbsenceReason,
              status: draftWorkStatus,
              statusNote: draftStatusNote.trim(),
            }
          : p,
      ),
    }));
    setAbsenceModalOpen(false);
  };

  const openRoleDrilldown = (title: string, people: Personnel[]) => {
    setCopiedDrilldown(false);
    setRoleDrilldown({ title, people });
  };

  const copyDrilldownText = async () => {
    if (!roleDrilldown) return;
    const lines = roleDrilldown.people.map((p, idx) => {
      const unitName = data.units.find((u) => u.id === p.unitId)?.name ?? '—';
      const acName = data.aircraftTypes.find((a) => a.id === p.aircraftTypeId)?.name ?? '—';
      const lvName = data.levels.find((l) => l.id === p.levelId)?.name ?? '—';
      return `${idx + 1}. ${p.code} - ${p.fullName} (${p.rank || '—'}) · ${unitName} · ${acName} · ${lvName} · ${ABSENCE_REASON_LABEL[inferAbsenceReason(p)]}`;
    });
    const text = `${roleDrilldown.title} (${roleDrilldown.people.length} người)\n${lines.join('\n')}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedDrilldown(true);
      setTimeout(() => setCopiedDrilldown(false), 2000);
    } catch {
      // Clipboard may be restricted in non-HTTPS contexts
    }
  };

  const activeCount = scopedPersonnel.filter((p) => p.status === 'active').length;
  const kpis: { label: string; value: number; icon: React.ElementType; cls: string; sub: string }[] = [
    { label: 'PC, TVTB đang hoạt động', value: activeCount, icon: Users, cls: 'text-primary', sub: `tổng ${scopedPersonnel.length} hồ sơ` },
    { label: 'Đang an toàn (Xanh)', value: totals.ok, icon: CheckCircle2, cls: 'text-emerald-600', sub: 'lượt khoa mục còn hạn' },
    { label: 'Sắp hết hạn (Vàng)', value: totals.warning, icon: Clock, cls: 'text-amber-600', sub: `còn ≤ ${data.settings.yellowDays} ngày` },
    { label: 'Quá giãn cách (Đỏ)', value: totals.expired, icon: AlertTriangle, cls: 'text-red-600', sub: 'lượt khoa mục hết hạn' },
  ];

  const passPct = pieData[0]?.pct ?? 0;

  const isNumericCol = (col: DashboardColumnDef) =>
    col.source !== 'builtin_progressPct' &&
    col.source !== 'auto_level' &&
    col.source !== 'auto_aircraft' &&
    col.source !== 'custom_field' &&
    col.source !== 'manual_text';

  const renderColumnHeader = (col: DashboardColumnDef) => {
    if (col.source === 'builtin_yearHours' && col.label === 'Giờ bay năm') {
      return `Năm ${selectedYear}`;
    }
    return col.label;
  };

  const renderColumnCell = (
    col: DashboardColumnDef,
    row: (typeof hoursRows)[number],
  ) => {
    const suffix = col.unitSuffix ?? '';
    const { person, stats, unitName, levelName, aircraftName, expiredCount, alertCount } = row;
    void unitName;

    switch (col.source) {
      case 'builtin_totalHours':
        return <span className="font-semibold">{stats.totalHours}{suffix}</span>;
      case 'builtin_yearHours':
        return <span className="font-medium text-primary">{stats.yearHours}{suffix}</span>;
      case 'builtin_day_simple':
        return <span className="text-xs text-muted-foreground">{stats.weatherYear.day_simple}{suffix}</span>;
      case 'builtin_day_complex':
        return <span className="text-xs text-muted-foreground">{stats.weatherYear.day_complex}{suffix}</span>;
      case 'builtin_night_simple':
        return <span className="text-xs text-muted-foreground">{stats.weatherYear.night_simple}{suffix}</span>;
      case 'builtin_night_complex':
        return <span className="text-xs text-muted-foreground">{stats.weatherYear.night_complex}{suffix}</span>;
      case 'builtin_annualTarget':
        return (
          <div className="inline-flex justify-end">
            <InlineTargetInput personId={person.id} value={stats.targetHours} />
          </div>
        );
      case 'builtin_progressPct': {
        const pctBar = Math.min(100, Math.max(0, stats.progressPct));
        const barColor =
          stats.progressPct >= 100
            ? '#16a34a'
            : stats.progressPct >= 50
              ? '#0f4c81'
              : '#d97706';
        return (
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="font-semibold" style={{ color: barColor }}>
                {stats.progressPct}%
              </span>
              <span className="text-muted-foreground">
                {stats.yearHours}/{stats.targetHours}h
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${pctBar}%`, backgroundColor: barColor }}
              />
            </div>
          </div>
        );
      }
      case 'auto_monthHours':
        return <span className="font-medium text-primary">{stats.monthHours}{suffix}</span>;
      case 'auto_yearFlights':
        return <span>{stats.yearFlights}{suffix ? ` ${suffix}` : ''}</span>;
      case 'auto_level':
        return <span className="text-xs">{levelName}</span>;
      case 'auto_aircraft':
        return <span className="text-xs">{aircraftName}</span>;
      case 'auto_expiredCount':
        return (
          <span className={expiredCount > 0 ? 'text-xs font-semibold text-red-600' : alertCount > 0 ? 'text-xs font-semibold text-amber-600' : 'text-xs text-emerald-600'}>
            {expiredCount} đỏ / {alertCount - expiredCount} vàng
          </span>
        );
      case 'custom_field': {
        const val = col.customFieldId ? (person.custom?.[col.customFieldId] ?? '') : '';
        return <span className="text-xs text-muted-foreground">{val ? `${val}${suffix ? ` ${suffix}` : ''}` : '—'}</span>;
      }
      case 'manual_number':
      case 'manual_text':
        return (
          <InlineCustomCellInput
            personId={person.id}
            colId={col.id}
            value={person.custom?.[col.id] ?? ''}
            isNumber={col.source === 'manual_number'}
            unitSuffix={col.unitSuffix}
          />
        );
    }
  };

  const renderFooterCell = (col: DashboardColumnDef) => {
    const suffix = col.unitSuffix ?? '';
    switch (col.source) {
      case 'builtin_totalHours':
        return `${aggregateHours.totalHours}${suffix}`;
      case 'builtin_yearHours':
        return <span className="text-primary">{aggregateHours.yearHours}{suffix}</span>;
      case 'builtin_day_simple':
        return <span className="text-xs">{aggregateHours.weatherYear.day_simple}{suffix}</span>;
      case 'builtin_day_complex':
        return <span className="text-xs">{aggregateHours.weatherYear.day_complex}{suffix}</span>;
      case 'builtin_night_simple':
        return <span className="text-xs">{aggregateHours.weatherYear.night_simple}{suffix}</span>;
      case 'builtin_night_complex':
        return <span className="text-xs">{aggregateHours.weatherYear.night_complex}{suffix}</span>;
      case 'builtin_annualTarget':
        return `${aggregateHours.targetHours}${suffix}`;
      case 'builtin_progressPct':
        return <span className="text-xs text-primary">Trung bình: {aggregateHours.overallPct}%</span>;
      case 'auto_monthHours':
        return <span className="text-primary">{aggregateHours.monthHours}{suffix}</span>;
      case 'auto_yearFlights':
        return `${aggregateHours.yearFlights}${suffix ? ` ${suffix}` : ''}`;
      case 'auto_expiredCount':
        return <span className="text-xs text-red-600">{aggregateHours.expiredTotal} quá hạn</span>;
      case 'manual_number': {
        const sum = hoursRows.reduce((acc, r) => {
          const n = Number(r.person.custom?.[col.id] ?? 0);
          return Number.isFinite(n) ? acc + n : acc;
        }, 0);
        return `${roundHours(sum)}${suffix ? ` ${suffix}` : ''}`;
      }
      default:
        return '—';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Tổng quan &amp; Cảnh báo</h1>
          <p className="text-sm text-muted-foreground">Cập nhật hôm nay {formatVN(today)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={unitFilter} onValueChange={setUnitFilter}>
            <SelectTrigger className="w-44 bg-card"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Toàn đơn vị</SelectItem>
              {data.units.filter((u) => u.active).map((u) => (
                <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={String(selectedYear)} onValueChange={(v) => setSelectedYear(Number(v))}>
            <SelectTrigger className="w-28 bg-card"><SelectValue /></SelectTrigger>
            <SelectContent>
              {availableYears.map((y) => (
                <SelectItem key={y} value={String(y)}>Năm {y}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* 4 KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map(({ label, value, icon: Icon, cls, sub }) => (
          <Card key={label} className="hover:shadow-md transition-shadow">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
              <Icon className={`h-5 w-5 ${cls}`} />
            </CardHeader>
            <CardContent>
              <div className={`text-3xl font-bold ${cls}`}>{value}</div>
              <div className="text-xs text-muted-foreground mt-1">{sub}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recharts Overview Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <PieIcon className="h-4 w-4 text-primary" />
              Tỷ lệ trạng thái khoa mục bay toàn đơn vị
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Tỷ lệ phần trăm các khoa mục đang ở trạng thái Đạt, Sắp hết hạn và Quá hạn (trên tổng {totals.ok + totals.warning + totals.expired} lượt đã bay)
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            {totals.ok + totals.warning + totals.expired === 0 ? (
              <div className="h-56 flex items-center justify-center text-sm text-muted-foreground">
                Chưa có dữ liệu khoa mục đã bay trong phạm vi lọc.
              </div>
            ) : (
              <div className="relative h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={58}
                      outerRadius={90}
                      paddingAngle={2}
                    >
                      {pieData.map((entry) => (
                        <Cell key={entry.key} fill={entry.color} stroke="#ffffff" strokeWidth={2} />
                      ))}
                    </Pie>
                    <RechartsTooltip content={<StatusTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <div className="text-2xl font-bold text-foreground">{passPct}%</div>
                  <div className="text-[11px] font-medium text-muted-foreground">Đạt chuẩn</div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2 pt-1">
              {pieData.map((item) => (
                <div
                  key={item.key}
                  className="rounded-lg border px-2.5 py-2 text-center bg-muted/20"
                >
                  <div className="flex items-center justify-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="truncate">{item.name}</span>
                  </div>
                  <div className="text-lg font-bold mt-0.5" style={{ color: item.color }}>
                    {item.pct}%
                  </div>
                  <div className="text-[11px] text-muted-foreground">{item.value} lượt</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-primary" />
              Giờ bay năm {selectedYear} theo điều kiện khí tượng
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Tổng năm {selectedYear}: <b>{aggregateHours.yearHours} giờ</b> / chỉ tiêu <b>{aggregateHours.targetHours} giờ</b> ({aggregateHours.overallPct}%) · Tích lũy toàn bộ: <b>{aggregateHours.totalHours} giờ</b>
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weatherChartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals />
                  <RechartsTooltip content={<WeatherTooltip />} />
                  <Bar dataKey="hours" radius={[6, 6, 0, 0]}>
                    {weatherChartData.map((entry) => (
                      <Cell key={entry.key} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              {weatherChartData.map((w) => (
                <div key={w.key} className="rounded-lg border px-2.5 py-2 bg-muted/20">
                  <div className="text-[11px] text-muted-foreground truncate">{w.name}</div>
                  <div className="text-base font-bold mt-0.5" style={{ color: w.color }}>
                    {w.hours} giờ
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Lịch các ban bay trong năm */}
      <AnnualFlightCalendar year={selectedYear} unitFilter={unitFilter} />

      {/* Phân loại vai trò PC, TVTB theo đầu mối + Tổng hợp vắng mặt */}
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <Layers className="h-4 w-4 text-primary" />
                  Phân loại vai trò PC, TVTB theo đầu mối
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Thống kê số lượng từng vai trò theo dữ liệu danh mục; nhấp vào từng ô hoặc vai trò để truy xuất danh sách
                </p>
              </div>
              <Badge variant="secondary" className="text-xs">
                {scopedPersonnel.length} nhân sự
              </Badge>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-2">
              {activeRoles.map((r) => {
                const list = roleMatrix.totalByRole[r.id] ?? [];
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => openRoleDrilldown(`Vai trò: ${r.name}`, list)}
                    className="inline-flex items-center gap-1.5 rounded-md border bg-muted/30 hover:bg-primary/10 hover:border-primary/40 px-2.5 py-1 text-xs transition-colors"
                  >
                    <span className="font-medium text-foreground">{r.name}:</span>
                    <span className="font-bold text-primary">{list.length}</span>
                  </button>
                );
              })}
            </div>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full text-xs sm:text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="text-left px-3 py-2 font-medium min-w-[130px]">Đầu mối</th>
                    {activeRoles.map((r) => (
                      <th key={r.id} className="text-center px-2.5 py-2 font-medium whitespace-nowrap">
                        {r.name}
                      </th>
                    ))}
                    {roleMatrix.hasNoRole && (
                      <th className="text-center px-2.5 py-2 font-medium whitespace-nowrap text-muted-foreground">
                        Chưa gán
                      </th>
                    )}
                    <th className="text-right px-3 py-2 font-medium whitespace-nowrap">Quân số</th>
                  </tr>
                </thead>
                <tbody>
                  {roleMatrix.rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={activeRoles.length + (roleMatrix.hasNoRole ? 3 : 2)}
                        className="text-center py-6 text-muted-foreground text-sm"
                      >
                        Chưa có dữ liệu đơn vị
                      </td>
                    </tr>
                  ) : (
                    roleMatrix.rows.map((row) => (
                      <tr key={row.id} className="border-t hover:bg-muted/30">
                        <td className="px-3 py-2">
                          <div className="font-medium">{row.name}</div>
                          <div className="text-[11px] text-muted-foreground">
                            Có mặt: {row.presentCount}/{row.people.length}
                          </div>
                        </td>
                        {activeRoles.map((r) => {
                          const matched = row.byRole[r.id] ?? [];
                          return (
                            <td key={r.id} className="px-2 py-2 text-center">
                              {matched.length > 0 ? (
                                <button
                                  type="button"
                                  onClick={() => openRoleDrilldown(`${row.name} · ${r.name}`, matched)}
                                  className="inline-flex min-w-[28px] justify-center rounded-md bg-primary/10 hover:bg-primary/20 text-primary font-semibold px-2 py-0.5 text-xs transition-colors"
                                  title={`Xem ${matched.length} ${r.name} thuộc ${row.name}`}
                                >
                                  {matched.length}
                                </button>
                              ) : (
                                <span className="text-muted-foreground/40">0</span>
                              )}
                            </td>
                          );
                        })}
                        {roleMatrix.hasNoRole && (
                          <td className="px-2 py-2 text-center">
                            {row.noRole.length > 0 ? (
                              <button
                                type="button"
                                onClick={() => openRoleDrilldown(`${row.name} · Chưa gán vai trò`, row.noRole)}
                                className="inline-flex min-w-[28px] justify-center rounded-md bg-muted hover:bg-muted/80 font-semibold px-2 py-0.5 text-xs"
                              >
                                {row.noRole.length}
                              </button>
                            ) : (
                              <span className="text-muted-foreground/40">0</span>
                            )}
                          </td>
                        )}
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => openRoleDrilldown(`Quân số ${row.name}`, row.people)}
                            className="font-bold text-foreground hover:text-primary underline-offset-2 hover:underline"
                          >
                            {row.people.length}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {roleMatrix.rows.length > 1 && (
                  <tfoot className="bg-muted/40 border-t font-semibold">
                    <tr>
                      <td className="px-3 py-2 text-xs uppercase tracking-wide text-muted-foreground">
                        Tổng toàn phạm vi
                      </td>
                      {activeRoles.map((r) => {
                        const list = roleMatrix.totalByRole[r.id] ?? [];
                        return (
                          <td key={r.id} className="px-2 py-2 text-center">
                            <button
                              type="button"
                              onClick={() => openRoleDrilldown(`Vai trò: ${r.name}`, list)}
                              className="text-primary hover:underline"
                            >
                              {list.length}
                            </button>
                          </td>
                        );
                      })}
                      {roleMatrix.hasNoRole && (
                        <td className="px-2 py-2 text-center">{roleMatrix.totalNoRole.length}</td>
                      )}
                      <td className="px-3 py-2 text-right">{scopedPersonnel.length}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
            <p className="text-[11px] text-muted-foreground mt-2">
              Lưu ý: Cá nhân kiêm nhiệm nhiều chức danh sẽ được thống kê ở từng vai trò tương ứng để thuận tiện truy xuất.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base font-semibold flex items-center gap-2">
                  <UserX className="h-4 w-4 text-amber-600" />
                  Tổng hợp PC, TVTB vắng mặt tại đơn vị
                </CardTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Theo dõi quân số đi học, công tác, đi viện, nghỉ phép, ốm hoặc lý do khác
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => openAbsenceEditor()}
                disabled={data.personnel.length === 0}
              >
                <Pencil className="h-3.5 w-3.5 mr-1.5" />
                Cập nhật quân số
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <div className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800">
                <UserCheck className="h-3.5 w-3.5" />
                Có mặt: <b>{absenceSummary.presentCount}</b>/{scopedPersonnel.length}
              </div>
              <button
                type="button"
                onClick={() => setAbsenceFilter('all')}
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  absenceFilter === 'all'
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-background hover:bg-muted'
                }`}
              >
                Tất cả vắng: <b>{absenceSummary.absentTotal}</b>
              </button>
              {ABSENCE_ONLY_KEYS.map((reason) => {
                const count = absenceSummary.counts[reason];
                const active = absenceFilter === reason;
                return (
                  <button
                    key={reason}
                    type="button"
                    onClick={() => setAbsenceFilter(active ? 'all' : reason)}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs transition-colors ${
                      active
                        ? 'bg-amber-600 text-white border-amber-600 font-medium'
                        : count > 0
                          ? 'border-amber-200 bg-amber-50/70 text-amber-900 hover:bg-amber-100'
                          : 'bg-muted/20 text-muted-foreground hover:bg-muted/40'
                    }`}
                  >
                    <span>{ABSENCE_REASON_LABEL[reason]}:</span>
                    <b>{count}</b>
                  </button>
                );
              })}
            </div>
          </CardHeader>
          <CardContent>
            {absenceSummary.filteredAbsent.length === 0 ? (
              <div className="rounded-md border border-dashed py-8 px-4 text-center text-sm text-muted-foreground">
                {absenceFilter === 'all'
                  ? '100% quân số đang có mặt tại đơn vị trong phạm vi lọc.'
                  : `Không có PC, TVTB nào đang ${ABSENCE_REASON_LABEL[absenceFilter].toLowerCase()}.`}
              </div>
            ) : (
              <div className="overflow-x-auto rounded-md border">
                <table className="w-full text-xs sm:text-sm">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="text-left px-3 py-2 font-medium">Nhân sự</th>
                      <th className="text-left px-3 py-2 font-medium">Đầu mối</th>
                      <th className="text-left px-3 py-2 font-medium">Lý do vắng</th>
                      <th className="text-left px-3 py-2 font-medium">Ghi chú</th>
                      <th className="px-2 py-2 w-14 text-right" />
                    </tr>
                  </thead>
                  <tbody>
                    {absenceSummary.filteredAbsent.map(({ person, reason }) => {
                      const unitName = data.units.find((u) => u.id === person.unitId)?.name ?? '—';
                      const roleNames = person.roleIds
                        .map((id) => data.roles.find((r) => r.id === id)?.name)
                        .filter(Boolean)
                        .join(', ');
                      const badgeCls =
                        reason === 'hospital' || reason === 'sick'
                          ? 'border-red-200 bg-red-50 text-red-700'
                          : reason === 'study' || reason === 'mission'
                            ? 'border-blue-200 bg-blue-50 text-blue-700'
                            : 'border-amber-200 bg-amber-50 text-amber-800';
                      return (
                        <tr key={person.id} className="border-t hover:bg-muted/30">
                          <td className="px-3 py-2">
                            <div className="font-medium">{person.fullName}</div>
                            <div className="text-[11px] text-muted-foreground">
                              {person.code} · {roleNames || '—'}
                            </div>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">{unitName}</td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <Badge variant="outline" className={`text-xs ${badgeCls}`}>
                              {ABSENCE_REASON_LABEL[reason]}
                            </Badge>
                          </td>
                          <td className="px-3 py-2 text-xs text-muted-foreground max-w-[180px] truncate" title={person.statusNote}>
                            {person.statusNote || WORK_STATUS_LABEL[person.status]}
                          </td>
                          <td className="px-2 py-2 text-right">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2"
                              onClick={() => openAbsenceEditor(person)}
                              title="Chỉnh sửa lý do vắng mặt"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bảng thống kê giờ bay, điều kiện khí tượng & cột tùy chỉnh */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base font-semibold">
                Giờ bay, khí tượng &amp; Tiến độ chỉ tiêu năm {selectedYear}
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Tổng hợp giờ bay từ nhật ký bay và giờ tích lũy; có thể sửa chỉ tiêu và thêm/chỉnh cột hiển thị theo nhu cầu
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowColPicker((v) => !v)}
              >
                <Columns3 className="h-4 w-4 mr-1.5" />
                Cột hiển thị
              </Button>
              <Button
                size="sm"
                variant="default"
                onClick={() => setColsDialogOpen(true)}
              >
                <Settings2 className="h-4 w-4 mr-1.5" />
                Thêm / Điều chỉnh cột
              </Button>
            </div>
          </div>
          {showColPicker && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 border-t mt-2 text-xs">
              {dashboardColumns.map((col) => (
                <label key={col.id} className="flex items-center gap-1.5 cursor-pointer">
                  <Checkbox
                    checked={col.visible}
                    onCheckedChange={(v) => toggleColumnVisible(col.id, Boolean(v))}
                  />
                  <span>{renderColumnHeader(col)}</span>
                </label>
              ))}
            </div>
          )}
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="text-left px-3 py-2 font-medium min-w-[160px]">Nhân sự</th>
                  {visibleColumns.map((col) => (
                    <th
                      key={col.id}
                      className={`px-3 py-2 font-medium whitespace-nowrap ${
                        isNumericCol(col)
                          ? 'text-right'
                          : col.source === 'builtin_progressPct'
                            ? 'text-left min-w-[160px]'
                            : 'text-left'
                      }`}
                    >
                      {renderColumnHeader(col)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {hoursRows.length === 0 && (
                  <tr>
                    <td colSpan={visibleColumns.length + 1} className="text-center py-6 text-muted-foreground">
                      Không có nhân sự nào trong phạm vi lọc
                    </td>
                  </tr>
                )}
                {hoursRows.map((row) => (
                  <tr key={row.person.id} className="border-t hover:bg-muted/30">
                    <td className="px-3 py-2">
                      <div className="font-medium">{row.person.fullName}</div>
                      <div className="text-xs text-muted-foreground">{row.person.code} · {row.unitName}</div>
                    </td>
                    {visibleColumns.map((col) => (
                      <td
                        key={col.id}
                        className={`px-3 py-2 whitespace-nowrap ${
                          isNumericCol(col) ? 'text-right' : 'text-left'
                        }`}
                      >
                        {renderColumnCell(col, row)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              {hoursRows.length > 0 && (
                <tfoot className="bg-muted/40 border-t font-semibold">
                  <tr>
                    <td className="px-3 py-2 text-xs uppercase tracking-wide text-muted-foreground">
                      Tổng cộng ({hoursRows.length} người)
                    </td>
                    {visibleColumns.map((col) => (
                      <td
                        key={col.id}
                        className={`px-3 py-2 whitespace-nowrap ${
                          isNumericCol(col) ? 'text-right' : 'text-left'
                        }`}
                      >
                        {renderFooterCell(col)}
                      </td>
                    ))}
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Cảnh báo ưu tiên */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold">
            Cảnh báo ưu tiên ({filtered.length})
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Sắp xếp theo số ngày còn lại tăng dần — nguy cấp nhất lên trên cùng
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-3">
            <Select value={unitFilter} onValueChange={setUnitFilter}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả đơn vị</SelectItem>
                {data.units.filter((u) => u.active).map((u) => (
                  <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={roleFilter} onValueChange={(v) => setRoleFilter(v as RoleFilter)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Mọi vai trò</SelectItem>
                <SelectItem value="pilot">Phi công (lái chính)</SelectItem>
                <SelectItem value="crew">TVTB (lái phụ / cơ giới)</SelectItem>
                <SelectItem value="commander">Chỉ huy bay</SelectItem>
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Đỏ + Vàng</SelectItem>
                <SelectItem value="expired">Chỉ xem Đỏ</SelectItem>
                <SelectItem value="warning">Chỉ xem Vàng</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">
              Không có cảnh báo nào phù hợp bộ lọc. Tình hình giãn cách tốt.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="text-left px-3 py-2 font-medium">Nhân sự</th>
                    <th className="text-left px-3 py-2 font-medium">Khoa mục</th>
                    <th className="text-left px-3 py-2 font-medium">Bay gần nhất</th>
                    <th className="text-left px-3 py-2 font-medium">Hết hạn</th>
                    <th className="text-left px-3 py-2 font-medium">Trạng thái</th>
                    <th className="px-3 py-2 w-16 text-right">Hành động</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((a, i) => (
                    <tr key={`${a.person.id}-${a.exerciseName}-${i}`} className="border-t hover:bg-muted/30">
                      <td className="px-3 py-2">
                        <div className="font-medium">{a.person.fullName}</div>
                        <div className="text-xs text-muted-foreground">
                          {a.person.code} · {data.units.find((u) => u.id === a.person.unitId)?.name ?? '—'}
                        </div>
                      </td>
                      <td className="px-3 py-2">{a.exerciseName}</td>
                      <td className="px-3 py-2">{formatVN(a.lastDate)}</td>
                      <td className="px-3 py-2">{formatVN(a.expiry)}</td>
                      <td className="px-3 py-2">
                        <span
                          className="inline-block rounded border px-2 py-0.5 text-xs font-medium whitespace-nowrap"
                          style={{
                            borderColor: statusColor(a.status, data.settings),
                            color: statusColor(a.status, data.settings),
                            backgroundColor: statusColor(a.status, data.settings) + '14',
                          }}
                        >
                          {(a.days ?? 0) <= 0
                            ? `Quá ${Math.abs(a.days ?? 0)} ngày`
                            : `Còn ${a.days} ngày`}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openQuickFlight(a.person, a.exerciseId)}
                        >
                          <CalendarPlus className="h-4 w-4 mr-1" /> Cập nhật ngày bay
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <DashboardColumnsDialog open={colsDialogOpen} onOpenChange={setColsDialogOpen} />

      <QuickFlightDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        person={dialogPerson}
        initialExerciseId={dialogExercise}
      />

      {/* Modal truy xuất danh sách theo vai trò / đầu mối */}
      <Dialog open={Boolean(roleDrilldown)} onOpenChange={(v) => { if (!v) setRoleDrilldown(null); }}>
        <DialogContent className="max-w-2xl max-h-[80vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between gap-2 pr-6">
              <span>{roleDrilldown?.title ?? ''}</span>
              <Badge variant="secondary">{roleDrilldown?.people.length ?? 0} người</Badge>
            </DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto flex-1 rounded-md border">
            {!roleDrilldown || roleDrilldown.people.length === 0 ? (
              <div className="p-6 text-center text-sm text-muted-foreground">
                Không có nhân sự nào thuộc nhóm này.
              </div>
            ) : (
              <table className="w-full text-xs sm:text-sm">
                <thead className="bg-muted/50 sticky top-0">
                  <tr>
                    <th className="text-left px-3 py-2 font-medium">Nhân sự</th>
                    <th className="text-left px-3 py-2 font-medium">Đầu mối</th>
                    <th className="text-left px-3 py-2 font-medium">Máy bay / Trình độ</th>
                    <th className="text-left px-3 py-2 font-medium">Quân số</th>
                  </tr>
                </thead>
                <tbody>
                  {roleDrilldown.people.map((p) => {
                    const unitName = data.units.find((u) => u.id === p.unitId)?.name ?? '—';
                    const acName = data.aircraftTypes.find((a) => a.id === p.aircraftTypeId)?.name ?? '—';
                    const lvName = data.levels.find((l) => l.id === p.levelId)?.name ?? '—';
                    const reason = inferAbsenceReason(p);
                    return (
                      <tr key={p.id} className="border-t">
                        <td className="px-3 py-2">
                          <div className="font-medium">{p.fullName}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {p.code} · {p.rank || '—'}
                          </div>
                        </td>
                        <td className="px-3 py-2">{unitName}</td>
                        <td className="px-3 py-2">{acName} · {lvName}</td>
                        <td className="px-3 py-2">
                          {reason === 'present' ? (
                            <span className="text-emerald-700 font-medium text-xs">Có mặt</span>
                          ) : (
                            <Badge variant="outline" className="text-[11px] border-amber-300 bg-amber-50 text-amber-800">
                              {ABSENCE_REASON_LABEL[reason]}
                            </Badge>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={copyDrilldownText}
              disabled={!roleDrilldown || roleDrilldown.people.length === 0}
            >
              {copiedDrilldown ? (
                <>
                  <Check className="h-4 w-4 mr-1.5 text-emerald-600" /> Đã sao chép
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 mr-1.5" /> Sao chép danh sách
                </>
              )}
            </Button>
            <Button type="button" onClick={() => setRoleDrilldown(null)}>Đóng</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal cập nhật quân số / lý do vắng mặt */}
      <Dialog open={absenceModalOpen} onOpenChange={setAbsenceModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Cập nhật quân số / Vắng mặt tại đơn vị</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div className="space-y-1.5">
              <Label>Chọn PC, TVTB</Label>
              <Select value={editAbsencePersonId} onValueChange={handleSelectAbsencePerson}>
                <SelectTrigger><SelectValue placeholder="Chọn nhân sự" /></SelectTrigger>
                <SelectContent>
                  {data.personnel.map((p) => {
                    const u = data.units.find((x) => x.id === p.unitId)?.name ?? '';
                    return (
                      <SelectItem key={p.id} value={p.id}>
                        {p.code} - {p.fullName} {u ? `(${u})` : ''}
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Tình trạng có mặt / Lý do vắng mặt</Label>
              <Select
                value={draftAbsenceReason}
                onValueChange={(v) => {
                  const next = v as AbsenceReason;
                  setDraftAbsenceReason(next);
                  if (next === 'present' && draftWorkStatus === 'paused') {
                    setDraftWorkStatus('active');
                  } else if (next !== 'present' && draftWorkStatus === 'active') {
                    setDraftWorkStatus('paused');
                  }
                }}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ABSENCE_REASON_KEYS.map((key) => (
                    <SelectItem key={key} value={key}>{ABSENCE_REASON_LABEL[key]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Trạng thái bay</Label>
              <Select value={draftWorkStatus} onValueChange={(v) => setDraftWorkStatus(v as WorkStatus)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Đang bay</SelectItem>
                  <SelectItem value="paused">Tạm dừng bay</SelectItem>
                  <SelectItem value="other">Khác</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Ghi chú chi tiết</Label>
              <Input
                value={draftStatusNote}
                onChange={(e) => setDraftStatusNote(e.target.value)}
                placeholder="VD: Học chuyển loại đến 30/05, công tác tại..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAbsenceModalOpen(false)}>Hủy</Button>
            <Button onClick={saveAbsenceEditor} disabled={!editAbsencePersonId}>Lưu cập nhật</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
