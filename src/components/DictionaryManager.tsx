import { Plus, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { useState } from 'react';

export interface Column<T> {
  key: string;
  header: string;
  render: (item: T) => React.ReactNode;
}

interface DictManagerProps<T extends { id: string; active: boolean }> {
  items: T[];
  title: string;
  onChange: (items: T[]) => void;
  makeItem: () => T;
  fields: Column<T>[];
  editForm: (item: T, set: (patch: Partial<T>) => void) => React.ReactNode;
  formKey: string;
}

export function DictionaryManager<T extends { id: string; active: boolean }>({
  items, title, onChange, makeItem, fields, editForm, formKey,
}: DictManagerProps<T>) {
  const [editing, setEditing] = useState<T | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [open, setOpen] = useState(false);

  const openNew = () => {
    setEditing(makeItem());
    setIsNew(true);
    setOpen(true);
  };
  const openEdit = (item: T) => {
    setEditing({ ...item });
    setIsNew(false);
    setOpen(true);
  };
  const save = () => {
    if (!editing) return;
    if (isNew) {
      onChange([...items, editing]);
    } else {
      onChange(items.map((it) => (it.id === editing.id ? editing : it)));
    }
    setOpen(false);
    setEditing(null);
  };
  const remove = (id: string) => {
    if (!confirm('Xóa mục này? Dữ liệu liên quan sẽ không hiển thị đúng nếu còn được sử dụng.')) return;
    onChange(items.filter((it) => it.id !== id));
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">{title}</h3>
        <Button size="sm" onClick={openNew}><Plus className="h-4 w-4 mr-1" /> Thêm</Button>
      </div>
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              {fields.map((f) => (
                <TableHead key={f.key}>{f.header}</TableHead>
              ))}
              <TableHead className="w-24">Kích hoạt</TableHead>
              <TableHead className="w-24 text-right">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.length === 0 && (
              <TableRow>
                <TableCell colSpan={fields.length + 2} className="text-center text-muted-foreground">
                  Chưa có dữ liệu
                </TableCell>
              </TableRow>
            )}
            {items.map((item) => (
              <TableRow key={item.id}>
                {fields.map((f) => (
                  <TableCell key={f.key}>{f.render(item)}</TableCell>
                ))}
                <TableCell>
                  <Switch
                    checked={item.active}
                    onCheckedChange={(v) =>
                      onChange(items.map((it) => (it.id === item.id ? { ...it, active: v } : it)))
                    }
                  />
                </TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="icon" onClick={() => openEdit(item)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => remove(item.id)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{isNew ? 'Thêm' : 'Sửa'} {title.toLowerCase()}</DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="space-y-3">
              {editForm(editing, (patch) => setEditing({ ...editing, ...patch }))}
              <div className="flex items-center gap-2">
                <Switch
                  id="dict-active"
                  checked={editing.active}
                  onCheckedChange={(v) => setEditing({ ...editing, active: v })}
                />
                <Label htmlFor="dict-active">Kích hoạt (hiển thị)</Label>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Hủy</Button>
            <Button onClick={save}>Lưu</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <span data-form-key={formKey} className="hidden" />
    </div>
  );
}
