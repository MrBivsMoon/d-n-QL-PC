import { useState } from 'react';
import { Plus, Pencil, Trash2, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { newId, updateData, useAppData } from '@/lib/store';
import { explainEffectiveDays } from '@/lib/qualification';
import { toast } from 'sonner';
import type { Exercise, ExercisePerLevel } from '@/lib/types';

const GROUPS = ['Bay ngày', 'Bay đêm', 'Chỉ huy bay', 'Khoa mục đặc biệt'];

const emptyExercise = (): Exercise => ({
  id: '', code: '', name: '', group: 'Bay ngày',
  defaultDays: 30, perLevel: [], active: true,
});

export function ExercisesAdmin() {
  const data = useAppData();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Exercise | null>(null);

  const openNew = () => { setEditing(emptyExercise()); setOpen(true); };
  const openEdit = (e: Exercise) => {
    setEditing({ ...e, perLevel: e.perLevel.map((p) => ({ ...p })) });
    setOpen(true);
  };
  const save = () => {
    if (!editing || !editing.code.trim() || !editing.name.trim() || editing.defaultDays <= 0) return;
    updateData((d) => {
      const exists = d.exercises.some((e) => e.id === editing.id);
      const exercises = exists
        ? d.exercises.map((e) => (e.id === editing.id ? editing : e))
        : [...d.exercises, { ...editing, id: newId() }];
      return { ...d, exercises };
    });
    toast.success('Đã lưu khoa mục. Toàn bộ ngày hết hạn đã được tính lại.');
    setOpen(false);
    setEditing(null);
  };
  const remove = (id: string) => {
    if (!confirm('Xóa khoa mục này? Nhật ký bay liên quan đến khoa mục cũng sẽ bị xóa.')) return;
    updateData((d) => ({
      ...d,
      exercises: d.exercises.filter((e) => e.id !== id),
      logs: d.logs.filter((l) => l.exerciseId !== id),
    }));
    toast.success('Đã xóa khoa mục và tính lại toàn hệ thống.');
  };
  const toggleActive = (id: string, v: boolean) => {
    updateData((d) => ({ ...d, exercises: d.exercises.map((e) => (e.id === id ? { ...e, active: v } : e)) }));
  };

  return (
    <Card>
      <CardContent className="pt-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Info className="h-4 w-4" />
            Tắt công tắc để tạm ẩn khoa mục (dữ liệu vẫn giữ nguyên, chỉ ẩn khỏi ma trận và cảnh báo).
          </div>
          <Button size="sm" onClick={openNew}><Plus className="h-4 w-4 mr-1" /> Thêm khoa mục</Button>
        </div>

        <div className="rounded-md border overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mã</TableHead>
                <TableHead>Tên khoa mục</TableHead>
                <TableHead>Nhóm</TableHead>
                <TableHead>Giãn cách mặc định</TableHead>
                <TableHead>Giãn cách theo trình độ</TableHead>
                <TableHead>Hiển thị</TableHead>
                <TableHead className="w-24 text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.exercises.map((e) => (
                <TableRow key={e.id} className={e.active ? '' : 'opacity-50'}>
                  <TableCell className="font-medium">{e.code}</TableCell>
                  <TableCell>{e.name}</TableCell>
                  <TableCell>{e.group}</TableCell>
                  <TableCell>{e.defaultDays} ngày</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {e.perLevel.length === 0
                      ? 'Dùng mặc định'
                      : e.perLevel.map((p) => {
                          const lv = data.levels.find((l) => l.id === p.levelId);
                          return `${lv?.name ?? '?'}: ${p.days} ngày`;
                        }).join('; ')}
                  </TableCell>
                  <TableCell>
                    <Switch checked={e.active} onCheckedChange={(v) => toggleActive(e.id, v)} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" onClick={() => openEdit(e)}><Pencil className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" onClick={() => remove(e.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </CardContent>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing?.id ? 'Sửa' : 'Thêm'} khoa mục</DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Mã khoa mục *</Label>
                <Input value={editing.code} onChange={(e) => setEditing({ ...editing, code: e.target.value })} placeholder="VD: KM-09" />
              </div>
              <div className="space-y-1.5">
                <Label>Nhóm</Label>
                <Input list="ex-groups" value={editing.group} onChange={(e) => setEditing({ ...editing, group: e.target.value })} />
                <datalist id="ex-groups">{GROUPS.map((g) => <option key={g} value={g} />)}</datalist>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Tên khoa mục *</Label>
                <Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="VD: Bay đêm cơ bản" />
              </div>
              <div className="space-y-1.5">
                <Label>Số ngày giãn cách mặc định *</Label>
                <Input
                  type="number" min={1}
                  value={editing.defaultDays}
                  onChange={(e) => setEditing({ ...editing, defaultDays: Math.max(1, Number(e.target.value) || 1) })}
                />
              </div>
              <div className="flex items-center gap-2 sm:col-span-2">
                <Switch id="ex-active" checked={editing.active} onCheckedChange={(v) => setEditing({ ...editing, active: v })} />
                <Label htmlFor="ex-active">Hiển thị (kích hoạt)</Label>
              </div>

              <div className="sm:col-span-2 space-y-2 border-t pt-3">
                <div className="text-sm font-semibold">Giãn cách riêng theo trình độ (tùy chọn)</div>
                <p className="text-xs text-muted-foreground">
                  Bật công tắc cạnh trình độ muốn đặt riêng rồi nhập số ngày. Trình độ không bật sẽ tự động dùng công thức theo trình độ.
                </p>
                {data.levels.map((lv) => {
                  const row: ExercisePerLevel | undefined = editing.perLevel.find((p) => p.levelId === lv.id);
                  const autoInfo = explainEffectiveDays({ ...editing, perLevel: [] }, lv.id, data.levels);
                  return (
                    <div key={lv.id} className="flex items-center gap-3">
                      <div className="w-24 text-sm">{lv.name}</div>
                      <Switch
                        checked={!!row}
                        onCheckedChange={(on) => setEditing({
                          ...editing,
                          perLevel: on
                            ? [...editing.perLevel, { levelId: lv.id, days: autoInfo.appliedDays }]
                            : editing.perLevel.filter((p) => p.levelId !== lv.id),
                        })}
                      />
                      {row ? (
                        <>
                          <Input
                            type="number" min={1} className="w-28"
                            value={row.days}
                            onChange={(e) => setEditing({
                              ...editing,
                              perLevel: editing.perLevel.map((p) =>
                                p.levelId === lv.id ? { ...p, days: Math.max(1, Number(e.target.value) || 1) } : p),
                            })}
                          />
                          <span className="text-sm text-muted-foreground">ngày (riêng)</span>
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Theo công thức: {autoInfo.formulaText}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Hủy</Button>
            <Button onClick={save} disabled={!editing?.code.trim() || !editing?.name.trim()}>Lưu</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
