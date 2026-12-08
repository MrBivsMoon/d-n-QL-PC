import { useState } from 'react';
import { Plus, Pencil, Trash2, Search, Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { newId, updateData, useAppData } from '@/lib/store';
import {
  ABSENCE_REASON_KEYS,
  ABSENCE_REASON_LABEL,
  computeFlightHoursStats,
  computePersonnelStatuses,
  DEFAULT_ANNUAL_TARGET_HOURS,
  inferAbsenceReason,
  overallOf,
  STATUS_LABEL,
  WORK_STATUS_LABEL,
} from '@/lib/qualification';
import { StatusBadge } from '@/components/StatusBadge';
import type { AbsenceReason, Personnel, WorkStatus } from '@/lib/types';

const emptyPerson = (): Personnel => ({
  id: '', code: '', fullName: '', birthYear: new Date().getFullYear() - 25,
  rank: '', unitId: '', roleIds: [], aircraftTypeId: '', levelId: '',
  status: 'active', absenceReason: 'present', statusNote: '', custom: {}, appliedExerciseIds: [],
  baseHours: 0, annualTargetHours: DEFAULT_ANNUAL_TARGET_HOURS,
});

interface PersonnelPageProps {
  onOpenDetail?: (id: string) => void;
}

export function PersonnelPage({ onOpenDetail }: PersonnelPageProps) {
  const data = useAppData();
  const [q, setQ] = useState('');
  const [unitFilter, setUnitFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [levelFilter, setLevelFilter] = useState('all');
  const [aircraftFilter, setAircraftFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | WorkStatus>('all');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Personnel | null>(null);

  const openNew = () => { setEditing(emptyPerson()); setOpen(true); };
  const openEdit = (p: Personnel) => {
    setEditing({ ...p, custom: { ...p.custom }, appliedExerciseIds: [...(p.appliedExerciseIds ?? [])] });
    setOpen(true);
  };
  const save = () => {
    if (!editing || !editing.code.trim() || !editing.fullName.trim()) return;
    updateData((d) => {
      if (d.personnel.some((p) => p.id === editing.id)) {
        return { ...d, personnel: d.personnel.map((p) => (p.id === editing.id ? editing : p)) };
      }
      return { ...d, personnel: [...d.personnel, { ...editing, id: newId() }] };
    });
    setOpen(false);
    setEditing(null);
  };
  const remove = (id: string) => {
    if (!confirm('Xóa hồ sơ này? Nhật ký bay liên quan cũng sẽ bị xóa.')) return;
    updateData((d) => ({
      ...d,
      personnel: d.personnel.filter((p) => p.id !== id),
      logs: d.logs.filter((l) => l.personnelId !== id),
    }));
  };

  const list = data.personnel.filter((p) => {
    if (unitFilter !== 'all' && p.unitId !== unitFilter) return false;
    if (roleFilter !== 'all' && !p.roleIds.includes(roleFilter)) return false;
    if (levelFilter !== 'all' && p.levelId !== levelFilter) return false;
    if (aircraftFilter !== 'all' && p.aircraftTypeId !== aircraftFilter) return false;
    if (statusFilter !== 'all' && p.status !== statusFilter) return false;
    if (q) {
      const hay = `${p.code} ${p.fullName} ${p.rank}`.toLowerCase();
      if (!hay.includes(q.toLowerCase())) return false;
    }
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Hồ sơ PC, TVTB</h1>
          <p className="text-sm text-muted-foreground">
            {list.length}/{data.personnel.length} hồ sơ · Nhấp vào hồ sơ để xem chi tiết cá nhân
          </p>
        </div>
        <Button onClick={openNew}><Plus className="h-4 w-4 mr-1" /> Thêm hồ sơ</Button>
      </div>

      <div className="grid gap-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Tìm mã, tên, cấp bậc..." value={q} onChange={(e) => setQ(e.target.value)} className="pl-8" />
        </div>
        <Select value={unitFilter} onValueChange={setUnitFilter}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tất cả đơn vị</SelectItem>
            {data.units.filter((u) => u.active).map((u) => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Mọi chức danh</SelectItem>
            {data.roles.filter((r) => r.active).map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={levelFilter} onValueChange={setLevelFilter}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Mọi trình độ</SelectItem>
            {data.levels.filter((l) => l.active).map((l) => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={aircraftFilter} onValueChange={setAircraftFilter}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Mọi loại máy bay</SelectItem>
            {data.aircraftTypes.filter((a) => a.active).map((a) => <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as 'all' | WorkStatus)}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Mọi trạng thái</SelectItem>
            <SelectItem value="active">Đang bay</SelectItem>
            <SelectItem value="paused">Tạm dừng bay</SelectItem>
            <SelectItem value="other">Khác</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-md border bg-card overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nhân sự</TableHead>
              <TableHead>Đơn vị</TableHead>
              <TableHead>Vai trò</TableHead>
              <TableHead>Máy bay / Trình độ</TableHead>
              <TableHead>Giờ bay năm / Tiến độ</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead>Tình trạng giãn cách</TableHead>
              <TableHead className="w-28 text-right">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.length === 0 && (
              <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground">Không có hồ sơ phù hợp</TableCell></TableRow>
            )}
            {list.map((p) => {
              const roles = p.roleIds.map((id) => data.roles.find((r) => r.id === id)?.name).filter(Boolean);
              const ac = data.aircraftTypes.find((a) => a.id === p.aircraftTypeId)?.name ?? '—';
              const lv = data.levels.find((l) => l.id === p.levelId)?.name ?? '—';
              const statuses = computePersonnelStatuses(p, data.exercises, data.logs, data.settings.yellowDays, undefined, data.levels);
              const worst = overallOf(statuses);
              const hours = computeFlightHoursStats(p, data.logs);
              return (
                <TableRow key={p.id} className="cursor-pointer" onClick={() => onOpenDetail?.(p.id)}>
                  <TableCell>
                    <div className="font-medium">{p.fullName}</div>
                    <div className="text-xs text-muted-foreground">{p.code} · {p.rank} · {p.birthYear}</div>
                  </TableCell>
                  <TableCell>{data.units.find((u) => u.id === p.unitId)?.name ?? '—'}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {roles.map((r) => <Badge key={r} variant="secondary" className="text-xs font-normal">{r}</Badge>)}
                    </div>
                  </TableCell>
                  <TableCell className="text-sm">{ac} · {lv}</TableCell>
                  <TableCell className="text-xs whitespace-nowrap">
                    <div className="font-semibold text-primary">{hours.yearHours}/{hours.targetHours}h ({hours.progressPct}%)</div>
                    <div className="text-muted-foreground">Tổng: {hours.totalHours}h</div>
                  </TableCell>
                  <TableCell className="text-sm">
                    <div>{WORK_STATUS_LABEL[p.status]}</div>
                    {inferAbsenceReason(p) !== 'present' && (
                      <Badge variant="outline" className="mt-1 text-[11px] border-amber-300 bg-amber-50 text-amber-800">
                        {ABSENCE_REASON_LABEL[inferAbsenceReason(p)]}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={worst} settings={data.settings} label={STATUS_LABEL[worst]} />
                  </TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                    <Button variant="ghost" size="icon" title="Xem chi tiết" onClick={() => onOpenDetail?.(p.id)}>
                      <Eye className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => openEdit(p)}><Pencil className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" onClick={() => remove(p.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <PersonnelDialog
        open={open}
        onOpenChange={setOpen}
        editing={editing}
        setEditing={setEditing}
        onSave={save}
      />
    </div>
  );
}

interface DialogProps {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  editing: Personnel | null;
  setEditing: (p: Personnel | null) => void;
  onSave: () => void;
}

export function PersonnelDialog({ open, onOpenChange, editing, setEditing, onSave }: DialogProps) {
  const data = useAppData();
  if (!editing) return null;
  const set = (patch: Partial<Personnel>) => setEditing({ ...editing, ...patch });
  const toggleRole = (id: string) => {
    const has = editing.roleIds.includes(id);
    set({ roleIds: has ? editing.roleIds.filter((r) => r !== id) : [...editing.roleIds, id] });
  };
  const toggleExercise = (id: string) => {
    const cur = editing.appliedExerciseIds ?? [];
    set({ appliedExerciseIds: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] });
  };

  const allApplied = !editing.appliedExerciseIds || editing.appliedExerciseIds.length === 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing.id ? 'Sửa' : 'Thêm'} hồ sơ PC, TVTB</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Mã hiệu *</Label>
            <Input value={editing.code} onChange={(e) => set({ code: e.target.value })} placeholder="VD: PC-011" />
          </div>
          <div className="space-y-1.5">
            <Label>Họ và tên *</Label>
            <Input value={editing.fullName} onChange={(e) => set({ fullName: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Năm sinh</Label>
            <Input type="number" value={editing.birthYear} onChange={(e) => set({ birthYear: Number(e.target.value) || 0 })} />
          </div>
          <div className="space-y-1.5">
            <Label>Cấp bậc / Chức vụ</Label>
            <Input value={editing.rank} onChange={(e) => set({ rank: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label>Đơn vị / Phi đội</Label>
            <Select value={editing.unitId} onValueChange={(v) => set({ unitId: v })}>
              <SelectTrigger><SelectValue placeholder="Chọn đơn vị" /></SelectTrigger>
              <SelectContent>
                {data.units.filter((u) => u.active).map((u) => (
                  <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Loại máy bay</Label>
            <Select value={editing.aircraftTypeId} onValueChange={(v) => set({ aircraftTypeId: v })}>
              <SelectTrigger><SelectValue placeholder="Chọn loại máy bay" /></SelectTrigger>
              <SelectContent>
                {data.aircraftTypes.filter((a) => a.active).map((a) => (
                  <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Trình độ bay hiện tại</Label>
            <Select value={editing.levelId} onValueChange={(v) => set({ levelId: v })}>
              <SelectTrigger><SelectValue placeholder="Chọn trình độ" /></SelectTrigger>
              <SelectContent>
                {data.levels.filter((l) => l.active).map((l) => (
                  <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Trạng thái công tác</Label>
            <Select value={editing.status} onValueChange={(v) => set({ status: v as WorkStatus })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="active">Đang bay</SelectItem>
                <SelectItem value="paused">Tạm dừng bay</SelectItem>
                <SelectItem value="other">Khác</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Quân số / Tình trạng có mặt tại đơn vị</Label>
            <Select
              value={editing.absenceReason ?? inferAbsenceReason(editing)}
              onValueChange={(v) => set({ absenceReason: v as AbsenceReason })}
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
            <Label>Giờ bay tích lũy ban đầu (giờ)</Label>
            <Input
              type="number"
              min={0}
              max={100000}
              step="0.5"
              value={editing.baseHours ?? (Number(editing.custom?.cf2) || 0)}
              onChange={(e) => set({ baseHours: Math.max(0, Number(e.target.value) || 0) })}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Chỉ tiêu giờ bay năm (giờ)</Label>
            <Input
              type="number"
              min={1}
              max={5000}
              step={5}
              value={editing.annualTargetHours ?? DEFAULT_ANNUAL_TARGET_HOURS}
              onChange={(e) => set({ annualTargetHours: Math.max(0, Number(e.target.value) || 0) })}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Vai trò (có thể chọn nhiều - kiêm nhiệm)</Label>
            <div className="flex flex-wrap gap-2">
              {data.roles.filter((r) => r.active).map((r) => {
                const on = editing.roleIds.includes(r.id);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => toggleRole(r.id)}
                    className={`rounded-full border px-3 py-1 text-sm transition-colors ${on ? 'text-white' : 'bg-background hover:bg-accent'}`}
                    style={on ? { backgroundColor: 'hsl(211 80% 30%)', borderColor: 'hsl(211 80% 30%)' } : undefined}
                  >
                    {r.name}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Ghi chú trạng thái</Label>
            <Input value={editing.statusNote} onChange={(e) => set({ statusNote: e.target.value })} placeholder="VD: Học chuyển loại..." />
          </div>

          {data.customFields.length > 0 && (
            <div className="sm:col-span-2 space-y-2 border-t pt-3">
              <div className="text-sm font-semibold">Thông tin mở rộng</div>
              {data.customFields.map((f) => (
                <div key={f.id} className="space-y-1.5">
                  <Label>{f.name}</Label>
                  {f.kind === 'select' ? (
                    <Select
                      value={editing.custom[f.id] ?? ''}
                      onValueChange={(v) => set({ custom: { ...editing.custom, [f.id]: v } })}
                    >
                      <SelectTrigger><SelectValue placeholder="Chọn" /></SelectTrigger>
                      <SelectContent>
                        {f.options.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      type={f.kind === 'number' ? 'number' : f.kind === 'date' ? 'date' : 'text'}
                      value={editing.custom[f.id] ?? ''}
                      onChange={(e) => set({ custom: { ...editing.custom, [f.id]: e.target.value } })}
                    />
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="sm:col-span-2 space-y-2 border-t pt-3">
            <div className="text-sm font-semibold">Khoa mục áp dụng cho cá nhân này</div>
            <p className="text-xs text-muted-foreground">
              Bỏ trống = áp dụng tất cả khoa mục đang kích hoạt. Chỉ chọn những khoa mục cần thiết
              (VD: Cơ giới trên không không cần duy trì khoa mục Chỉ huy bay nếu không kiêm nhiệm).
            </p>
            <div className="flex flex-wrap gap-2">
              {data.exercises.filter((e) => e.active).map((e) => {
                const on = !allApplied && (editing.appliedExerciseIds ?? []).includes(e.id);
                return (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => toggleExercise(e.id)}
                    className={`rounded-full border px-3 py-1 text-sm transition-colors ${on ? 'text-white' : 'bg-background hover:bg-accent'}`}
                    style={on ? { backgroundColor: 'hsl(211 80% 30%)', borderColor: 'hsl(211 80% 30%)' } : undefined}
                  >
                    {e.code} - {e.name}
                  </button>
                );
              })}
            </div>
            {allApplied && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1">
                Đang áp dụng tất cả {data.exercises.filter((e) => e.active).length} khoa mục đang kích hoạt.
              </p>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Hủy</Button>
          <Button onClick={onSave} disabled={!editing.code.trim() || !editing.fullName.trim()}>Lưu</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
