import { useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { newId, updateData, useAppData } from '@/lib/store';
import { explainEffectiveDays } from '@/lib/qualification';
import { IntervalFormulaPanel } from '@/components/IntervalFormulaPanel';
import { FlightLessonsTable } from '@/components/FlightLessonsTable';
import { TrainingDocsAndMatrixSync } from '@/components/TrainingDocsAndMatrixSync';
import type { Exercise, ExercisePerLevel } from '@/lib/types';

const emptyExercise = (): Exercise => ({
  id: '', code: '', name: '', group: 'Bay ngày',
  defaultDays: 30, perLevel: [], active: true,
});

const GROUPS = ['Bay ngày', 'Bay đêm', 'Chỉ huy bay', 'Khoa mục đặc biệt'];

type SectionTab = 'all' | 'lessons' | 'docs' | 'matrix' | 'exercises';

export function ExercisesPage() {
  const data = useAppData();
  const [tab, setTab] = useState<SectionTab>('all');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Exercise | null>(null);

  const openNew = () => { setEditing(emptyExercise()); setOpen(true); };
  const openEdit = (e: Exercise) => { setEditing({ ...e, perLevel: e.perLevel.map((p) => ({ ...p })) }); setOpen(true); };
  const save = () => {
    if (!editing || !editing.code.trim() || !editing.name.trim() || editing.defaultDays <= 0) return;
    updateData((d) => {
      if (d.exercises.some((e) => e.id === editing.id)) {
        return { ...d, exercises: d.exercises.map((e) => (e.id === editing.id ? editing : e)) };
      }
      return { ...d, exercises: [...d.exercises, { ...editing, id: newId() }] };
    });
    setOpen(false);
    setEditing(null);
  };
  const remove = (id: string) => {
    if (!confirm('Xóa khoa mục này? Nhật ký bay liên quan cũng sẽ bị xóa.')) return;
    updateData((d) => ({
      ...d,
      exercises: d.exercises.filter((e) => e.id !== id),
      logs: d.logs.filter((l) => l.exerciseId !== id),
    }));
  };
  const toggleActive = (id: string, v: boolean) => {
    updateData((d) => ({ ...d, exercises: d.exercises.map((e) => (e.id === id ? { ...e, active: v } : e)) }));
  };

  const tabs: Array<{ key: SectionTab; label: string }> = [
    { key: 'all', label: 'Tất cả mục' },
    { key: 'lessons', label: '1. Bảng bài bay' },
    { key: 'docs', label: '2. Tài liệu & Quy định' },
    { key: 'matrix', label: '3. Ma trận tính toán' },
    { key: 'exercises', label: '4. Danh mục khoa mục' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Khoa mục bay &amp; Giáo trình huấn luyện</h1>
          <p className="text-sm text-muted-foreground">
            Quản lý bảng bài bay tùy chỉnh, tài liệu quy định cường độ/dây bay và điều chỉnh ma trận tính toán giãn cách
          </p>
        </div>
        <Button onClick={openNew}><Plus className="h-4 w-4 mr-1" /> Thêm khoa mục giãn cách</Button>
      </div>

      {/* Bộ chuyển nhanh các phân hệ */}
      <div className="flex flex-wrap gap-1.5">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-md border px-3 py-1.5 text-xs sm:text-sm font-medium transition-colors ${
              tab === t.key
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-card hover:bg-muted text-foreground'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. Bảng danh mục bài bay tùy chỉnh (tên bài bay, số hiệu, ký hiệu, thời gian + cột/hàng tùy chỉnh) */}
      {(tab === 'all' || tab === 'lessons') && <FlightLessonsTable />}

      {/* 2. Tài liệu, hướng dẫn, quy định huấn luyện, cường độ bay, dây bay & áp dụng vào Ma trận */}
      {(tab === 'all' || tab === 'docs') && <TrainingDocsAndMatrixSync />}

      {/* 3. Ma trận tính toán & công thức giãn cách (Khoa mục × Trình độ + CHB) */}
      {(tab === 'all' || tab === 'matrix') && (
        <IntervalFormulaPanel defaultOpen defaultShowMatrix />
      )}

      {/* 4. Danh mục Khoa mục giám sát giãn cách */}
      {(tab === 'all' || tab === 'exercises') && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">
              Danh sách khoa mục giám sát giãn cách ({data.exercises.length})
            </h2>
          </div>
          <div className="rounded-md border bg-card overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Mã</TableHead>
                  <TableHead>Tên khoa mục</TableHead>
                  <TableHead>Nhóm</TableHead>
                  <TableHead>Giãn cách mặc định</TableHead>
                  <TableHead>Giãn cách theo trình độ</TableHead>
                  <TableHead>Kích hoạt</TableHead>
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
                        ? '—'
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
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing?.id ? 'Sửa' : 'Thêm'} khoa mục</DialogTitle></DialogHeader>
          {editing && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Mã khoa mục *</Label>
                <Input value={editing.code} onChange={(e) => setEditing({ ...editing, code: e.target.value })} placeholder="VD: KM-09" />
              </div>
              <div className="space-y-1.5">
                <Label>Nhóm</Label>
                <Input list="exercise-groups" value={editing.group} onChange={(e) => setEditing({ ...editing, group: e.target.value })} />
                <datalist id="exercise-groups">
                  {GROUPS.map((g) => <option key={g} value={g} />)}
                </datalist>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Tên khoa mục *</Label>
                <Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>Số ngày giãn cách mặc định *</Label>
                <Input
                  type="number" min={1}
                  value={editing.defaultDays}
                  onChange={(e) => setEditing({ ...editing, defaultDays: Math.max(1, Number(e.target.value) || 1) })}
                />
              </div>
              <div className="space-y-1.5 flex items-center gap-2 sm:col-span-2">
                <Switch
                  id="ex-active"
                  checked={editing.active}
                  onCheckedChange={(v) => setEditing({ ...editing, active: v })}
                />
                <Label htmlFor="ex-active">Kích hoạt (hiển thị)</Label>
              </div>

              <div className="sm:col-span-2 space-y-2 border-t pt-3">
                <div className="text-sm font-semibold">Giãn cách riêng theo trình độ (tùy chọn)</div>
                <p className="text-xs text-muted-foreground">
                  Nếu không đặt riêng, hệ thống tự tính theo công thức của từng trình độ (Hệ số &amp; Cộng/Trừ ngày).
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
    </div>
  );
}
