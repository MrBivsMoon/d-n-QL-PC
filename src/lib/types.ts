export type FieldKind = 'text' | 'number' | 'date' | 'select';

export interface CustomFieldDef {
  id: string;
  name: string;
  kind: FieldKind;
  options: string[];
}

export interface SystemSettings {
  yellowDays: number;
  redColor: string;
  yellowColor: string;
  greenColor: string;
  grayColor: string;
  showAlertBanner: boolean;
  alertSound: boolean;
}

export interface DictItem {
  id: string;
  name: string;
  note?: string;
  active: boolean;
}

export interface AircraftType {
  id: string;
  name: string;
  active: boolean;
}

export interface ProficiencyLevel {
  id: string;
  name: string;
  rank: number;
  active: boolean;
  /** Hệ số nhân giãn cách mặc định theo trình độ (VD: 1.5 = tăng 50%; mặc định 1) */
  intervalMultiplier?: number;
  /** Số ngày cộng/trừ thêm theo trình độ (VD: +15 hoặc -5; mặc định 0) */
  intervalOffsetDays?: number;
}

export interface RoleItem {
  id: string;
  name: string;
  active: boolean;
}

export interface UnitItem {
  id: string;
  name: string;
  active: boolean;
}

export interface ExercisePerLevel {
  levelId: string;
  days: number;
}

export interface Exercise {
  id: string;
  code: string;
  name: string;
  group: string;
  defaultDays: number;
  perLevel: ExercisePerLevel[];
  active: boolean;
}

export type WorkStatus = 'active' | 'paused' | 'other';

export type AbsenceReason =
  | 'present'
  | 'study'
  | 'mission'
  | 'hospital'
  | 'leave'
  | 'sick'
  | 'other';

export type WeatherCondition =
  | 'day_simple'
  | 'day_complex'
  | 'night_simple'
  | 'night_complex';

export interface Personnel {
  id: string;
  code: string;
  fullName: string;
  birthYear: number;
  rank: string;
  unitId: string;
  roleIds: string[];
  aircraftTypeId: string;
  levelId: string;
  status: WorkStatus;
  statusNote: string;
  /** Lý do vắng mặt / có mặt tại đơn vị */
  absenceReason?: AbsenceReason;
  custom: Record<string, string>;
  /** Danh sách khoa mục áp dụng cho cá nhân; rỗng = áp dụng tất cả khoa mục đang kích hoạt */
  appliedExerciseIds: string[];
  /** Giờ bay tích lũy ban đầu (trước khi ghi nhận trên phần mềm) */
  baseHours?: number;
  /** Chỉ tiêu giờ bay trong năm (giờ) */
  annualTargetHours?: number;
}

export type LogResult = 'pass' | 'fail' | 'recheck';

export interface FlightLog {
  id: string;
  personnelId: string;
  exerciseId: string;
  date: string;
  result: LogResult;
  aircraftTypeId: string;
  note: string;
  /** Số giờ bay của lượt/chuyến bay */
  flightHours?: number;
  /** Điều kiện khí tượng */
  weatherCondition?: WeatherCondition;
}

export type FlightSessionType = 'training' | 'mission' | 'night' | 'mixed';

export interface FlightSession {
  id: string;
  date: string; // YYYY-MM-DD
  type: FlightSessionType;
  title: string;
  unitId: string;
  note: string;
}

export type DashboardColumnSource =
  | 'builtin_totalHours'
  | 'builtin_yearHours'
  | 'builtin_day_simple'
  | 'builtin_day_complex'
  | 'builtin_night_simple'
  | 'builtin_night_complex'
  | 'builtin_annualTarget'
  | 'builtin_progressPct'
  | 'auto_monthHours'
  | 'auto_yearFlights'
  | 'auto_level'
  | 'auto_aircraft'
  | 'auto_expiredCount'
  | 'custom_field'
  | 'manual_number'
  | 'manual_text';

export interface DashboardColumnDef {
  id: string;
  label: string;
  source: DashboardColumnSource;
  visible: boolean;
  unitSuffix?: string;
  customFieldId?: string;
}

export interface ChbLevelRule {
  levelId: string;
  multiplier: number;
  offsetDays: number;
}

export interface ChbConfig {
  baseDaysByWeather: Record<WeatherCondition, number>;
  levelRules: ChbLevelRule[];
}

export interface LessonColumnDef {
  id: string;
  label: string;
  kind: 'text' | 'number';
  unitSuffix?: string;
  visible: boolean;
}

export interface FlightLessonRow {
  id: string;
  /** Mã loại máy bay (liên kết với từng bảng riêng biệt) */
  aircraftTypeId?: string;
  /** Tên các bài bay */
  name: string;
  /** Số hiệu bài bay */
  lessonNumber: string;
  /** Ký hiệu bài bay */
  symbol: string;
  /** Thời gian của từng bài */
  duration: string;
  /** Giá trị các cột tùy chỉnh do người dùng thêm */
  custom: Record<string, string>;
}

export interface LessonTableConfig {
  aircraftTypeId: string;
  /** Tên bảng hiển thị tùy chỉnh */
  title?: string;
  /** Tên giáo trình áp dụng cho loại máy bay */
  syllabusName?: string;
  /** Màu nhận diện bảng (hex, VD: #0284c7) */
  color: string;
  /** Hiển thị hay ẩn bảng */
  visible?: boolean;
  /** Danh sách cột tùy chỉnh riêng cho loại máy bay này */
  columns?: LessonColumnDef[];
}

export type TrainingDocCategory =
  | 'syllabus'
  | 'regulation'
  | 'intensity'
  | 'flight_line'
  | 'guide'
  | 'other';

export interface RegulationRulePreset {
  yellowDays?: number;
  dayDefaultDays?: number;
  nightDefaultDays?: number;
  specialDefaultDays?: number;
  chbBaseDaysByWeather?: Partial<Record<WeatherCondition, number>>;
  intensityMaxFlightsWeek?: number;
  intensityMaxHoursMonth?: number;
  flightLinePattern?: string;
}

export interface TrainingDocument {
  id: string;
  title: string;
  category: TrainingDocCategory;
  syllabus: string;
  effectiveDate: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  externalUrl: string;
  summary: string;
  rulePreset?: RegulationRulePreset;
  createdAt: string;
}

export interface TrainingRegConfig {
  activeDocId?: string;
  activeRegulationName: string;
  intensityMaxFlightsWeek: number;
  intensityMaxHoursMonth: number;
  flightLinePattern: string;
  notes: string;
}

export interface AppData {
  version: number;
  units: UnitItem[];
  roles: RoleItem[];
  aircraftTypes: AircraftType[];
  levels: ProficiencyLevel[];
  customFields: CustomFieldDef[];
  exercises: Exercise[];
  personnel: Personnel[];
  logs: FlightLog[];
  settings: SystemSettings;
  flightSessions?: FlightSession[];
  dashboardColumns?: DashboardColumnDef[];
  chbConfig?: ChbConfig;
  lessonColumns?: LessonColumnDef[];
  lessonRows?: FlightLessonRow[];
  lessonTableConfigs?: LessonTableConfig[];
  trainingDocuments?: TrainingDocument[];
  trainingRegConfig?: TrainingRegConfig;
}
