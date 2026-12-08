import { useMemo, useState } from 'react';
import { ArrowLeft, Pencil, CalendarPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { updateData, useAppData } from '@/lib/store';
import {
  ABSENCE_REASON_LABEL,
  computeFlightHoursStats,
  computeStatus,
  exercisesForPerson,
  explainEffectiveDays,
  formatVN,
  inferAbsenceReason,
  overallOf,
  STATUS_LABEL,
  WEATHER_CONDITION_KEYS,
  WEATHER_CONDITION_LABEL,
  WORK_STATUS_LABEL,
  type QualStatus,
} from '@/lib/qualification';
import { statusColor, StatusBadge } from '@/components/StatusBadge';
import { QuickFlightDialog } from '@/components/QuickFlightDialog';
import { PersonnelDialog } from './PersonnelPage';
import type { Personnel } from '@/lib/types';

interface DetailPageProps {
  personId: string;
  onBack: () => void;
}

export function PersonnelDetailPage({ personId, onBack }: DetailPageProps) {
  const data = useAppData();
  const person = data.personnel.find((p) => p.id === personId);
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickExercise, setQuickExercise] = useState<string | undefined>(undefined);
  const [editOpen, setEditOpen] = useState(false);

  const applied = useMemo(
    () => (person ? exercisesForPerson(person, data.exercises) : []),
    [person, data.exercises],
  );

  if (!person) {
    return (
      <div className="space-y-4">
        <Button variant="outline" onClick={onBack}><ArrowLeft className="h-4 w-4 mr-1" /> Quay lại danh sách</Button>
        <p className="text-muted-foreground">Không tìm thấy hồ sơ.</p>
      </div>
    );
  }

  const statuses: QualStatus[] = applied.map((e) =>
    computeStatus(data.logs, e, person, data.settings.yellowDays, undefined, data.levels));
  const worst = overallOf(statuses);
  const unit = data.units.find((u) => u.id === person.unitId);
  const level = data.levels.find((l) => l.id === person.levelId);
  const ac = data.aircraftTypes.find((a) => a.id === person.aircraftTypeId);
  const roles = person.roleIds.map((id) => data.roles.find((r) => r.id === id)?.name).filter(Boolean);

  const history = data.logs
    .filter((l) => l.personnelId === person.id)
    .sort((a, b) => b.date.localeCompare(a.date));

  const openQuick = (exerciseId?: string) => {
    setQuickExercise(exerciseId);
    setQuickOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" size="sm" onClick={onBack}><ArrowLeft className="h-4 w-4 mr-1" /> Danh sách hồ sơ</Button>
        <div className="ml-auto flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setEditOpen(true)}><Pencil className="h-4 w-4 mr-1" /> Sửa hồ sơ</Button>
          <Button size="sm" onClick={() => openQuick()}><CalendarPlus className="h-4 w-4 mr-1" /> Ghi ngày bay</Button>
        </div>
      </div>

      {/* Lý lịch */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex flex-wrap items-center gap-3">
            <CardTitle className="text-xl">{person.fullName}</CardTitle>
            <StatusBadge status={worst} settings={data.settings} label={STATUS_LABEL[worst]} />
          </div>
        </CardHeader>
        <CardContent className="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3 text-sm">
          <InfoRow label="Mã hiệu" value={person.code} />
          <InfoRow label="Năm sinh" value={String(person.birthYear)} />
          <InfoRow label="Cấp bậc / Chức vụ" value={person.rank || '—'} />
          <InfoRow label="Đơn vị" value={unit?.name ?? '—'} />
          <InfoRow label="Trình độ bay" value={level?.name ?? '—'} />
          <InfoRow label="Loại máy bay" value={ac?.name ?? '—'} />
          <InfoRow label="Trạng thái công tác" value={WORK_STATUS_LABEL[person.status]} />
          <InfoRow label="Quân số / Vắng mặt" value={ABSENCE_REASON_LABEL[inferAbsenceReason(person)]} />
          <InfoRow label="Ghi chú" value={person.statusNote || '—'} />
          <div className="sm:col-span-2 lg:col-span-3">
            <div className="text-muted-foreground">Vai trò (kiêm nhiệm):</div>
            <div className="flex flex-wrap gap-1.5 mt-1">
              {roles.length === 0 && <span>—</span>}
              {roles.map((r) => <Badge key={r} variant="secondary">{r}</Badge>)}
            </div>
          </div>
          {data.customFields.length > 0 && (
            <div className="sm:col-span-2 lg:col-span-3 border-t pt-2">
              <div className="font-semibold mb-1.5">Thông tin mở rộng</div>
              <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
                {data.customFields.map((f) => {
                  let v = person.custom[f.id] ?? '';
                  if (f.kind === 'date' && v) v = formatVN(v);
                  return <InfoRow key={f.id} label={f.name} value={v || '—'} />;
                })}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Thống kê giờ bay & tiến độ năm */}
      {(() => {
        const currentYear = new Date().getFullYear();
        const stats = computeFlightHoursStats(person, data.logs, currentYear);
        const pctBar = Math.min(100, Math.max(0, stats.progressPct));
        return (
          <Card>
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">
                  Giờ bay &amp; Tiến độ chỉ tiêu năm {currentYear}
                </CardTitle>
                <span className="text-sm font-semibold text-primary">
                  {stats.yearHours}/{stats.targetHours} giờ ({stats.progressPct}%)
                </span>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="h-2.5 w-full rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${pctBar}%` }}
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs">
                <div className="rounded-md border p-2 bg-muted/20">
                  <div className="text-muted-foreground">Tổng tích lũy</div>
                  <div className="font-bold text-sm mt-0.5">{stats.totalHours}h</div>
                </div>
                <div className="rounded-md border p-2 bg-muted/20">
                  <div className="text-muted-foreground">Năm {currentYear}</div>
                  <div className="font-bold text-sm text-primary mt-0.5">{stats.yearHours}h</div>
                </div>
                {WEATHER_CONDITION_KEYS.map((k) => (
                  <div key={k} className="rounded-md border p-2 bg-muted/20">
                    <div className="text-muted-foreground truncate">{WEATHER_CONDITION_LABEL[k]}</div>
                    <div className="font-semibold text-sm mt-0.5">{stats.weatherYear[k]}h</div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        );
      })()}

      {/* Bảng khoa mục cần duy trì + progress */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Các khoa mục cần duy trì ({applied.length})</CardTitle>
          <p className="text-sm text-muted-foreground">
            Thanh tiến độ hiển thị thời gian giãn cách còn lại (đếm ngược từ ngày bay gần nhất đến ngày hết hạn)
          </p>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50">
                <tr>
                  <th className="text-left px-3 py-2 font-medium">Khoa mục</th>
                  <th className="text-left px-3 py-2 font-medium">Bay gần nhất</th>
                  <th className="text-left px-3 py-2 font-medium">Hết hạn</th>
                  <th className="text-left px-3 py-2 font-medium w-56">Đếm ngược</th>
                  <th className="text-left px-3 py-2 font-medium">Trạng thái</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {applied.length === 0 && (
                  <tr><td colSpan={6} className="text-center text-muted-foreground px-3 py-4">
                    Chưa gán khoa mục nào (chỉnh trong Sửa hồ sơ → Khoa mục áp dụng)
                  </td></tr>
                )}
                {applied.map((e) => {
                  const s = computeStatus(data.logs, e, person, data.settings.yellowDays, undefined, data.levels);
                  const lvInfo = explainEffectiveDays(e, person.levelId, data.levels);
                  const color = statusColor(s.status, data.settings);
                  const total = s.appliedDays ?? lvInfo.appliedDays;
                  const remain = Math.max(0, Math.min(total, s.daysRemaining ?? 0));
                  const pct = s.status === 'none' ? 0 : Math.round((remain / total) * 100);
                  return (
                    <tr key={e.id} className="border-t">
                      <td className="px-3 py-2">
                        <div className="font-medium">{e.code} - {e.name}</div>
                        <div className="text-xs text-muted-foreground">
                          Giãn cách: {lvInfo.formulaText} · {e.group}
                        </div>
                      </td>
                      <td className="px-3 py-2">{formatVN(s.lastPassDate)}</td>
                      <td className="px-3 py-2">{formatVN(s.expiryDate)}</td>
                      <td className="px-3 py-2">
                        <div className="h-2.5 w-full rounded-full overflow-hidden" style={{ backgroundColor: color + '22' }}>
                          <div
                            className="h-full rounded-full transition-all"
                            style={{ width: `${pct}%`, backgroundColor: color }}
                          />
                        </div>
                        <div className="text-xs mt-1 font-medium" style={{ color }}>
                          {s.status === 'none'
                            ? 'Chưa có bản ghi Đạt'
                            : (s.daysRemaining ?? 0) <= 0
                              ? `Quá ${Math.abs(s.daysRemaining ?? 0)} ngày`
                              : `Còn ${s.daysRemaining}/${total} ngày`}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <StatusBadge status={s.status} settings={data.settings} label={STATUS_LABEL[s.status]} />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <Button size="sm" variant="outline" onClick={() => openQuick(e.id)}>
                          <CalendarPlus className="h-4 w-4 mr-1" /> Ghi bay
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Timeline lịch sử bay */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Lịch sử bay ({history.length} lượt)</CardTitle>
        </CardHeader>
        <CardContent>
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">Chưa có lịch sử bay.</p>
          ) : (
            <div className="relative border-l-2 ml-3 space-y-4">
              {history.map((l) => {
                const e = data.exercises.find((x) => x.id === l.exerciseId);
                const a = data.aircraftTypes.find((x) => x.id === l.aircraftTypeId);
                const resultCls = l.result === 'pass'
                  ? 'bg-emerald-500'
                  : l.result === 'fail'
                    ? 'bg-red-500'
                    : 'bg-amber-500';
                return (
                  <div key={l.id} className="ml-4 relative">
                    <span className={`absolute -left-[26px] top-1.5 h-3.5 w-3.5 rounded-full border-2 border-white ${resultCls}`} />
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{formatVN(l.date)}</span>
                      <Badge variant="outline">{e ? `${e.code} - ${e.name}` : '—'}</Badge>
                      <Badge
                        variant="secondary"
                        className={l.result === 'pass' ? 'bg-emerald-50 text-emerald-700' : l.result === 'fail' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}
                      >
                        {l.result === 'pass' ? 'Đạt' : l.result === 'fail' ? 'Không đạt' : 'Kiểm tra lại'}
                      </Badge>
                      <span className="text-xs text-muted-foreground">{a?.name ?? ''}</span>
                    </div>
                    {l.note && <div className="text-sm text-muted-foreground mt-0.5">{l.note}</div>}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <QuickFlightDialog
        open={quickOpen}
        onOpenChange={setQuickOpen}
        person={person}
        initialExerciseId={quickExercise}
        allowExerciseChange={!quickExercise}
      />
      <PersonnelDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        editing={person}
        setEditing={(p: Personnel | null) => {
          if (!p) return;
          updateData((d) => ({
            ...d,
            personnel: d.personnel.map((x) => (x.id === p.id ? { ...p, id: x.id } : x)),
          }));
        }}
        onSave={() => setEditOpen(false)}
      />
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-muted-foreground text-xs">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );
}
