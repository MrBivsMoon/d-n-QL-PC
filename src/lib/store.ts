import { useSyncExternalStore } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import { todayStr } from './qualification';
import { defaultData, uid } from './seed';
import type { AppData, FlightLog, FlightSession, Personnel } from './types';

const STORAGE_KEY = 'qlgncb-data-v1';

export interface SyncState {
  user: User | null;
  authReady: boolean;
  cloudHasData: boolean;
  hasPendingWrites: boolean;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  syncError: string | null;
  fatalError: Error | null;
}

let syncState: SyncState = {
  user: null,
  authReady: false,
  cloudHasData: false,
  hasPendingWrites: false,
  isSyncing: false,
  lastSyncedAt: null,
  syncError: null,
  fatalError: null,
};

let current: AppData = load();
const listeners = new Set<() => void>();
const syncListeners = new Set<() => void>();

let unsubConfig: Unsubscribe | null = null;
let unsubPersonnel: Unsubscribe | null = null;
let unsubLogs: Unsubscribe | null = null;
let unsubSessions: Unsubscribe | null = null;
let configDebounceTimer: ReturnType<typeof setTimeout> | null = null;
let activeUid: string | null = null;
let isApplyingRemote = false;

function notifyData() {
  listeners.forEach((l) => l());
}

function notifySync(patch?: Partial<SyncState>) {
  if (patch) {
    syncState = { ...syncState, ...patch };
  }
  syncListeners.forEach((l) => l());
}

function isNetworkOfflineError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes('offline') ||
    msg.includes('unavailable') ||
    msg.includes('network') ||
    msg.includes('failed to get document')
  );
}

function reportFirestoreError(err: unknown, op: OperationType, path: string | null) {
  if (isNetworkOfflineError(err)) {
    notifySync({ syncError: null, hasPendingWrites: true });
    return;
  }
  try {
    handleFirestoreError(err, op, path);
  } catch (wrapped) {
    const wrappedErr = wrapped instanceof Error ? wrapped : new Error(String(wrapped));
    notifySync({
      syncError: wrappedErr.message,
      fatalError: wrappedErr.message.toLowerCase().includes('permission') ? wrappedErr : syncState.fatalError,
    });
  }
}

function load(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppData;
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.personnel)) {
        return { ...defaultData(), ...parsed, settings: { ...defaultData().settings, ...parsed.settings } };
      }
    }
  } catch {
    // dữ liệu hỏng -> dùng mặc định
  }
  const fresh = defaultData();
  persist(fresh);
  return fresh;
}

function persist(data: AppData) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // bỏ qua lỗi lưu (private mode...)
  }
}

function sanitizeId(raw: string | undefined): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  return cleaned.length >= 1 ? cleaned : uid();
}

function toConfigDoc(data: AppData, ownerId: string) {
  const fallback = defaultData();
  return {
    ownerId,
    version: typeof data.version === 'number' && data.version >= 1 ? Math.min(100, data.version) : 1,
    units: (data.units ?? []).slice(0, 100),
    roles: (data.roles ?? []).slice(0, 100),
    aircraftTypes: (data.aircraftTypes ?? []).slice(0, 100),
    levels: (data.levels ?? []).slice(0, 100).map((lv) => ({
      id: String(lv.id ?? ''),
      name: String(lv.name ?? ''),
      rank: Number(lv.rank ?? 0) || 0,
      active: Boolean(lv.active ?? true),
      ...(typeof lv.intervalMultiplier === 'number' && Number.isFinite(lv.intervalMultiplier)
        ? { intervalMultiplier: Math.max(0.1, Math.min(10, Math.round(lv.intervalMultiplier * 100) / 100)) }
        : {}),
      ...(typeof lv.intervalOffsetDays === 'number' && Number.isFinite(lv.intervalOffsetDays)
        ? { intervalOffsetDays: Math.max(-365, Math.min(365, Math.round(lv.intervalOffsetDays))) }
        : {}),
    })),
    customFields: (data.customFields ?? []).slice(0, 100),
    exercises: (data.exercises ?? []).slice(0, 300),
    settings: {
      yellowDays: Math.max(0, Math.min(3650, Number(data.settings?.yellowDays ?? fallback.settings.yellowDays) || 0)),
      redColor: String(data.settings?.redColor || fallback.settings.redColor).slice(0, 32),
      yellowColor: String(data.settings?.yellowColor || fallback.settings.yellowColor).slice(0, 32),
      greenColor: String(data.settings?.greenColor || fallback.settings.greenColor).slice(0, 32),
      grayColor: String(data.settings?.grayColor || fallback.settings.grayColor).slice(0, 32),
      showAlertBanner: Boolean(data.settings?.showAlertBanner ?? true),
      alertSound: Boolean(data.settings?.alertSound ?? false),
    },
    ...(Array.isArray(data.dashboardColumns)
      ? {
          dashboardColumns: data.dashboardColumns.slice(0, 40).map((col) => ({
            id: String(col.id ?? '').slice(0, 64),
            label: String(col.label ?? '').slice(0, 80),
            source: col.source,
            visible: Boolean(col.visible),
            ...(col.unitSuffix ? { unitSuffix: String(col.unitSuffix).slice(0, 20) } : {}),
            ...(col.customFieldId ? { customFieldId: String(col.customFieldId).slice(0, 64) } : {}),
          })),
        }
      : {}),
    ...(data.chbConfig
      ? {
          chbConfig: {
            baseDaysByWeather: {
              day_simple: Math.max(1, Math.min(3650, Math.round(Number(data.chbConfig.baseDaysByWeather?.day_simple) || 90))),
              day_complex: Math.max(1, Math.min(3650, Math.round(Number(data.chbConfig.baseDaysByWeather?.day_complex) || 60))),
              night_simple: Math.max(1, Math.min(3650, Math.round(Number(data.chbConfig.baseDaysByWeather?.night_simple) || 60))),
              night_complex: Math.max(1, Math.min(3650, Math.round(Number(data.chbConfig.baseDaysByWeather?.night_complex) || 45))),
            },
            levelRules: (data.chbConfig.levelRules ?? []).slice(0, 100).map((r) => ({
              levelId: String(r.levelId ?? '').slice(0, 128),
              multiplier:
                typeof r.multiplier === 'number' && Number.isFinite(r.multiplier) && r.multiplier > 0
                  ? Math.max(0.1, Math.min(10, Math.round(r.multiplier * 100) / 100))
                  : 1,
              offsetDays:
                typeof r.offsetDays === 'number' && Number.isFinite(r.offsetDays)
                  ? Math.max(-365, Math.min(365, Math.round(r.offsetDays)))
                  : 0,
            })),
          },
        }
      : {}),
    ...(Array.isArray(data.lessonColumns)
      ? {
          lessonColumns: data.lessonColumns.slice(0, 40).map((c) => ({
            id: String(c.id ?? '').slice(0, 64),
            label: String(c.label ?? '').slice(0, 80),
            kind: c.kind === 'number' ? 'number' : 'text',
            ...(c.unitSuffix ? { unitSuffix: String(c.unitSuffix).slice(0, 20) } : {}),
            visible: Boolean(c.visible ?? true),
          })),
        }
      : {}),
    ...(Array.isArray(data.lessonRows)
      ? {
          lessonRows: data.lessonRows.slice(0, 300).map((r) => ({
            id: sanitizeId(r.id),
            ...(r.aircraftTypeId ? { aircraftTypeId: String(r.aircraftTypeId).slice(0, 128) } : {}),
            name: String(r.name ?? '').slice(0, 200),
            lessonNumber: String(r.lessonNumber ?? '').slice(0, 64),
            symbol: String(r.symbol ?? '').slice(0, 64),
            duration: String(r.duration ?? '').slice(0, 64),
            custom: Object.fromEntries(
              Object.entries(r.custom ?? {})
                .slice(0, 40)
                .map(([k, v]) => [String(k).slice(0, 64), String(v ?? '').slice(0, 300)]),
            ),
          })),
        }
      : {}),
    ...(Array.isArray(data.lessonTableConfigs)
      ? {
          lessonTableConfigs: data.lessonTableConfigs.slice(0, 50).map((tc) => ({
            aircraftTypeId: String(tc.aircraftTypeId ?? '').slice(0, 128),
            ...(tc.title ? { title: String(tc.title).slice(0, 120) } : {}),
            ...(tc.syllabusName ? { syllabusName: String(tc.syllabusName).slice(0, 160) } : {}),
            color: String(tc.color || '#0284c7').slice(0, 32),
            visible: Boolean(tc.visible ?? true),
            ...(Array.isArray(tc.columns)
              ? {
                  columns: tc.columns.slice(0, 40).map((c) => ({
                    id: String(c.id ?? '').slice(0, 64),
                    label: String(c.label ?? '').slice(0, 80),
                    kind: c.kind === 'number' ? 'number' : 'text',
                    ...(c.unitSuffix ? { unitSuffix: String(c.unitSuffix).slice(0, 20) } : {}),
                    visible: Boolean(c.visible ?? true),
                  })),
                }
              : {}),
          })),
        }
      : {}),
    ...(Array.isArray(data.trainingDocuments)
      ? {
          trainingDocuments: data.trainingDocuments.slice(0, 100).map((docItem) => {
            const p = docItem.rulePreset;
            const cleanChb =
              p?.chbBaseDaysByWeather && typeof p.chbBaseDaysByWeather === 'object'
                ? Object.fromEntries(
                    Object.entries(p.chbBaseDaysByWeather).filter(
                      ([, v]) => typeof v === 'number' && Number.isFinite(v) && v >= 1,
                    ),
                  )
                : undefined;
            const cleanPreset = p
              ? {
                  ...(typeof p.yellowDays === 'number' && Number.isFinite(p.yellowDays)
                    ? { yellowDays: Math.max(0, Math.min(365, Math.round(p.yellowDays))) }
                    : {}),
                  ...(typeof p.dayDefaultDays === 'number' && Number.isFinite(p.dayDefaultDays)
                    ? { dayDefaultDays: Math.max(1, Math.min(3650, Math.round(p.dayDefaultDays))) }
                    : {}),
                  ...(typeof p.nightDefaultDays === 'number' && Number.isFinite(p.nightDefaultDays)
                    ? { nightDefaultDays: Math.max(1, Math.min(3650, Math.round(p.nightDefaultDays))) }
                    : {}),
                  ...(typeof p.specialDefaultDays === 'number' && Number.isFinite(p.specialDefaultDays)
                    ? { specialDefaultDays: Math.max(1, Math.min(3650, Math.round(p.specialDefaultDays))) }
                    : {}),
                  ...(cleanChb && Object.keys(cleanChb).length > 0 ? { chbBaseDaysByWeather: cleanChb } : {}),
                  ...(typeof p.intensityMaxFlightsWeek === 'number' && Number.isFinite(p.intensityMaxFlightsWeek)
                    ? { intensityMaxFlightsWeek: Math.max(0, Math.min(100, Math.round(p.intensityMaxFlightsWeek))) }
                    : {}),
                  ...(typeof p.intensityMaxHoursMonth === 'number' && Number.isFinite(p.intensityMaxHoursMonth)
                    ? { intensityMaxHoursMonth: Math.max(0, Math.min(1000, Math.round(p.intensityMaxHoursMonth * 10) / 10)) }
                    : {}),
                  ...(p.flightLinePattern ? { flightLinePattern: String(p.flightLinePattern).slice(0, 200) } : {}),
                }
              : undefined;
            return {
              id: sanitizeId(docItem.id),
              title: String(docItem.title ?? '').slice(0, 200),
              category: docItem.category ?? 'other',
              syllabus: String(docItem.syllabus ?? '').slice(0, 120),
              effectiveDate: String(docItem.effectiveDate ?? '').slice(0, 20),
              fileName: String(docItem.fileName ?? '').slice(0, 200),
              fileSize: Math.max(0, Number(docItem.fileSize) || 0),
              mimeType: String(docItem.mimeType ?? '').slice(0, 120),
              externalUrl: String(docItem.externalUrl ?? '').slice(0, 500),
              summary: String(docItem.summary ?? '').slice(0, 1000),
              ...(cleanPreset && Object.keys(cleanPreset).length > 0 ? { rulePreset: cleanPreset } : {}),
              createdAt: String(docItem.createdAt ?? todayStr()).slice(0, 20),
            };
          }),
        }
      : {}),
    ...(data.trainingRegConfig
      ? {
          trainingRegConfig: {
            ...(data.trainingRegConfig.activeDocId
              ? { activeDocId: String(data.trainingRegConfig.activeDocId).slice(0, 128) }
              : {}),
            activeRegulationName: String(data.trainingRegConfig.activeRegulationName ?? '').slice(0, 200),
            intensityMaxFlightsWeek: Math.max(0, Math.min(100, Math.round(Number(data.trainingRegConfig.intensityMaxFlightsWeek) || 0))),
            intensityMaxHoursMonth: Math.max(0, Math.min(1000, Math.round((Number(data.trainingRegConfig.intensityMaxHoursMonth) || 0) * 10) / 10)),
            flightLinePattern: String(data.trainingRegConfig.flightLinePattern ?? '').slice(0, 200),
            notes: String(data.trainingRegConfig.notes ?? '').slice(0, 500),
          },
        }
      : {}),
    updatedAt: serverTimestamp(),
  };
}

function toPersonnelDoc(p: Personnel, ownerId: string) {
  const id = sanitizeId(p.id);
  const birth = Number(p.birthYear);
  const baseHrs = Number(p.baseHours);
  const targetHrs = Number(p.annualTargetHours);
  const customEntries = Object.entries(p.custom ?? {})
    .slice(0, 50)
    .map(([k, v]) => [String(k).slice(0, 64), String(v ?? '').slice(0, 500)]);
  return {
    ownerId,
    id,
    code: (String(p.code ?? '').trim() || 'PC').slice(0, 64),
    fullName: (String(p.fullName ?? '').trim() || 'Chưa rõ').slice(0, 128),
    birthYear: Number.isFinite(birth) ? Math.max(0, Math.min(2100, Math.round(birth))) : 0,
    rank: String(p.rank ?? '').slice(0, 64),
    unitId: String(p.unitId ?? '').slice(0, 128),
    roleIds: (p.roleIds ?? []).slice(0, 30).map((r) => String(r).slice(0, 128)),
    aircraftTypeId: String(p.aircraftTypeId ?? '').slice(0, 128),
    levelId: String(p.levelId ?? '').slice(0, 128),
    status: p.status === 'paused' || p.status === 'other' ? p.status : 'active',
    statusNote: String(p.statusNote ?? '').slice(0, 500),
    ...(p.absenceReason &&
    ['present', 'study', 'mission', 'hospital', 'leave', 'sick', 'other'].includes(p.absenceReason)
      ? { absenceReason: p.absenceReason }
      : {}),
    custom: Object.fromEntries(customEntries),
    appliedExerciseIds: (p.appliedExerciseIds ?? []).slice(0, 300).map((e) => String(e).slice(0, 128)),
    ...(Number.isFinite(baseHrs) && baseHrs >= 0
      ? { baseHours: Math.min(100000, Math.round(baseHrs * 10) / 10) }
      : {}),
    ...(Number.isFinite(targetHrs) && targetHrs >= 0
      ? { annualTargetHours: Math.min(5000, Math.round(targetHrs * 10) / 10) }
      : {}),
    updatedAt: serverTimestamp(),
  };
}

function toLogDoc(l: FlightLog, ownerId: string) {
  const id = sanitizeId(l.id);
  const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(String(l.date ?? '')) ? String(l.date) : todayStr();
  const hrs = Number(l.flightHours);
  const wc =
    l.weatherCondition === 'day_simple' ||
    l.weatherCondition === 'day_complex' ||
    l.weatherCondition === 'night_simple' ||
    l.weatherCondition === 'night_complex'
      ? l.weatherCondition
      : undefined;
  return {
    ownerId,
    id,
    personnelId: sanitizeId(l.personnelId),
    exerciseId: sanitizeId(l.exerciseId),
    date: dateStr,
    result: l.result === 'fail' || l.result === 'recheck' ? l.result : 'pass',
    aircraftTypeId: String(l.aircraftTypeId ?? '').slice(0, 128),
    note: String(l.note ?? '').slice(0, 500),
    ...(Number.isFinite(hrs) && hrs >= 0
      ? { flightHours: Math.min(100, Math.round(hrs * 10) / 10) }
      : {}),
    ...(wc ? { weatherCondition: wc } : {}),
    updatedAt: serverTimestamp(),
  };
}

function toSessionDoc(s: FlightSession, ownerId: string) {
  const id = sanitizeId(s.id);
  const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(String(s.date ?? '')) ? String(s.date) : todayStr();
  const validType: FlightSession['type'] =
    s.type === 'mission' || s.type === 'night' || s.type === 'mixed' ? s.type : 'training';
  const defaultTitle =
    validType === 'mission'
      ? 'Ban bay nhiệm vụ'
      : validType === 'night'
        ? 'Ban bay đêm'
        : validType === 'mixed'
          ? 'Ban bay huấn luyện & nhiệm vụ'
          : 'Ban bay huấn luyện';
  const titleClean = String(s.title ?? '').trim().slice(0, 160) || defaultTitle;
  return {
    ownerId,
    id,
    date: dateStr,
    type: validType,
    title: titleClean,
    unitId: String(s.unitId ?? '').slice(0, 128),
    note: String(s.note ?? '').slice(0, 500),
    updatedAt: serverTimestamp(),
  };
}

function detachListeners() {
  if (unsubConfig) {
    unsubConfig();
    unsubConfig = null;
  }
  if (unsubPersonnel) {
    unsubPersonnel();
    unsubPersonnel = null;
  }
  if (unsubLogs) {
    unsubLogs();
    unsubLogs = null;
  }
  if (unsubSessions) {
    unsubSessions();
    unsubSessions = null;
  }
  if (configDebounceTimer) {
    clearTimeout(configDebounceTimer);
    configDebounceTimer = null;
  }
}

function stripFirestoreMeta<T extends Record<string, unknown>>(raw: T): T {
  const copy = { ...raw };
  delete copy.ownerId;
  delete copy.updatedAt;
  return copy;
}

function attachWorkspaceListeners(userId: string) {
  detachListeners();
  let configPending = false;
  let personnelPending = false;
  let logsPending = false;
  let sessionsPending = false;

  const updateMeta = () => {
    const pending = configPending || personnelPending || logsPending || sessionsPending;
    notifySync({
      cloudHasData: true,
      hasPendingWrites: pending,
      isSyncing: false,
      lastSyncedAt: pending ? syncState.lastSyncedAt : new Date().toLocaleTimeString('vi-VN'),
      syncError: null,
    });
  };

  const configRef = doc(db, 'users', userId, 'config', 'main');
  unsubConfig = onSnapshot(
    configRef,
    { includeMetadataChanges: true },
    (snap) => {
      configPending = snap.metadata.hasPendingWrites;
      if (snap.exists()) {
        const raw = stripFirestoreMeta(snap.data() as Record<string, unknown>);
        const fallback = defaultData();
        isApplyingRemote = true;
        current = {
          ...current,
          version: typeof raw.version === 'number' ? raw.version : fallback.version,
          units: Array.isArray(raw.units) ? (raw.units as AppData['units']) : current.units,
          roles: Array.isArray(raw.roles) ? (raw.roles as AppData['roles']) : current.roles,
          aircraftTypes: Array.isArray(raw.aircraftTypes) ? (raw.aircraftTypes as AppData['aircraftTypes']) : current.aircraftTypes,
          levels: Array.isArray(raw.levels) ? (raw.levels as AppData['levels']) : current.levels,
          customFields: Array.isArray(raw.customFields) ? (raw.customFields as AppData['customFields']) : current.customFields,
          exercises: Array.isArray(raw.exercises) ? (raw.exercises as AppData['exercises']) : current.exercises,
          dashboardColumns: Array.isArray(raw.dashboardColumns)
            ? (raw.dashboardColumns as AppData['dashboardColumns'])
            : current.dashboardColumns,
          chbConfig: raw.chbConfig && typeof raw.chbConfig === 'object'
            ? (raw.chbConfig as AppData['chbConfig'])
            : current.chbConfig,
          lessonColumns: Array.isArray(raw.lessonColumns)
            ? (raw.lessonColumns as AppData['lessonColumns'])
            : current.lessonColumns,
          lessonRows: Array.isArray(raw.lessonRows)
            ? (raw.lessonRows as AppData['lessonRows'])
            : current.lessonRows,
          lessonTableConfigs: Array.isArray(raw.lessonTableConfigs)
            ? (raw.lessonTableConfigs as AppData['lessonTableConfigs'])
            : current.lessonTableConfigs,
          trainingDocuments: Array.isArray(raw.trainingDocuments)
            ? (raw.trainingDocuments as AppData['trainingDocuments'])
            : current.trainingDocuments,
          trainingRegConfig: raw.trainingRegConfig && typeof raw.trainingRegConfig === 'object'
            ? (raw.trainingRegConfig as AppData['trainingRegConfig'])
            : current.trainingRegConfig,
          settings: raw.settings && typeof raw.settings === 'object'
            ? { ...fallback.settings, ...(raw.settings as AppData['settings']) }
            : current.settings,
        };
        persist(current);
        notifyData();
        isApplyingRemote = false;
      }
      updateMeta();
    },
    (error) => reportFirestoreError(error, OperationType.GET, `users/${userId}/config/main`),
  );

  const personnelQ = query(
    collection(db, 'users', userId, 'personnel'),
    where('ownerId', '==', userId),
    limit(500),
  );
  unsubPersonnel = onSnapshot(
    personnelQ,
    { includeMetadataChanges: true },
    (snap) => {
      personnelPending = snap.metadata.hasPendingWrites;
      const list = snap.docs.map((d) => stripFirestoreMeta(d.data() as Record<string, unknown>) as unknown as Personnel);
      isApplyingRemote = true;
      current = { ...current, personnel: list };
      persist(current);
      notifyData();
      isApplyingRemote = false;
      updateMeta();
    },
    (error) => reportFirestoreError(error, OperationType.LIST, `users/${userId}/personnel`),
  );

  const logsQ = query(
    collection(db, 'users', userId, 'logs'),
    where('ownerId', '==', userId),
    limit(2000),
  );
  unsubLogs = onSnapshot(
    logsQ,
    { includeMetadataChanges: true },
    (snap) => {
      logsPending = snap.metadata.hasPendingWrites;
      const list = snap.docs.map((d) => stripFirestoreMeta(d.data() as Record<string, unknown>) as unknown as FlightLog);
      isApplyingRemote = true;
      current = { ...current, logs: list };
      persist(current);
      notifyData();
      isApplyingRemote = false;
      updateMeta();
    },
    (error) => reportFirestoreError(error, OperationType.LIST, `users/${userId}/logs`),
  );

  const sessionsQ = query(
    collection(db, 'users', userId, 'sessions'),
    where('ownerId', '==', userId),
    limit(1000),
  );
  unsubSessions = onSnapshot(
    sessionsQ,
    { includeMetadataChanges: true },
    (snap) => {
      sessionsPending = snap.metadata.hasPendingWrites;
      const list = snap.docs.map((d) => stripFirestoreMeta(d.data() as Record<string, unknown>) as unknown as FlightSession);
      isApplyingRemote = true;
      current = { ...current, flightSessions: list };
      persist(current);
      notifyData();
      isApplyingRemote = false;
      updateMeta();
    },
    (error) => reportFirestoreError(error, OperationType.LIST, `users/${userId}/sessions`),
  );
}

async function initUserSync(user: User | null) {
  detachListeners();
  if (!user || !user.emailVerified) {
    activeUid = null;
    notifySync({
      user,
      authReady: true,
      cloudHasData: false,
      hasPendingWrites: false,
      isSyncing: false,
    });
    return;
  }

  activeUid = user.uid;
  notifySync({ user, authReady: true, isSyncing: true, syncError: null });

  const wsPath = `users/${user.uid}`;
  try {
    const wsSnap = await getDoc(doc(db, 'users', user.uid));
    if (activeUid !== user.uid) return;
    if (wsSnap.exists()) {
      attachWorkspaceListeners(user.uid);
    } else {
      notifySync({
        cloudHasData: false,
        isSyncing: false,
      });
    }
  } catch (err) {
    if (activeUid !== user.uid) return;
    if (isNetworkOfflineError(err)) {
      // Offline when opening app before cache populated: keep localStorage usable, retry when online
      notifySync({ isSyncing: false, syncError: null });
    } else {
      notifySync({ isSyncing: false });
      reportFirestoreError(err, OperationType.GET, wsPath);
    }
  }
}

onAuthStateChanged(auth, (user) => {
  void initUserSync(user);
});

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    if (syncState.user && syncState.user.emailVerified && !syncState.cloudHasData) {
      void initUserSync(syncState.user);
    }
  });
}

function configChanged(prev: AppData, next: AppData): boolean {
  return (
    prev.version !== next.version ||
    prev.units !== next.units ||
    prev.roles !== next.roles ||
    prev.aircraftTypes !== next.aircraftTypes ||
    prev.levels !== next.levels ||
    prev.customFields !== next.customFields ||
    prev.exercises !== next.exercises ||
    prev.dashboardColumns !== next.dashboardColumns ||
    prev.chbConfig !== next.chbConfig ||
    prev.lessonColumns !== next.lessonColumns ||
    prev.lessonRows !== next.lessonRows ||
    prev.lessonTableConfigs !== next.lessonTableConfigs ||
    prev.trainingDocuments !== next.trainingDocuments ||
    prev.trainingRegConfig !== next.trainingRegConfig ||
    prev.settings !== next.settings
  );
}

function scheduleConfigSync(userId: string, data: AppData) {
  if (configDebounceTimer) clearTimeout(configDebounceTimer);
  notifySync({ hasPendingWrites: true });
  configDebounceTimer = setTimeout(() => {
    const path = `users/${userId}/config/main`;
    void setDoc(doc(db, 'users', userId, 'config', 'main'), toConfigDoc(data, userId)).catch((err) =>
      reportFirestoreError(err, OperationType.WRITE, path),
    );
  }, 1000);
}

function syncDiffToFirestore(prev: AppData, next: AppData) {
  if (isApplyingRemote || !activeUid || !syncState.cloudHasData) return;
  const userId = activeUid;

  // 1. Diff personnel
  const prevPMap = new Map(prev.personnel.map((p) => [p.id, p]));
  const nextPMap = new Map(next.personnel.map((p) => [p.id, p]));

  for (const [id, p] of nextPMap) {
    const oldP = prevPMap.get(id);
    if (!oldP || JSON.stringify(oldP) !== JSON.stringify(p)) {
      const safeId = sanitizeId(id);
      const path = `users/${userId}/personnel/${safeId}`;
      notifySync({ hasPendingWrites: true });
      void setDoc(doc(db, 'users', userId, 'personnel', safeId), toPersonnelDoc({ ...p, id: safeId }, userId)).catch(
        (err) => reportFirestoreError(err, OperationType.WRITE, path),
      );
    }
  }
  for (const id of prevPMap.keys()) {
    if (!nextPMap.has(id)) {
      const safeId = sanitizeId(id);
      const path = `users/${userId}/personnel/${safeId}`;
      notifySync({ hasPendingWrites: true });
      void deleteDoc(doc(db, 'users', userId, 'personnel', safeId)).catch((err) =>
        reportFirestoreError(err, OperationType.DELETE, path),
      );
    }
  }

  // 2. Diff logs
  const prevLMap = new Map(prev.logs.map((l) => [l.id, l]));
  const nextLMap = new Map(next.logs.map((l) => [l.id, l]));

  for (const [id, l] of nextLMap) {
    const oldL = prevLMap.get(id);
    if (!oldL || JSON.stringify(oldL) !== JSON.stringify(l)) {
      const safeId = sanitizeId(id);
      const path = `users/${userId}/logs/${safeId}`;
      notifySync({ hasPendingWrites: true });
      void setDoc(doc(db, 'users', userId, 'logs', safeId), toLogDoc({ ...l, id: safeId }, userId)).catch((err) =>
        reportFirestoreError(err, OperationType.WRITE, path),
      );
    }
  }
  for (const id of prevLMap.keys()) {
    if (!nextLMap.has(id)) {
      const safeId = sanitizeId(id);
      const path = `users/${userId}/logs/${safeId}`;
      notifySync({ hasPendingWrites: true });
      void deleteDoc(doc(db, 'users', userId, 'logs', safeId)).catch((err) =>
        reportFirestoreError(err, OperationType.DELETE, path),
      );
    }
  }

  // 3. Diff flightSessions
  const prevSMap = new Map((prev.flightSessions ?? []).map((s) => [s.id, s]));
  const nextSMap = new Map((next.flightSessions ?? []).map((s) => [s.id, s]));

  for (const [id, s] of nextSMap) {
    const oldS = prevSMap.get(id);
    if (!oldS || JSON.stringify(oldS) !== JSON.stringify(s)) {
      const safeId = sanitizeId(id);
      const path = `users/${userId}/sessions/${safeId}`;
      notifySync({ hasPendingWrites: true });
      void setDoc(doc(db, 'users', userId, 'sessions', safeId), toSessionDoc({ ...s, id: safeId }, userId)).catch(
        (err) => reportFirestoreError(err, OperationType.WRITE, path),
      );
    }
  }
  for (const id of prevSMap.keys()) {
    if (!nextSMap.has(id)) {
      const safeId = sanitizeId(id);
      const path = `users/${userId}/sessions/${safeId}`;
      notifySync({ hasPendingWrites: true });
      void deleteDoc(doc(db, 'users', userId, 'sessions', safeId)).catch((err) =>
        reportFirestoreError(err, OperationType.DELETE, path),
      );
    }
  }

  // 4. Debounced config sync
  if (configChanged(prev, next)) {
    scheduleConfigSync(userId, next);
  }
}

function set(next: AppData) {
  const prev = current;
  current = next;
  persist(next);
  notifyData();
  syncDiffToFirestore(prev, next);
}

// ---- Cloud Auth & Explicit Initial Push ----

export async function signInWithGoogle(): Promise<void> {
  try {
    notifySync({ syncError: null });
    await signInWithPopup(auth, googleProvider);
  } catch (err) {
    const code = (err as { code?: string } | null)?.code ?? '';
    let msg = err instanceof Error ? err.message : String(err);
    if (code === 'auth/popup-blocked') {
      msg = 'Trình duyệt đã chặn cửa sổ đăng nhập Google. Vui lòng bật Cho phép Pop-up hoặc mở trực tiếp bằng Safari / Chrome.';
    } else if (code === 'auth/operation-not-supported-in-this-environment') {
      msg = 'Trình duyệt nhúng không hỗ trợ đăng nhập Google. Hãy mở bằng Safari (iPhone/iPad) hoặc Chrome (Android).';
    } else if (code === 'auth/popup-closed-by-user') {
      msg = 'Bạn đã đóng cửa sổ đăng nhập Google.';
    }
    notifySync({ syncError: msg });
    throw new Error(msg);
  }
}

export async function signOutGoogle(): Promise<void> {
  detachListeners();
  activeUid = null;
  await signOut(auth);
  notifySync({
    user: null,
    cloudHasData: false,
    hasPendingWrites: false,
    isSyncing: false,
    syncError: null,
  });
}

export async function pushLocalToCloud(): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('Vui lòng đăng nhập Google đã xác minh email trước khi đồng bộ.');
  }
  const userId = user.uid;
  notifySync({ isSyncing: true, hasPendingWrites: true, syncError: null });

  const snapshot = current;
  let workspaceExists = false;
  try {
    if (typeof navigator === 'undefined' || navigator.onLine) {
      const existingWs = await getDoc(doc(db, 'users', userId));
      workspaceExists = existingWs.exists();
    }
  } catch {
    workspaceExists = syncState.cloudHasData;
  }

  const displayName = (user.displayName || user.email || 'Người dùng').slice(0, 120);
  const ops: Array<{ ref: ReturnType<typeof doc>; data: Record<string, unknown>; updateOnly?: boolean }> = [
    workspaceExists
      ? {
          ref: doc(db, 'users', userId),
          data: {
            displayName,
            updatedAt: serverTimestamp(),
          },
          updateOnly: true,
        }
      : {
          ref: doc(db, 'users', userId),
          data: {
            ownerId: userId,
            displayName,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        },
    {
      ref: doc(db, 'users', userId, 'config', 'main'),
      data: toConfigDoc(snapshot, userId),
    },
    ...snapshot.personnel.slice(0, 500).map((p) => {
      const safeId = sanitizeId(p.id);
      return {
        ref: doc(db, 'users', userId, 'personnel', safeId),
        data: toPersonnelDoc({ ...p, id: safeId }, userId),
      };
    }),
    ...snapshot.logs.slice(0, 2000).map((l) => {
      const safeId = sanitizeId(l.id);
      return {
        ref: doc(db, 'users', userId, 'logs', safeId),
        data: toLogDoc({ ...l, id: safeId }, userId),
      };
    }),
    ...(snapshot.flightSessions ?? []).slice(0, 1000).map((s) => {
      const safeId = sanitizeId(s.id);
      return {
        ref: doc(db, 'users', userId, 'sessions', safeId),
        data: toSessionDoc({ ...s, id: safeId }, userId),
      };
    }),
  ];

  // Commit in chunks <= 400 (batch limit is 500)
  for (let i = 0; i < ops.length; i += 400) {
    const chunk = ops.slice(i, i + 400);
    const batch = writeBatch(db);
    for (const op of chunk) {
      if (op.updateOnly) {
        batch.update(op.ref, op.data);
      } else {
        batch.set(op.ref, op.data);
      }
    }
    try {
      // Note: Do not hang UI indefinitely if offline; Firestore offline persistence queues batch writes
      const commitPromise = batch.commit();
      if (typeof navigator !== 'undefined' && navigator.onLine) {
        await commitPromise;
      } else {
        void commitPromise.catch((err) => reportFirestoreError(err, OperationType.WRITE, `users/${userId}`));
      }
    } catch (err) {
      notifySync({ isSyncing: false });
      reportFirestoreError(err, OperationType.WRITE, `users/${userId}`);
      return;
    }
  }

  attachWorkspaceListeners(userId);
}

// ---- Public React Hooks & Mutations ----

export function getData(): AppData {
  return current;
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useAppData(): AppData {
  return useSyncExternalStore(subscribe, getData, getData);
}

export function getSyncState(): SyncState {
  return syncState;
}

export function subscribeSync(listener: () => void): () => void {
  syncListeners.add(listener);
  return () => syncListeners.delete(listener);
}

export function useSyncState(): SyncState {
  return useSyncExternalStore(subscribeSync, getSyncState, getSyncState);
}

export function updateData(fn: (draft: AppData) => AppData) {
  set(fn(current));
}

export function replaceAll(data: AppData) {
  set(data);
}

export function resetToSeed() {
  set(defaultData());
}

export function newId(): string {
  return uid();
}
