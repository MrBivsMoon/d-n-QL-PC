import { useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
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
import { toast } from 'sonner';
import type { DictItem } from '@/lib/types';

type DictKey = 'units' | 'roles' | 'aircraftTypes' | 'levels';

const DICTS: { key: DictKey; title: string; hint: string }[] = [
  { key: 'units', title: 'Đơn vị / Phi đội', hint: 'VD: Phi đội 1, Phi đội 2, Ban Giáo viên...' },
  { key: 'roles', title: 'Chức danh / Vai trò', hint: 'VD: Phi công lái chính, Dẫn đường, Chỉ huy bay...' },
  { key: 'levels', title: 'Trình độ bay', hint: 'VD: Cấp 1, Cấp 2, Cấp 3...' },
  { key: 'aircraftTypes', title: 'Loại máy bay', hint: 'VD: Yak-52, L-39, Su-30MK2...' },
];

export function DictAdmin() {
  const data = useAppData();
  const [editing, setEditing] = useState<{ key: DictKey; item: DictItem; isNew: boolean } | null>(null);
  const [open, setOpen] = useState(false);

  const openNew = (key: DictKey) => {
    setEditing({ key, item: { id: newId(), name: '', active: true }, isNew: true });
    setOpen(true);
  };
  const openEdit = (key: DictKey, item: DictItem) => {
    setEditing({ key, item: { ...item }, isNew: false });
    setOpen(true);
  };
  const save = () => {
    if (!editing || !editing.item.name.trim()) return;
    const key = editing.key;
    updateData((d) => {
      const list = d[key] as DictItem[];
      const next = editing.isNew
        ? [...list, editing.item]
        : list.map((x) => (x.id === editing.item.id ? editing.item : x));
      return { ...d, [key]: next } as typeof d;
    });
    toast.success('Đã lưu mục danh mục.');
    setOpen(false);
    setEditing(null);
  };
  const remove = (key: DictKey, id: string) => {
    if (!confirm('Xóa mục này? Nếu đang được dùng trong hồ sơ, mục đó sẽ hiển thị trống.')) return;
    updateData((d) => ({ ...d, [key]: (d[key] as DictItem[]).filter((x) => x.id !== id) }));
    toast.success('Đã xóa.');
  };
  const toggle = (key: DictKey, id: string, v: boolean) => {
    updateData((d) => ({
      ...d,
      [key]: (d[key] as DictItem[]).map((x) => (x.id === id ? { ...x, active: v } : x)),
    }));
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {DICTS.map(({ key, title, hint }) => {
        const items = data[key] as DictItem[];
        return (
          <Card key={key}>
            <CardContent className="pt-4 space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-semibold text-sm">{title}</div>
                  <div className="text-xs text-muted-foreground">{hint}</div>
                </div>
                <Button size="sm" variant="outline" onClick={() => openNew(key)}>
                  <Plus className="h-4 w-4 mr-1" /> Thêm
                </Button>
              </div>
              <div className="rounded-md border max-h-56 overflow-y-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tên</TableHead>
                      <TableHead className="w-20">Hiện</TableHead>
                      <TableHead className="w-24 text-right">Sửa / Xóa</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((it) => (
                      <TableRow key={it.id} className={it.active ? '' : 'opacity-50'}>
                        <TableCell>{it.name}</TableCell>
                        <TableCell>
                          <Switch checked={it.active} onCheckedChange={(v) => toggle(key, it.id, v)} />
                        </TableCell>
                        <TableCell className="text-right">
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(key, it)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => remove(key, it.id)}>
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                    {items.length === 0 && (
                      <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground text-sm">Chưa có mục nào</TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        );
      })}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? `${editing.isNew ? 'Thêm' : 'Sửa'} mục "${DICTS.find((d) => d.key === editing.key)?.title}"` : ''}
            </DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>Tên mục *</Label>
                <Input
                  value={editing.item.name}
                  onChange={(e) => setEditing({ ...editing, item: { ...editing.item, name: e.target.value } })}
                  placeholder="Nhập tên..."
                />
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="dict-item-active"
                  checked={editing.item.active}
                  onCheckedChange={(v) => setEditing({ ...editing, item: { ...editing.item, active: v } })}
                />
                <Label htmlFor="dict-item-active">Hiển thị (đưa vào ô chọn)</Label>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Hủy</Button>
            <Button onClick={save} disabled={!editing?.item.name.trim()}>Lưu</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
