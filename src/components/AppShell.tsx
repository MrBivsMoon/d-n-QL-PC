import { useState } from 'react';
import {
  LayoutDashboard,
  Grid3X3,
  Users,
  ScrollText,
  BookOpen,
  Settings,
  Plane,
  FileSpreadsheet,
  AlertTriangle,
  Cloud,
  CloudOff,
  LogIn,
  LogOut,
  RefreshCw,
  MoreHorizontal,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import {
  pushLocalToCloud,
  signInWithGoogle,
  signOutGoogle,
  useAppData,
  useSyncState,
} from '@/lib/store';
import { computePersonnelStatuses, todayStr } from '@/lib/qualification';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { PWAInstallButton } from '@/components/PWAControls';
import { Button } from '@/components/ui/button';

function AlertBanner() {
  const data = useAppData();
  const today = todayStr();
  const expiredRows = data.personnel.flatMap((p) =>
    computePersonnelStatuses(p, data.exercises, data.logs, data.settings.yellowDays, today, data.levels)
      .filter((s) => s.status === 'expired'));
  const expiredPeople = new Set(
    data.personnel
      .filter((p) => computePersonnelStatuses(p, data.exercises, data.logs, data.settings.yellowDays, today, data.levels)
        .some((s) => s.status === 'expired'))
      .map((p) => p.id),
  ).size;
  if (!data.settings.showAlertBanner || expiredRows.length === 0) return null;
  return (
    <div className="bg-red-600 text-white px-4 py-2.5 text-xs sm:text-sm font-medium flex items-center gap-2">
      <AlertTriangle className="h-4 w-4 shrink-0" />
      <span>
        CẢNH BÁO: {expiredRows.length} lượt khoa mục ĐÃ QUÁ GIÃN CÁCH thuộc {expiredPeople} PC, TVTB — kiểm tra &quot;Tổng quan&quot; hoặc &quot;Giãn cách bay&quot; để xử lý ngay.
      </span>
    </div>
  );
}

function SyncPanel() {
  const sync = useSyncState();
  const isOnline = useOnlineStatus();
  const [busy, setBusy] = useState(false);

  const handleSignIn = async () => {
    setBusy(true);
    try {
      await signInWithGoogle();
      toast.success('Đã đăng nhập Google thành công.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể đăng nhập Google. Vui lòng thử lại khi có mạng.';
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const handlePush = async () => {
    setBusy(true);
    try {
      await pushLocalToCloud();
      toast.success('Đã đồng bộ dữ liệu lên tài khoản của bạn.');
    } catch {
      toast.error('Đồng bộ chưa thành công, hệ thống sẽ tự thử lại.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="p-3 border-t space-y-2.5 bg-muted/20">
      <PWAInstallButton className="w-full justify-center" showDesktopHint />

      <div className="rounded-lg border bg-card p-2.5 space-y-2 text-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-medium">
            {isOnline ? (
              <Cloud className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            ) : (
              <CloudOff className="h-3.5 w-3.5 text-amber-600 shrink-0" />
            )}
            <span>
              {!isOnline
                ? 'Đang Offline'
                : sync.user
                  ? sync.hasPendingWrites
                    ? 'Đang đồng bộ...'
                    : sync.cloudHasData
                      ? 'Đã đồng bộ Cloud'
                      : 'Sẵn sàng đồng bộ'
                  : 'Lưu Offline trên máy'}
            </span>
          </div>
          {sync.user && sync.cloudHasData && sync.lastSyncedAt && (
            <span className="text-[11px] text-muted-foreground">{sync.lastSyncedAt}</span>
          )}
        </div>

        {sync.user ? (
          <div className="space-y-2">
            <div className="text-muted-foreground truncate" title={sync.user.email ?? undefined}>
              {sync.user.displayName || sync.user.email}
            </div>
            {!sync.cloudHasData && (
              <Button
                size="sm"
                className="w-full h-8 text-xs"
                disabled={busy || sync.isSyncing}
                onClick={() => void handlePush()}
              >
                <RefreshCw className="h-3 w-3 mr-1" />
                Đẩy dữ liệu lên Cloud
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              className="w-full h-8 text-xs justify-start px-2 text-muted-foreground"
              onClick={() => void signOutGoogle()}
            >
              <LogOut className="h-3 w-3 mr-1.5" />
              Đăng xuất đồng bộ
            </Button>
          </div>
        ) : (
          <Button
            size="sm"
            variant="outline"
            className="w-full h-8 text-xs"
            disabled={busy || !isOnline}
            onClick={() => void handleSignIn()}
          >
            <LogIn className="h-3 w-3 mr-1.5" />
            {isOnline ? 'Đăng nhập để đồng bộ' : 'Cần mạng để đăng nhập'}
          </Button>
        )}
      </div>
    </div>
  );
}

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Tổng quan', shortLabel: 'Tổng quan', icon: LayoutDashboard },
  { id: 'matrix', label: 'Giãn cách bay', shortLabel: 'Giãn cách', icon: Grid3X3 },
  { id: 'personnel', label: 'Hồ sơ PC, TVTB', shortLabel: 'Hồ sơ', icon: Users },
  { id: 'logs', label: 'Nhật ký bay', shortLabel: 'Nhật ký', icon: ScrollText },
  { id: 'exercises', label: 'Khoa mục bay', shortLabel: 'Khoa mục', icon: BookOpen },
  { id: 'excel', label: 'Excel & Sao lưu', shortLabel: 'Sao lưu', icon: FileSpreadsheet },
  { id: 'settings', label: 'Cài đặt hệ thống', shortLabel: 'Cài đặt', icon: Settings },
] as const;

export type NavId = (typeof NAV_ITEMS)[number]['id'];

const MOBILE_PRIMARY_TABS: NavId[] = ['dashboard', 'matrix', 'logs', 'personnel'];
const MOBILE_SECONDARY_TABS: NavId[] = ['exercises', 'excel', 'settings'];

interface ShellProps {
  active: NavId;
  onNavigate: (id: NavId) => void;
  children: React.ReactNode;
}

export function AppShell({ active, onNavigate, children }: ShellProps) {
  const [openMobileMore, setOpenMobileMore] = useState(false);
  const isOnline = useOnlineStatus();
  const data = useAppData();
  const today = todayStr();

  const expiredCount = data.personnel.reduce(
    (sum, p) =>
      sum +
      computePersonnelStatuses(p, data.exercises, data.logs, data.settings.yellowDays, today, data.levels).filter(
        (s) => s.status === 'expired',
      ).length,
    0,
  );

  const isSecondaryActive = MOBILE_SECONDARY_TABS.includes(active);

  return (
    <div className="flex min-h-dvh flex-col md:flex-row bg-muted/40">
      {/* Sidebar desktop */}
      <aside className="hidden md:flex w-64 shrink-0 flex-col border-r bg-card sticky top-0 h-screen">
        <div className="flex items-center gap-2 px-4 h-16 border-b">
          <Plane className="h-6 w-6 text-primary" />
          <div>
            <div className="font-bold leading-tight">Quản lý PC, TVTB</div>
            <div className="text-xs text-muted-foreground">Trình độ &amp; giãn cách bay</div>
          </div>
        </div>
        <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => onNavigate(id)}
              className={cn(
                'flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground',
                active === id ? 'bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground' : 'text-foreground/80',
              )}
            >
              <Icon className="h-4 w-4" />
              <span className="flex-1 text-left">{label}</span>
              {id === 'dashboard' && expiredCount > 0 && (
                <span className={cn(
                  'rounded-full px-1.5 py-0.5 text-[10px] font-semibold',
                  active === 'dashboard' ? 'bg-white/20 text-white' : 'bg-red-600 text-white',
                )}>
                  {expiredCount}
                </span>
              )}
            </button>
          ))}
        </nav>
        <SyncPanel />
      </aside>

      {/* Mobile sticky top bar (respects iOS notch/Dynamic Island safe-area) */}
      <header className="md:hidden sticky top-0 z-30 bg-card/95 backdrop-blur-md border-b pt-[env(safe-area-inset-top)]">
        <div className="flex items-center justify-between h-14 px-3.5 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Plane className="h-5 w-5 text-primary shrink-0" />
            <span className="font-bold truncate">Quản lý PC, TVTB</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <PWAInstallButton compact showDesktopHint />
            {isOnline ? (
              <Cloud className="h-4 w-4 text-emerald-600" aria-label="Đang trực tuyến" />
            ) : (
              <CloudOff className="h-4 w-4 text-amber-600" aria-label="Đang offline" />
            )}
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 min-w-0 pb-24 md:pb-6">
        <AlertBanner />
        <div className="p-3.5 sm:p-4 md:p-6 max-w-7xl mx-auto">{children}</div>
      </main>

      {/* Mobile bottom navigation sheet ("Thêm") */}
      {openMobileMore && (
        <div
          className="md:hidden fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px]"
          onClick={() => setOpenMobileMore(false)}
        >
          <div
            className="fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] mx-2 rounded-2xl border bg-card shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-2.5 border-b">
              <span className="font-semibold text-sm">Chức năng &amp; Đồng bộ</span>
              <button
                type="button"
                className="p-1 rounded-md hover:bg-accent"
                onClick={() => setOpenMobileMore(false)}
                aria-label="Đóng"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="p-2 grid grid-cols-3 gap-1.5">
              {NAV_ITEMS.filter((item) => MOBILE_SECONDARY_TABS.includes(item.id)).map(
                ({ id, shortLabel, icon: Icon }) => (
                  <button
                    key={id}
                    onClick={() => {
                      onNavigate(id);
                      setOpenMobileMore(false);
                    }}
                    className={cn(
                      'flex flex-col items-center justify-center gap-1 rounded-xl p-2.5 text-xs font-medium transition-colors',
                      active === id
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted/40 hover:bg-accent text-foreground',
                    )}
                  >
                    <Icon className="h-5 w-5" />
                    <span>{shortLabel}</span>
                  </button>
                ),
              )}
            </nav>
            <SyncPanel />
          </div>
        </div>
      )}

      {/* Native iOS / Android Bottom Tab Bar */}
      <nav
        aria-label="Điều hướng di động"
        className="md:hidden fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-15">
          {NAV_ITEMS.filter((item) => MOBILE_PRIMARY_TABS.includes(item.id)).map(
            ({ id, shortLabel, icon: Icon }) => {
              const isActive = active === id && !openMobileMore;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    onNavigate(id);
                    setOpenMobileMore(false);
                  }}
                  className={cn(
                    'relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors',
                    isActive ? 'text-primary' : 'text-muted-foreground',
                  )}
                >
                  <div className="relative">
                    <Icon className="h-5 w-5" />
                    {id === 'dashboard' && expiredCount > 0 && (
                      <span className="absolute -top-1.5 -right-2.5 min-w-4 h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center">
                        {expiredCount > 99 ? '99+' : expiredCount}
                      </span>
                    )}
                  </div>
                  <span>{shortLabel}</span>
                </button>
              );
            },
          )}
          <button
            type="button"
            onClick={() => setOpenMobileMore((v) => !v)}
            className={cn(
              'flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors',
              openMobileMore || isSecondaryActive ? 'text-primary' : 'text-muted-foreground',
            )}
          >
            <MoreHorizontal className="h-5 w-5" />
            <span>Thêm</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
