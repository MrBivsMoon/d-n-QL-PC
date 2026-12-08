import { useMemo, useState } from 'react';
import { Search, ShieldCheck } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAppData } from '@/lib/store';
import {
  computeAllChbWeatherStatuses,
  computeChbWeatherStatus,
  computePersonnelStatuses,
  explainChbDays,
  explainEffectiveDays,
  formatVN,
  isChbPersonnel,
  resolveChbConfig,
  STATUS_LABEL,
  statusTextOf,
  WEATHER_CONDITION_KEYS,
  WEATHER_CONDITION_LABEL,
  WEATHER_SHORT_LABEL,
  type QualStatus,
  type StatusKey,
} from '@/lib/qualification';
import { statusColor } from '@/components/StatusBadge';
import { QuickFlightDialog } from '@/components/QuickFlightDialog';
import { IntervalFormulaPanel } from '@/components/IntervalFormulaPanel';
import type { Personnel, WeatherCondition } from '@/lib/types';

export function MatrixPage() {
  const data = useAppData();
  const [q, setQ] = useState('');
  const [unitFilter, setUnitFilter] = useState('all');
  const [aircraftFilter, setAircraftFilter] = useState('all');
  const [levelFilter, setLevelFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'alert' | StatusKey>('all');
  const [chbWeatherFilter, setChbWeatherFilter] = useState<'all' | WeatherCondition>('all');

  const [dialogPerson, setDialogPerson] = useState<Personnel | null>(null);
  const [dialogExercise, setDialogExercise] = useState<string | undefined>(undefined);
  const [dialogWeather, setDialogWeather] = useState<WeatherCondition | undefined>(undefined);
  const [dialogOpen, setDialogOpen] = useState(false);

  const activeExercises = data.exercises.filter((e) => e.active);
  const chbConfig = useMemo(() => resolveChbConfig(data.chbConfig), [data.chbConfig]);

  const rows = useMemo(() => {
    return data.personnel
      .map((p) => {
        const statuses = computePersonnelStatuses(
          p,
          activeExercises,
          data.logs,
          data.settings.yellowDays,
          undefined,
          data.levels,
        );
        const hasChb = isChbPersonnel(p, data);
        const chbAll = computeAllChbWeatherStatuses(
          data.logs,
          data.exercises,
          p,
          data.settings.yellowDays,
          data.chbConfig,
          data.levels,
        );
        const chbSingle =
          chbWeatherFilter === 'all'
            ? null
            : computeChbWeatherStatus(
                data.logs,
                data.exercises,
                p,
                chbWeatherFilter,
                data.settings.yellowDays,
                data.chbConfig,
                data.levels,
              );
        return { person: p, statuses, hasChb, chbAll, chbSingle };
      })
      .filter(({ person, statuses, hasChb, chbAll, chbSingle }) => {
        if (unitFilter !== 'all' && person.unitId !== unitFilter) return false;
        if (aircraftFilter !== 'all' && person.aircraftTypeId !== aircraftFilter) return false;
        if (levelFilter !== 'all' && person.levelId !== levelFilter) return false;

        const chbStatuses: StatusKey[] = hasChb
          ? chbSingle
            ? [chbSingle.status]
            : chbAll.map((c) => c.status)
          : [];
        const combinedStatuses: StatusKey[] = [...statuses.map((s) => s.status), ...chbStatuses];

        if (statusFilter === 'alert') {
          if (!combinedStatuses.some((st) => st === 'expired' || st === 'warning')) return false;
        } else if (statusFilter !== 'all' && !combinedStatuses.some((st) => st === statusFilter)) {
          return false;
        }
        if (q) {
          const hay = `${person.code} ${person.fullName} ${person.rank}`.toLowerCase();
          if (!hay.includes(q.toLowerCase())) return false;
        }
        return true;
      });
  }, [data, activeExercises, q, unitFilter, aircraftFilter, levelFilter, statusFilter, chbWeatherFilter]);

  const openCell = (person: Personnel, s: QualStatus) => {
    setDialogPerson(person);
    setDialogExercise(s.exerciseId);
    setDialogWeather(undefined);
    setDialogOpen(true);
  };

  const openChbCell = (
    person: Personnel,
    weather: WeatherCondition,
    exerciseId: string | undefined,
  ) => {
    setDialogPerson(person);
    setDialogExercise(exerciseId);
    setDialogWeather(weather);
    setDialogOpen(true);
  };

  const roleName = (p: Personnel) =>
    p.roleIds
      .map((id) => data.roles.find((r) => r.id === id)?.name)
      .filter(Boolean)
      .join(', ') || '—';

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Ma trận giám sát giãn cách</h1>
        <p className="text-sm text-muted-foreground">
          Nhấp vào ô khoa mục hoặc ô Giãn cách CHB để xem lịch sử và cập nhật ngày bay mới
        </p>
      </div>

      <IntervalFormulaPanel defaultOpen={false} defaultMode="chb" />

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Tìm tên, mã hiệu..." value={q} onChange={(e) => setQ(e.target.value)} className="pl-8" />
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
        <Select value={aircraftFilter} onValueChange={setAircraftFilter}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tất cả loại máy bay</SelectItem>
            {data.aircraftTypes.filter((a) => a.active).map((a) => (
              <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={levelFilter} onValueChange={setLevelFilter}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tất cả trình độ</SelectItem>
            {data.levels.filter((l) => l.active).map((l) => (
              <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={chbWeatherFilter} onValueChange={(v) => setChbWeatherFilter(v as 'all' | WeatherCondition)}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">CHB: Cả 4 ĐKKT</SelectItem>
            {WEATHER_CONDITION_KEYS.map((w) => (
              <SelectItem key={w} value={w}>
                CHB: {WEATHER_CONDITION_LABEL[w]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as 'all' | 'alert' | StatusKey)}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Mọi trạng thái</SelectItem>
            <SelectItem value="alert">Chỉ người có ô Đỏ/Vàng</SelectItem>
            <SelectItem value="expired">Chỉ ô Đỏ</SelectItem>
            <SelectItem value="warning">Chỉ ô Vàng</SelectItem>
            <SelectItem value="ok">Chỉ ô Xanh</SelectItem>
            <SelectItem value="none">Chỉ ô Xám</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-x-auto rounded-md border bg-card">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-muted/50">
              <th className="sticky left-0 z-10 bg-muted/95 backdrop-blur text-left px-3 py-2 font-medium border-r min-w-[148px] sm:min-w-[240px]">
                Nhân sự
              </th>
              <th className="px-2 py-2 font-medium text-center border-r bg-indigo-50/70 min-w-[175px]">
                <div className="text-xs font-semibold text-indigo-900 inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Giãn cách CHB
                </div>
                <div className="text-[11px] font-normal text-indigo-800/80 leading-tight">
                  {chbWeatherFilter === 'all'
                    ? 'Theo 4 điều kiện khí tượng'
                    : WEATHER_CONDITION_LABEL[chbWeatherFilter]}
                </div>
                <div className="text-[10px] text-indigo-700/75">
                  {chbWeatherFilter === 'all'
                    ? 'GĐ / PT ngày & đêm (theo trình độ)'
                    : `gốc ${chbConfig.baseDaysByWeather[chbWeatherFilter]} ngày`}
                </div>
              </th>
              {activeExercises.map((e) => (
                <th key={e.id} className="px-2 py-2 font-medium text-center min-w-[130px] max-w-[150px]">
                  <div className="text-xs font-semibold">{e.code}</div>
                  <div className="text-[11px] font-normal text-muted-foreground leading-tight">{e.name}</div>
                  <div className="text-[10px] text-muted-foreground/70">giãn cách gốc {e.defaultDays} ngày</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={activeExercises.length + 2} className="text-center py-8 text-muted-foreground">
                  Không có dữ liệu phù hợp
                </td>
              </tr>
            )}
            {rows.map(({ person, statuses, hasChb, chbAll, chbSingle }) => {
              const unit = data.units.find((u) => u.id === person.unitId);
              const level = data.levels.find((l) => l.id === person.levelId);
              const ac = data.aircraftTypes.find((a) => a.id === person.aircraftTypeId);

              return (
                <tr key={person.id} className="border-t hover:bg-muted/20">
                  <td className="sticky left-0 z-10 bg-card px-2.5 sm:px-3 py-2 border-r min-w-[148px] sm:min-w-[240px]">
                    <div className="font-medium">{person.fullName}</div>
                    <div className="text-xs text-muted-foreground">{person.code} · {unit?.name ?? '—'}</div>
                    <div className="text-xs text-muted-foreground">
                      {roleName(person)}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {level?.name ?? '—'} · {ac?.name ?? '—'}
                    </div>
                  </td>

                  {/* Cột tính giãn cách CHB theo điều kiện khí tượng */}
                  <td className="px-1.5 py-1.5 border-r bg-indigo-50/20 align-middle">
                    {!hasChb ? (
                      <div className="text-center">
                        <button
                          type="button"
                          onClick={() =>
                            openChbCell(
                              person,
                              chbWeatherFilter === 'all' ? 'day_simple' : chbWeatherFilter,
                              chbAll[0]?.suggestedExerciseId,
                            )
                          }
                          title="Chưa phân công CHB — nhấp nếu muốn ghi nhận CHB"
                          className="w-full rounded-md border border-dashed border-muted-foreground/30 px-2 py-2 text-[11px] text-muted-foreground hover:bg-muted/40 cursor-pointer"
                        >
                          Không kiêm CHB
                        </button>
                      </div>
                    ) : chbSingle ? (
                      (() => {
                        const color = statusColor(chbSingle.status, data.settings);
                        const badge =
                          chbSingle.status === 'none'
                            ? 'Chưa CHB'
                            : (chbSingle.daysRemaining ?? 0) <= 0
                              ? `Quá ${Math.abs(chbSingle.daysRemaining ?? 0)} ngày`
                              : `Còn ${chbSingle.daysRemaining} ngày`;
                        const tip = `CHB ${WEATHER_CONDITION_LABEL[chbSingle.weather]} · Công thức: ${chbSingle.formulaText}`;
                        return (
                          <button
                            type="button"
                            onClick={() => openChbCell(person, chbSingle.weather, chbSingle.suggestedExerciseId)}
                            title={tip}
                            className="w-full rounded-md px-1 py-1.5 text-xs leading-tight transition-transform hover:scale-[1.03] cursor-pointer"
                            style={{
                              backgroundColor: color + '14',
                              color,
                              border: `1px solid ${color}55`,
                            }}
                          >
                            <div className="font-medium">{formatVN(chbSingle.lastPassDate)}</div>
                            <div className="font-medium">HH: {formatVN(chbSingle.expiryDate)}</div>
                            <div className="text-[10px] opacity-80">GC CHB: {chbSingle.appliedDays} ngày</div>
                            <div className="mt-0.5 rounded-sm font-semibold" style={{ backgroundColor: color + '30' }}>
                              {badge}
                            </div>
                          </button>
                        );
                      })()
                    ) : (
                      <div className="grid grid-cols-2 gap-1">
                        {chbAll.map((c) => {
                          const color = statusColor(c.status, data.settings);
                          const info = explainChbDays(c.weather, person.levelId, data.chbConfig, data.levels);
                          const remainLabel =
                            c.status === 'none'
                              ? 'Chưa bay'
                              : (c.daysRemaining ?? 0) <= 0
                                ? `-${Math.abs(c.daysRemaining ?? 0)}d`
                                : `${c.daysRemaining}d`;
                          const tip = `CHB ${WEATHER_CONDITION_LABEL[c.weather]}\nBay gần nhất: ${formatVN(c.lastPassDate)} | Hết hạn: ${formatVN(c.expiryDate)}\nCông thức: ${info.formulaText}`;
                          return (
                            <button
                              key={c.weather}
                              type="button"
                              onClick={() => openChbCell(person, c.weather, c.suggestedExerciseId)}
                              title={tip}
                              className="rounded px-1.5 py-1 text-left transition-transform hover:scale-[1.04] cursor-pointer leading-tight"
                              style={{
                                backgroundColor: color + '16',
                                color,
                                border: `1px solid ${color}55`,
                              }}
                            >
                              <div className="flex items-center justify-between gap-1 text-[10px] font-semibold">
                                <span>{WEATHER_SHORT_LABEL[c.weather]}</span>
                                <span>{remainLabel}</span>
                              </div>
                              <div className="text-[9px] opacity-80">
                                {c.lastPassDate ? `HH ${formatVN(c.expiryDate).slice(0, 5)}` : `GC ${info.appliedDays}d`}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </td>

                  {statuses.map((s) => {
                    const ex = activeExercises.find((e) => e.id === s.exerciseId);
                    const lvInfo = ex ? explainEffectiveDays(ex, person.levelId, data.levels) : null;
                    const color = statusColor(s.status, data.settings);
                    const badge =
                      s.status === 'none' ? 'Chưa thực hiện'
                        : (s.daysRemaining ?? 0) <= 0
                          ? `Quá ${Math.abs(s.daysRemaining ?? 0)} ngày`
                          : `Còn ${s.daysRemaining} ngày`;
                    const cellTitle = lvInfo
                      ? `${statusTextOf(s)} · Giãn cách: ${lvInfo.formulaText}`
                      : statusTextOf(s);
                    return (
                      <td key={s.exerciseId} className="px-1.5 py-1.5 text-center">
                        <button
                          type="button"
                          onClick={() => openCell(person, s)}
                          title={cellTitle}
                          className="w-full rounded-md px-1 py-1.5 text-xs leading-tight transition-transform hover:scale-[1.03] focus:outline-none focus:ring-2 focus:ring-offset-1 cursor-pointer"
                          style={{
                            backgroundColor: color + '14',
                            color,
                            border: `1px solid ${color}55`,
                          }}
                        >
                          <div className="font-medium">{formatVN(s.lastPassDate)}</div>
                          <div className="font-medium">HH: {formatVN(s.expiryDate)}</div>
                          {lvInfo && (
                            <div className="text-[10px] opacity-80">
                              GC: {lvInfo.appliedDays} ngày
                            </div>
                          )}
                          <div className="mt-0.5 rounded-sm font-semibold" style={{ backgroundColor: color + '30' }}>
                            {badge}
                          </div>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
        {(['expired', 'warning', 'ok', 'none'] as StatusKey[]).map((k) => (
          <span key={k} className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: statusColor(k, data.settings) }} />
            {STATUS_LABEL[k]}
          </span>
        ))}
      </div>

      <QuickFlightDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        person={dialogPerson}
        initialExerciseId={dialogExercise}
        initialWeatherCondition={dialogWeather}
      />
    </div>
  );
}
