import { useState } from 'react';
import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Info,
  BookOpen,
  SlidersHorizontal,
  Columns3,
  ListTree,
  Cloud,
  Smartphone,
  Bell,
  LogIn,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  newId,
  pushLocalToCloud,
  signInWithGoogle,
  signOutGoogle,
  updateData,
  useAppData,
  useSyncState,
} from '@/lib/store';
import { ExercisesAdmin } from '@/components/settings/ExercisesAdmin';
import { DictAdmin } from '@/components/settings/DictAdmin';
import { IntervalFormulaPanel } from '@/components/IntervalFormulaPanel';
import { PWAInstallButton } from '@/components/PWAControls';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import type { CustomFieldDef, FieldKind } from '@/lib/types';

type HelpText = { title: string; text: string };

function Help({ title, text }: HelpText) {
  return (
    <div className="flex gap-2 rounded-md bg-sky-50 border border-sky-200 px-3 py-2 text-sm text-sky-900">
      <Info className="h-4 w-4 mt-0.5 shrink-0" />
      <span><b>{title}</b> — {text}</span>
    </div>
  );
}

export function SettingsPage() {
  useAppData();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Cấu hình hệ thống</h1>
        <p className="text-sm text-muted-foreground">
          Mọi tùy chỉnh có hiệu lực ngay — không cần cài đặt kỹ thuật. Hệ thống tự tính lại toàn bộ ngày hết hạn sau mỗi lần lưu.
        </p>
      </div>

      <Tabs defaultValue="exercises" className="space-y-4">
        <TabsList className="flex flex-wrap h-auto gap-1">
          <TabsTrigger value="exercises" className="gap-1.5"><BookOpen className="h-4 w-4" /> Khoa mục bay</TabsTrigger>
          <TabsTrigger value="threshold" className="gap-1.5"><SlidersHorizontal className="h-4 w-4" /> Ngưỡng cảnh báo</TabsTrigger>
          <TabsTrigger value="fields" className="gap-1.5"><Columns3 className="h-4 w-4" /> Trường hồ sơ</TabsTrigger>
          <TabsTrigger value="dicts" className="gap-1.5"><ListTree className="h-4 w-4" /> Danh mục chọn</TabsTrigger>
          <TabsTrigger value="sync" className="gap-1.5"><Cloud className="h-4 w-4" /> App Offline &amp; Đồng bộ</TabsTrigger>
        </TabsList>

        <TabsContent value="exercises" className="space-y-3">
          <Help
            title="Quản lý khoa mục bay & chỉ huy bay"
            text="Thêm, đổi tên, tạm ẩn hoặc xóa khoa mục. Chỉnh công thức giãn cách chung theo trình độ (hệ số & cộng/trừ ngày) hoặc bật công tắc để đặt số ngày riêng cho từng khoa mục. Ngay khi bấm Lưu, toàn bộ ngày hết hạn và màu cảnh báo trên hệ thống tự cập nhật."
          />
          <IntervalFormulaPanel defaultOpen />
          <ExercisesAdmin />
        </TabsContent>

        <TabsContent value="threshold" className="space-y-3">
          <ThresholdTab help={Help} />
        </TabsContent>

        <TabsContent value="fields" className="space-y-3">
          <Help
            title="Tùy biến trường thông tin hồ sơ"
            text="Tạo thêm cột thông tin riêng cho PC, TVTB (VD: Số bằng phi công, ngày khám sức khỏe...). Chọn loại dữ liệu phù hợp; với 'Danh sách lựa chọn' hãy nhập các mục cách nhau bằng dấu phẩy. Dùng mũi tên để sắp xếp thứ tự hiển thị trên form và trang chi tiết."
          />
          <CustomFieldsBuilder />
        </TabsContent>

        <TabsContent value="dicts" className="space-y-3">
          <Help
            title="Quản lý danh mục chọn"
            text="Các mục ở đây xuất hiện trong các ô chọn (dropdown) khi nhập hồ sơ và nhật ký bay. Bạn có thể thêm, sửa tên, tạm ẩn (không xóa khỏi dữ liệu cũ) hoặc xóa hẳn."
          />
          <DictAdmin />
        </TabsContent>

        <TabsContent value="sync" className="space-y-3">
          <OfflineSyncTab help={Help} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function OfflineSyncTab({ help: HelpComp }: { help: typeof Help }) {
  const sync = useSyncState();
  const isOnline = useOnlineStatus();
  const [busy, setBusy] = useState(false);
  const [notifPerm, setNotifPerm] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported',
  );

  const requestNotifications = async () => {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
    if (perm === 'granted') {
      toast.success('Đã bật thông báo cảnh báo giãn cách ngay cả khi offline.');
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-primary" />
            Cài đặt App Offline (PWA)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <HelpComp
            title="Hoạt động không cần Wi-Fi / 5G"
            text="Sau khi cài về màn hình chính, toàn bộ giao diện, công thức tính giãn cách bay, nhật ký bay và cảnh báo đều chạy cục bộ 100% khi mất mạng. Mọi sửa đổi được lưu trên thiết bị và tự động đẩy lên Cloud ngay khi có mạng trở lại."
          />
          <div className="flex flex-wrap items-center gap-2">
            <PWAInstallButton showDesktopHint />
            {notifPerm !== 'unsupported' && (
              <Button
                variant="outline"
                size="sm"
                disabled={notifPerm === 'granted'}
                onClick={() => void requestNotifications()}
              >
                <Bell className="h-4 w-4 mr-1.5" />
                {notifPerm === 'granted' ? 'Đã bật thông báo cảnh báo' : 'Cho phép thông báo cảnh báo'}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Cloud className="h-4 w-4 text-primary" />
            Đồng bộ đa thiết bị
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <HelpComp
            title="Tài khoản đồng bộ"
            text="Đăng nhập cùng một tài khoản Google trên điện thoại, máy tính bảng và laptop để dữ liệu tự động đồng bộ hai chiều. Nếu mất mạng giữa chừng, các thao tác sửa vẫn lưu an toàn và tự đồng bộ khi có mạng."
          />
          <div className="rounded-md border p-3 text-sm space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Kết nối mạng:</span>
              <span className={isOnline ? 'font-medium text-emerald-700' : 'font-medium text-amber-700'}>
                {isOnline ? 'Đang trực tuyến' : 'Đang Offline'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Tài khoản:</span>
              <span className="font-medium">
                {sync.user ? (sync.user.email || sync.user.displayName) : 'Chưa đăng nhập'}
              </span>
            </div>
            {sync.user && (
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Trạng thái đồng bộ:</span>
                <span className="font-medium">
                  {sync.hasPendingWrites
                    ? 'Đang chờ / đang đồng bộ'
                    : sync.cloudHasData
                      ? `Đã đồng bộ${sync.lastSyncedAt ? ` (${sync.lastSyncedAt})` : ''}`
                      : 'Chưa đẩy dữ liệu lên Cloud'}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {!sync.user ? (
              <Button
                disabled={busy || !isOnline}
                onClick={() => {
                  setBusy(true);
                  void signInWithGoogle()
                    .then(() => toast.success('Đã đăng nhập Google.'))
                    .catch((err) =>
                      toast.error(err instanceof Error ? err.message : 'Không thể đăng nhập Google.'),
                    )
                    .finally(() => setBusy(false));
                }}
              >
                <LogIn className="h-4 w-4 mr-1.5" />
                Đăng nhập Google để đồng bộ
              </Button>
            ) : (
              <>
                <Button
                  disabled={busy || sync.isSyncing}
                  onClick={() => {
                    setBusy(true);
                    void pushLocalToCloud()
                      .then(() => toast.success('Đã đồng bộ dữ liệu hiện tại lên Cloud.'))
                      .catch(() => toast.error('Không thể đẩy dữ liệu lên Cloud.'))
                      .finally(() => setBusy(false));
                  }}
                >
                  <RefreshCw className="h-4 w-4 mr-1.5" />
                  {sync.cloudHasData ? 'Đồng bộ lại dữ liệu máy lên Cloud' : 'Khởi tạo & Đồng bộ lên Cloud'}
                </Button>
                <Button variant="outline" onClick={() => void signOutGoogle()}>
                  <LogOut className="h-4 w-4 mr-1.5" />
                  Đăng xuất
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function ThresholdTab({ help: HelpComp }: { help: typeof Help }) {
  const data = useAppData();
  const s = data.settings;
  const set = (patch: Partial<typeof s>) => updateData((d) => ({ ...d, settings: { ...d.settings, ...patch } }));

  const colors: { key: 'redColor' | 'yellowColor' | 'greenColor' | 'grayColor'; label: string; hint: string }[] = [
    { key: 'redColor', label: 'Màu Đỏ', hint: 'Đã quá giãn cách' },
    { key: 'yellowColor', label: 'Màu Vàng', hint: 'Sắp hết hạn' },
    { key: 'greenColor', label: 'Màu Xanh', hint: 'Còn hạn / an toàn' },
    { key: 'grayColor', label: 'Màu Xám', hint: 'Chưa thực hiện' },
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader><CardTitle className="text-base">Ngưỡng cảnh báo</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <HelpComp
            title="Ngưỡng vàng"
            text="Nhập số ngày: còn đúng nhiều ngày này trở xuống sẽ hiển thị màu Vàng ('Sắp hết hạn'). Còn 0 ngày hoặc âm sẽ là màu Đỏ ('Quá giãn cách'). Ví dụ: nhập 10 → còn 10 ngày trở xuống là Vàng."
          />
          <div className="space-y-1.5 max-w-xs">
            <Label>Số ngày "Sắp hết hạn (Vàng)"</Label>
            <Input
              type="number" min={0}
              value={s.yellowDays}
              onChange={(e) => set({ yellowDays: Math.max(0, Number(e.target.value) || 0) })}
            />
            <p className="text-xs text-muted-foreground">
              Hiện tại: còn ≤ {s.yellowDays} ngày → Vàng; còn ≤ 0 ngày → Đỏ.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Cảnh báo nổi bật khi có người quá hạn</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <HelpComp
            title="Banner & âm thanh"
            text="Bật banner để luôn có dải cảnh báo đỏ nổi bật ở đầu trang khi có PC, TVTB quá giãn cách. Bật âm thanh nếu muốn tiếng chuông nhắc khi mở phần mềm và có cảnh báo đỏ."
          />
          <div className="flex items-center justify-between rounded-md border p-3">
            <div>
              <div className="font-medium text-sm">Banner cảnh báo đầu trang</div>
              <div className="text-xs text-muted-foreground">Dải đỏ nổi bật liệt kê số người/khoa mục quá hạn</div>
            </div>
            <Switch checked={s.showAlertBanner} onCheckedChange={(v) => set({ showAlertBanner: v })} />
          </div>
          <div className="flex items-center justify-between rounded-md border p-3">
            <div>
              <div className="font-medium text-sm">Âm thanh nhắc cảnh báo</div>
              <div className="text-xs text-muted-foreground">Chuông ngắn khi mở phần mềm và có cảnh báo đỏ</div>
            </div>
            <Switch checked={s.alertSound} onCheckedChange={(v) => set({ alertSound: v })} />
          </div>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-base">Màu trạng thái</CardTitle>
          <p className="text-sm text-muted-foreground">Chỉnh màu hiển thị cho 4 trạng thái trên ma trận, cảnh báo và báo cáo</p>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {colors.map(({ key, label, hint }) => (
            <div key={key} className="space-y-1.5">
              <Label>{label}</Label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={s[key]}
                  onChange={(e) => set({ [key]: e.target.value })}
                  className="h-9 w-14 rounded border cursor-pointer"
                />
                <div>
                  <div className="text-sm">{s[key]}</div>
                  <div className="text-xs text-muted-foreground">{hint}</div>
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

function CustomFieldsBuilder() {
  const data = useAppData();
  const fields = data.customFields;

  const setFields = (next: CustomFieldDef[]) => updateData((d) => ({ ...d, customFields: next }));
  const patch = (id: string, p: Partial<CustomFieldDef>) =>
    setFields(fields.map((f) => (f.id === id ? { ...f, ...p } : f)));
  const move = (idx: number, dir: -1 | 1) => {
    const next = [...fields];
    const j = idx + dir;
    if (j < 0 || j >= next.length) return;
    [next[idx], next[j]] = [next[j], next[idx]];
    setFields(next);
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base">Trường thông tin mở rộng ({fields.length})</CardTitle>
        <Button
          size="sm"
          onClick={() => setFields([...fields, { id: newId(), name: '', kind: 'text', options: [] }])}
        >
          <Plus className="h-4 w-4 mr-1" /> Thêm trường
        </Button>
      </CardHeader>
      <CardContent>
        {fields.length === 0 ? (
          <p className="text-sm text-muted-foreground py-4 text-center">
            Chưa có trường nào. Bấm "Thêm trường" để tạo cột thông tin riêng cho hồ sơ.
          </p>
        ) : (
          <div className="space-y-2">
            {fields.map((f, i) => (
              <div key={f.id} className="flex flex-col lg:flex-row lg:items-center gap-2 rounded-md border p-3">
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon" className="h-7 w-7" disabled={i === 0} onClick={() => move(i, -1)}>
                    <ArrowUp className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7" disabled={i === fields.length - 1} onClick={() => move(i, 1)}>
                    <ArrowDown className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <Input
                  className="lg:w-56"
                  value={f.name}
                  placeholder="Tên cột (VD: Số bằng phi công)"
                  onChange={(e) => patch(f.id, { name: e.target.value })}
                />
                <Select value={f.kind} onValueChange={(v: FieldKind) => patch(f.id, { kind: v })}>
                  <SelectTrigger className="lg:w-44"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="text">Văn bản</SelectItem>
                    <SelectItem value="number">Số</SelectItem>
                    <SelectItem value="date">Ngày tháng</SelectItem>
                    <SelectItem value="select">Danh sách lựa chọn</SelectItem>
                  </SelectContent>
                </Select>
                {f.kind === 'select' && (
                  <Input
                    className="flex-1"
                    value={f.options.join(', ')}
                    placeholder="Các lựa chọn, cách nhau bằng dấu phẩy"
                    onChange={(e) =>
                      patch(f.id, { options: e.target.value.split(',').map((x) => x.trim()).filter(Boolean) })
                    }
                  />
                )}
                <Button
                  variant="ghost" size="icon"
                  onClick={() => {
                    if (!confirm(`Xóa trường "${f.name || 'chưa có tên'}"? Giá trị đã nhập trong hồ sơ cũng sẽ bị bỏ đi.`)) return;
                    setFields(fields.filter((x) => x.id !== f.id));
                  }}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            ))}
            <p className="text-xs text-muted-foreground">
              Thứ tự hiển thị: {fields.map((f) => f.name || '(chưa có tên)').join(' → ')}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
