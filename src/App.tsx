import { useState, useEffect, useRef } from 'react';
import { AppShell, type NavId } from '@/components/AppShell';
import { OfflineIndicator } from '@/components/PWAControls';
import { DashboardPage } from '@/pages/DashboardPage';
import { MatrixPage } from '@/pages/MatrixPage';
import { PersonnelPage } from '@/pages/PersonnelPage';
import { PersonnelDetailPage } from '@/pages/PersonnelDetailPage';
import { LogsPage } from '@/pages/LogsPage';
import { ExercisesPage } from '@/pages/ExercisesPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { ExcelPage } from '@/pages/ExcelPage';
import { useAppData, useSyncState } from '@/lib/store';
import { computePersonnelStatuses, todayStr } from '@/lib/qualification';

/** Chuông ngắn và thông báo cục bộ khi mở phần mềm (hoạt động cả offline) nếu có cảnh báo đỏ. */
function useAlertSound() {
  const data = useAppData();
  const played = useRef(false);
  const notified = useRef(false);
  const today = todayStr();

  const expiredRows = data.personnel.flatMap((p) =>
    computePersonnelStatuses(p, data.exercises, data.logs, data.settings.yellowDays, today, data.levels)
      .filter((s) => s.status === 'expired'));
  const hasExpired = expiredRows.length > 0;

  useEffect(() => {
    if (!data.settings.alertSound || played.current || !hasExpired) return;
    played.current = true;
    try {
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
      osc.start();
      osc.stop(ctx.currentTime + 0.4);
    } catch {
      // âm thanh không khả dụng thì bỏ qua
    }
  }, [data.settings.alertSound, hasExpired]);

  useEffect(() => {
    if (notified.current || !hasExpired || !data.settings.showAlertBanner) return;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    notified.current = true;
    try {
      new Notification('Cảnh báo giãn cách bay PC, TVTB', {
        body: `Hiện có ${expiredRows.length} lượt khoa mục đã quá giãn cách. Mở ứng dụng để kiểm tra.`,
        icon: '/pwa-192x192.png',
      });
    } catch {
      // bỏ qua nếu trình duyệt yêu cầu ServiceWorker notification
    }
  }, [hasExpired, expiredRows.length, data.settings.showAlertBanner]);
}

function App() {
  useAlertSound();
  const sync = useSyncState();
  const [page, setPage] = useState<NavId>('dashboard');
  const [detailId, setDetailId] = useState<string | null>(null);

  if (sync.fatalError) {
    throw sync.fatalError;
  }

  return (
    <>
      <AppShell active={page} onNavigate={(id) => { setPage(id); setDetailId(null); }}>
        {page === 'dashboard' && <DashboardPage />}
        {page === 'matrix' && <MatrixPage />}
        {page === 'personnel' && (
          detailId
            ? <PersonnelDetailPage personId={detailId} onBack={() => setDetailId(null)} />
            : <PersonnelPage onOpenDetail={setDetailId} />
        )}
        {page === 'logs' && <LogsPage />}
        {page === 'exercises' && <ExercisesPage />}
        {page === 'settings' && <SettingsPage />}
        {page === 'excel' && <ExcelPage />}
      </AppShell>
      <OfflineIndicator />
    </>
  );
}

export default App;
