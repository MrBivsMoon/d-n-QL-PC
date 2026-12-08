import type {
  AbsenceReason,
  AppData,
  ChbConfig,
  Exercise,
  FlightLog,
  LogResult,
  Personnel,
  ProficiencyLevel,
  WeatherCondition,
} from './types';

export const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function todayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDate(s: string): number {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1).getTime();
}

/** Số ngày còn lại = ngày hết hạn - hôm nay (làm tròn theo ngày). */
export function daysLeft(expiry: string, today: string = todayStr()): number {
  return Math.round((parseDate(expiry) - parseDate(today)) / MS_PER_DAY);
}

export function addDays(dateStr: string, days: number): string {
  const t = parseDate(dateStr) + days * MS_PER_DAY;
  const d = new Date(t);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

export interface IntervalExplanation {
  mode: 'override' | 'formula';
  defaultDays: number;
  multiplier: number;
  offsetDays: number;
  appliedDays: number;
  levelName: string;
  formulaText: string;
}

/** Giải thích chi tiết công thức tính số ngày giãn cách áp dụng theo khoa mục và trình độ. */
export function explainEffectiveDays(
  exercise: Exercise,
  levelId: string,
  levels?: ProficiencyLevel[],
): IntervalExplanation {
  const lv = levels?.find((l) => l.id === levelId);
  const levelName = lv?.name ?? 'Chưa xếp trình độ';
  const multiplier =
    typeof lv?.intervalMultiplier === 'number' &&
    Number.isFinite(lv.intervalMultiplier) &&
    lv.intervalMultiplier > 0
      ? Math.round(lv.intervalMultiplier * 100) / 100
      : 1;
  const offsetDays =
    typeof lv?.intervalOffsetDays === 'number' && Number.isFinite(lv.intervalOffsetDays)
      ? Math.round(lv.intervalOffsetDays)
      : 0;

  const per = exercise.perLevel.find((p) => p.levelId === levelId);
  if (per && per.days > 0) {
    return {
      mode: 'override',
      defaultDays: exercise.defaultDays,
      multiplier,
      offsetDays,
      appliedDays: per.days,
      levelName,
      formulaText: `${per.days} ngày (quy định riêng của ${exercise.code} cho ${levelName})`,
    };
  }

  const scaled = Math.round(exercise.defaultDays * multiplier);
  const appliedDays = Math.max(1, scaled + offsetDays);
  const hasLevelRule = multiplier !== 1 || offsetDays !== 0;
  const offsetPart =
    offsetDays === 0 ? '' : offsetDays > 0 ? ` + ${offsetDays}` : ` - ${Math.abs(offsetDays)}`;
  const formulaText = hasLevelRule
    ? `${exercise.defaultDays} × ${multiplier}${offsetPart} = ${appliedDays} ngày (${levelName})`
    : `${appliedDays} ngày (mặc định khoa mục)`;

  return {
    mode: 'formula',
    defaultDays: exercise.defaultDays,
    multiplier,
    offsetDays,
    appliedDays,
    levelName,
    formulaText,
  };
}

/** Số ngày giãn cách áp dụng: ưu tiên cấu hình riêng khoa mục, sau đó áp dụng công thức theo trình độ. */
export function effectiveDays(
  exercise: Exercise,
  levelId: string,
  levels?: ProficiencyLevel[],
): number {
  return explainEffectiveDays(exercise, levelId, levels).appliedDays;
}

export type StatusKey = 'expired' | 'warning' | 'ok' | 'none';

export interface QualStatus {
  exerciseId: string;
  status: StatusKey;
  lastPassDate: string | null;
  lastLog: FlightLog | null;
  appliedDays: number | null;
  expiryDate: string | null;
  daysRemaining: number | null;
}

/** Tìm nhật ký Đạt gần nhất cho cặp (nhân sự - khoa mục). */
export function findLastPass(
  logs: FlightLog[],
  personnelId: string,
  exerciseId: string,
): FlightLog | null {
  let best: FlightLog | null = null;
  for (const log of logs) {
    if (log.personnelId !== personnelId || log.exerciseId !== exerciseId) continue;
    if (log.result !== 'pass') continue;
    if (!best || log.date > best.date) best = log;
  }
  return best;
}

/**
 * Trạng thái giãn cách cho một cặp (nhân sự - khoa mục):
 * - Đỏ: còn lại <= 0 ngày
 * - Vàng: 0 < còn lại <= ngưỡng vàng
 * - Xanh: còn lại > ngưỡng vàng
 * - Xám: chưa có nhật ký Đạt
 */
export function computeStatus(
  logs: FlightLog[],
  exercise: Exercise,
  person: Personnel,
  yellowDays: number,
  today: string = todayStr(),
  levels?: ProficiencyLevel[],
): QualStatus {
  const last = findLastPass(logs, person.id, exercise.id);
  const base: QualStatus = {
    exerciseId: exercise.id,
    status: 'none',
    lastPassDate: null,
    lastLog: last,
    appliedDays: null,
    expiryDate: null,
    daysRemaining: null,
  };
  if (!last) return base;
  const applied = effectiveDays(exercise, person.levelId, levels);
  const expiry = addDays(last.date, applied);
  const remain = daysLeft(expiry, today);
  const status: StatusKey = remain <= 0 ? 'expired' : remain <= yellowDays ? 'warning' : 'ok';
  return {
    ...base,
    status,
    lastPassDate: last.date,
    appliedDays: applied,
    expiryDate: expiry,
    daysRemaining: remain,
  };
}

/** Khoa mục áp dụng cho cá nhân: nếu có danh sách gán riêng thì dùng nó, ngược lại áp dụng tất cả khoa mục đang bật. */
export function exercisesForPerson(
  person: Personnel,
  exercises: Exercise[],
): Exercise[] {
  const active = exercises.filter((e) => e.active);
  if (!person.appliedExerciseIds || person.appliedExerciseIds.length === 0) return active;
  const ids = new Set(person.appliedExerciseIds);
  return active.filter((e) => ids.has(e.id));
}

/** Toàn bộ trạng thái của một nhân sự trên các khoa mục áp dụng của họ. */
export function computePersonnelStatuses(
  person: Personnel,
  exercises: Exercise[],
  logs: FlightLog[],
  yellowDays: number,
  today: string = todayStr(),
  levels?: ProficiencyLevel[],
): QualStatus[] {
  return exercisesForPerson(person, exercises).map((e) =>
    computeStatus(logs, e, person, yellowDays, today, levels));
}

/** Bản ghi nhật ký mới nhất (mọi kết quả) cho cặp nhân sự - khoa mục. */
export function findLatestLog(
  logs: FlightLog[],
  personnelId: string,
  exerciseId: string,
): FlightLog | null {
  let best: FlightLog | null = null;
  for (const log of logs) {
    if (log.personnelId !== personnelId || log.exerciseId !== exerciseId) continue;
    if (!best || log.date > best.date) best = log;
  }
  return best;
}

export const RESULT_LABEL: Record<LogResult, string> = {
  pass: 'Đạt',
  fail: 'Không đạt',
  recheck: 'Kiểm tra lại',
};

export const WORK_STATUS_LABEL: Record<Personnel['status'], string> = {
  active: 'Đang bay',
  paused: 'Tạm dừng bay',
  other: 'Khác',
};

export const STATUS_LABEL: Record<StatusKey, string> = {
  expired: 'Quá giãn cách / Hết hạn',
  warning: 'Sắp hết hạn',
  ok: 'Còn hạn / An toàn',
  none: 'Chưa thực hiện',
};

export const WEATHER_CONDITION_KEYS: WeatherCondition[] = [
  'day_simple',
  'day_complex',
  'night_simple',
  'night_complex',
];

export const WEATHER_CONDITION_LABEL: Record<WeatherCondition, string> = {
  day_simple: 'Ngày giản đơn',
  day_complex: 'Ngày phức tạp',
  night_simple: 'Đêm giản đơn',
  night_complex: 'Đêm phức tạp',
};

export const WEATHER_SHORT_LABEL: Record<WeatherCondition, string> = {
  day_simple: 'Ngày GĐ',
  day_complex: 'Ngày PT',
  night_simple: 'Đêm GĐ',
  night_complex: 'Đêm PT',
};

export const ABSENCE_REASON_KEYS: AbsenceReason[] = [
  'present',
  'study',
  'mission',
  'hospital',
  'leave',
  'sick',
  'other',
];

export const ABSENCE_ONLY_KEYS: Exclude<AbsenceReason, 'present'>[] = [
  'study',
  'mission',
  'hospital',
  'leave',
  'sick',
  'other',
];

export const ABSENCE_REASON_LABEL: Record<AbsenceReason, string> = {
  present: 'Có mặt tại đơn vị',
  study: 'Đi học',
  mission: 'Công tác',
  hospital: 'Đi viện',
  leave: 'Nghỉ phép',
  sick: 'Ốm',
  other: 'Lý do khác',
};

export function inferAbsenceReason(person: Personnel): AbsenceReason {
  if (person.absenceReason) return person.absenceReason;
  if (person.status === 'active') return 'present';
  const note = (person.statusNote ?? '').toLowerCase();
  if (note.includes('học') || note.includes('chuyển loại') || note.includes('đào tạo')) return 'study';
  if (note.includes('công tác') || note.includes('biệt phái')) return 'mission';
  if (note.includes('viện') || note.includes('nằm viện')) return 'hospital';
  if (note.includes('phép')) return 'leave';
  if (note.includes('ốm') || note.includes('điều trị') || note.includes('sức khỏe') || note.includes('bệnh')) return 'sick';
  return 'other';
}

export const DEFAULT_CHB_CONFIG: ChbConfig = {
  baseDaysByWeather: {
    day_simple: 90,
    day_complex: 60,
    night_simple: 60,
    night_complex: 45,
  },
  levelRules: [],
};

export function resolveChbConfig(cfg?: ChbConfig): ChbConfig {
  return {
    baseDaysByWeather: {
      day_simple:
        typeof cfg?.baseDaysByWeather?.day_simple === 'number' && cfg.baseDaysByWeather.day_simple > 0
          ? cfg.baseDaysByWeather.day_simple
          : DEFAULT_CHB_CONFIG.baseDaysByWeather.day_simple,
      day_complex:
        typeof cfg?.baseDaysByWeather?.day_complex === 'number' && cfg.baseDaysByWeather.day_complex > 0
          ? cfg.baseDaysByWeather.day_complex
          : DEFAULT_CHB_CONFIG.baseDaysByWeather.day_complex,
      night_simple:
        typeof cfg?.baseDaysByWeather?.night_simple === 'number' && cfg.baseDaysByWeather.night_simple > 0
          ? cfg.baseDaysByWeather.night_simple
          : DEFAULT_CHB_CONFIG.baseDaysByWeather.night_simple,
      night_complex:
        typeof cfg?.baseDaysByWeather?.night_complex === 'number' && cfg.baseDaysByWeather.night_complex > 0
          ? cfg.baseDaysByWeather.night_complex
          : DEFAULT_CHB_CONFIG.baseDaysByWeather.night_complex,
    },
    levelRules: Array.isArray(cfg?.levelRules) ? cfg.levelRules : [],
  };
}

export function isChbExercise(ex: Exercise): boolean {
  const grp = (ex.group ?? '').toLowerCase();
  const code = (ex.code ?? '').toUpperCase();
  return grp.includes('chỉ huy') || code.startsWith('CH');
}

export function isChbPersonnel(person: Personnel, data: AppData): boolean {
  const chbRoleIds = new Set(
    data.roles
      .filter((r) => r.id === 'r6' || r.name.toLowerCase().includes('chỉ huy bay'))
      .map((r) => r.id),
  );
  if (person.roleIds.some((id) => chbRoleIds.has(id))) return true;
  const chbExIds = new Set(data.exercises.filter(isChbExercise).map((e) => e.id));
  if ((person.appliedExerciseIds ?? []).some((id) => chbExIds.has(id))) return true;
  return data.logs.some((l) => l.personnelId === person.id && chbExIds.has(l.exerciseId));
}

export interface ChbIntervalExplanation {
  weather: WeatherCondition;
  baseDays: number;
  multiplier: number;
  offsetDays: number;
  appliedDays: number;
  levelName: string;
  formulaText: string;
}

export function explainChbDays(
  weather: WeatherCondition,
  levelId: string,
  chbConfig?: ChbConfig,
  levels?: ProficiencyLevel[],
): ChbIntervalExplanation {
  const cfg = resolveChbConfig(chbConfig);
  const baseDays = cfg.baseDaysByWeather[weather];
  const lv = levels?.find((l) => l.id === levelId);
  const levelName = lv?.name ?? 'Chưa xếp trình độ';
  const rule = cfg.levelRules.find((r) => r.levelId === levelId);
  const multiplier =
    typeof rule?.multiplier === 'number' && Number.isFinite(rule.multiplier) && rule.multiplier > 0
      ? Math.round(rule.multiplier * 100) / 100
      : 1;
  const offsetDays =
    typeof rule?.offsetDays === 'number' && Number.isFinite(rule.offsetDays)
      ? Math.round(rule.offsetDays)
      : 0;
  const appliedDays = Math.max(1, Math.round(baseDays * multiplier) + offsetDays);
  const offsetPart =
    offsetDays === 0 ? '' : offsetDays > 0 ? ` + ${offsetDays}` : ` - ${Math.abs(offsetDays)}`;
  const hasRule = multiplier !== 1 || offsetDays !== 0;
  const formulaText = hasRule
    ? `${baseDays} × ${multiplier}${offsetPart} = ${appliedDays} ngày (${levelName})`
    : `${appliedDays} ngày (mặc định ${WEATHER_SHORT_LABEL[weather]})`;

  return {
    weather,
    baseDays,
    multiplier,
    offsetDays,
    appliedDays,
    levelName,
    formulaText,
  };
}

export interface ChbWeatherStatus {
  weather: WeatherCondition;
  status: StatusKey;
  lastPassDate: string | null;
  lastLog: FlightLog | null;
  appliedDays: number;
  expiryDate: string | null;
  daysRemaining: number | null;
  formulaText: string;
  suggestedExerciseId: string | undefined;
}

export function computeChbWeatherStatus(
  logs: FlightLog[],
  exercises: Exercise[],
  person: Personnel,
  weather: WeatherCondition,
  yellowDays: number,
  chbConfig?: ChbConfig,
  levels?: ProficiencyLevel[],
  today: string = todayStr(),
): ChbWeatherStatus {
  const chbExercises = exercises.filter(isChbExercise);
  const chbMap = new Map(chbExercises.map((e) => [e.id, e]));
  const isNightTarget = weather === 'night_simple' || weather === 'night_complex';
  const activeChb = chbExercises.filter((e) => e.active);
  const suggested =
    activeChb.find((e) =>
      isNightTarget ? e.name.toLowerCase().includes('đêm') : !e.name.toLowerCase().includes('đêm'),
    ) ?? activeChb[0];

  let best: FlightLog | null = null;
  for (const log of logs) {
    if (log.personnelId !== person.id || log.result !== 'pass') continue;
    const ex = chbMap.get(log.exerciseId);
    if (!ex) continue;
    const logWeather: WeatherCondition =
      log.weatherCondition ??
      (ex.name.toLowerCase().includes('đêm') ? 'night_simple' : 'day_simple');
    if (logWeather !== weather) continue;
    if (!best || log.date > best.date) best = log;
  }

  const info = explainChbDays(weather, person.levelId, chbConfig, levels);
  if (!best) {
    return {
      weather,
      status: 'none',
      lastPassDate: null,
      lastLog: null,
      appliedDays: info.appliedDays,
      expiryDate: null,
      daysRemaining: null,
      formulaText: info.formulaText,
      suggestedExerciseId: suggested?.id,
    };
  }

  const expiry = addDays(best.date, info.appliedDays);
  const remain = daysLeft(expiry, today);
  const status: StatusKey = remain <= 0 ? 'expired' : remain <= yellowDays ? 'warning' : 'ok';

  return {
    weather,
    status,
    lastPassDate: best.date,
    lastLog: best,
    appliedDays: info.appliedDays,
    expiryDate: expiry,
    daysRemaining: remain,
    formulaText: info.formulaText,
    suggestedExerciseId: suggested?.id,
  };
}

export function computeAllChbWeatherStatuses(
  logs: FlightLog[],
  exercises: Exercise[],
  person: Personnel,
  yellowDays: number,
  chbConfig?: ChbConfig,
  levels?: ProficiencyLevel[],
  today: string = todayStr(),
): ChbWeatherStatus[] {
  return WEATHER_CONDITION_KEYS.map((w) =>
    computeChbWeatherStatus(logs, exercises, person, w, yellowDays, chbConfig, levels, today),
  );
}

export const DEFAULT_ANNUAL_TARGET_HOURS = 120;

export function roundHours(v: number): number {
  return Math.round(v * 10) / 10;
}

export interface FlightHoursSummary {
  baseHours: number;
  loggedTotalHours: number;
  totalHours: number;
  monthHours: number;
  monthFlights: number;
  yearHours: number;
  yearFlights: number;
  targetHours: number;
  progressPct: number;
  weatherYear: Record<WeatherCondition, number>;
  weatherTotal: Record<WeatherCondition, number>;
}

export function computeFlightHoursStats(
  person: Personnel,
  logs: FlightLog[],
  year: number = new Date().getFullYear(),
  month: number = new Date().getMonth() + 1,
): FlightHoursSummary {
  const baseRaw = person.baseHours ?? (Number(person.custom?.cf2) || 0);
  const baseHours = Number.isFinite(baseRaw) && baseRaw > 0 ? baseRaw : 0;
  const targetRaw = person.annualTargetHours;
  const targetHours =
    typeof targetRaw === 'number' && Number.isFinite(targetRaw) && targetRaw > 0
      ? targetRaw
      : DEFAULT_ANNUAL_TARGET_HOURS;

  const weatherYear: Record<WeatherCondition, number> = {
    day_simple: 0,
    day_complex: 0,
    night_simple: 0,
    night_complex: 0,
  };
  const weatherTotal: Record<WeatherCondition, number> = {
    day_simple: 0,
    day_complex: 0,
    night_simple: 0,
    night_complex: 0,
  };

  let loggedTotal = 0;
  let monthHours = 0;
  let monthFlights = 0;
  let yearHours = 0;
  let yearFlights = 0;
  const yearPrefix = `${year}-`;
  const monthPrefix = `${year}-${String(month).padStart(2, '0')}-`;

  for (const log of logs) {
    if (log.personnelId !== person.id) continue;
    const isMonth = log.date.startsWith(monthPrefix);
    const isYear = log.date.startsWith(yearPrefix);
    if (isMonth) monthFlights += 1;
    if (isYear) yearFlights += 1;

    const hrs = Number(log.flightHours ?? 0);
    if (!Number.isFinite(hrs) || hrs <= 0) continue;
    const wc: WeatherCondition = log.weatherCondition ?? 'day_simple';
    loggedTotal += hrs;
    weatherTotal[wc] += hrs;
    if (isMonth) {
      monthHours += hrs;
    }
    if (isYear) {
      yearHours += hrs;
      weatherYear[wc] += hrs;
    }
  }

  for (const key of WEATHER_CONDITION_KEYS) {
    weatherYear[key] = roundHours(weatherYear[key]);
    weatherTotal[key] = roundHours(weatherTotal[key]);
  }

  const totalHours = roundHours(baseHours + loggedTotal);
  const roundedMonth = roundHours(monthHours);
  const roundedYear = roundHours(yearHours);
  const progressPct = targetHours > 0 ? Math.round((roundedYear / targetHours) * 1000) / 10 : 0;

  return {
    baseHours: roundHours(baseHours),
    loggedTotalHours: roundHours(loggedTotal),
    totalHours,
    monthHours: roundedMonth,
    monthFlights,
    yearHours: roundedYear,
    yearFlights,
    targetHours: roundHours(targetHours),
    progressPct,
    weatherYear,
    weatherTotal,
  };
}

export function countStatuses(statuses: QualStatus[]) {
  let expired = 0;
  let warning = 0;
  let ok = 0;
  let none = 0;
  for (const s of statuses) {
    if (s.status === 'expired') expired += 1;
    else if (s.status === 'warning') warning += 1;
    else if (s.status === 'ok') ok += 1;
    else none += 1;
  }
  return { expired, warning, ok, none, total: statuses.length };
}

export function overallOf(statuses: QualStatus[]): StatusKey {
  let worst: StatusKey = 'none';
  const order: StatusKey[] = ['expired', 'warning', 'ok', 'none'];
  for (const s of statuses) {
    if (order.indexOf(s.status) < order.indexOf(worst)) worst = s.status;
  }
  return worst;
}

export function formatVN(dateStr: string | null): string {
  if (!dateStr) return '—';
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

export function statusTextOf(s: QualStatus): string {
  switch (s.status) {
    case 'none':
      return STATUS_LABEL.none;
    case 'expired':
      return `${STATUS_LABEL.expired} (hết ${Math.abs(s.daysRemaining ?? 0)} ngày)`;
    case 'warning':
      return `${STATUS_LABEL.warning} (còn ${s.daysRemaining} ngày)`;
    default:
      return `${STATUS_LABEL.ok} (còn ${s.daysRemaining} ngày)`;
  }
}

export function summaryTextOf(data: AppData, person: Personnel): string {
  const list = computePersonnelStatuses(
    person,
    data.exercises,
    data.logs,
    data.settings.yellowDays,
    todayStr(),
    data.levels,
  );
  const c = countStatuses(list);
  return `${c.expired} đỏ, ${c.warning} vàng, ${c.ok} xanh, ${c.none} chưa bay`;
}
