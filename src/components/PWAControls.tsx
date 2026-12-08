import { useState } from 'react';
import { Check, Copy, Download, QrCode, Share, Smartphone, WifiOff } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { usePWAInstall } from '@/hooks/usePWAInstall';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';

export function PWAInstallButton({
  className,
  showDesktopHint = false,
  compact = false,
}: {
  className?: string;
  showDesktopHint?: boolean;
  compact?: boolean;
}) {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isAndroid,
    isInAppBrowser,
    isIOSSafari,
    install,
  } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  if (isInstalled) {
    return null;
  }

  const appUrl =
    typeof window !== 'undefined' ? window.location.origin + '/' : '';

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      toast.success('Đã sao chép liên kết mở app trên điện thoại.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Không thể tự động sao chép, vui lòng copy URL trên thanh địa chỉ.');
    }
  };

  const handlePrimaryClick = () => {
    if (isInstallable) {
      void install();
      return;
    }
    setShowGuide(true);
  };

  if (!isInstallable && !isIOS && !isAndroid && !showDesktopHint) {
    return null;
  }

  const label = isInstallable
    ? compact
      ? 'Cài App'
      : 'Cài App về máy'
    : isIOS
      ? compact
        ? 'Cài iOS'
        : 'Cài lên iPhone / iPad'
      : isAndroid
        ? compact
          ? 'Cài Android'
          : 'Cài lên Android'
        : compact
          ? 'Cài Mobile'
          : 'Cài lên iOS & Android';

  const defaultTab = isIOS ? 'ios' : isAndroid ? 'android' : 'qr';

  return (
    <>
      <Button
        size="sm"
        variant={isInstallable ? 'default' : 'outline'}
        onClick={handlePrimaryClick}
        className={className}
      >
        {isInstallable ? (
          <Download className="h-4 w-4 mr-1.5 shrink-0" />
        ) : showDesktopHint && !isIOS && !isAndroid ? (
          <QrCode className="h-4 w-4 mr-1.5 shrink-0" />
        ) : (
          <Smartphone className="h-4 w-4 mr-1.5 shrink-0" />
        )}
        <span className="truncate">{label}</span>
      </Button>

      <Dialog open={showGuide} onOpenChange={setShowGuide}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
              <Smartphone className="h-5 w-5 text-primary shrink-0" />
              <span>Cài App trên iOS &amp; Android</span>
            </DialogTitle>
            <DialogDescription>
              Cài ra màn hình chính để sử dụng như app gốc ngay cả khi mất mạng.
            </DialogDescription>
          </DialogHeader>

          <div className="min-w-0 w-full space-y-3 text-sm">
            {isInAppBrowser && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 leading-relaxed">
                <strong>Lưu ý:</strong> Bạn đang mở trong ứng dụng nhúng (Zalo / Facebook / Messenger). Hãy chạm menu{' '}
                <strong>⋯</strong> rồi chọn <strong>Mở bằng {isIOS ? 'Safari' : 'Chrome'}</strong> trước khi cài.
              </div>
            )}

            <Tabs defaultValue={defaultTab} className="w-full min-w-0">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="qr" className="text-xs sm:text-sm">
                  Quét mã QR
                </TabsTrigger>
                <TabsTrigger value="ios" className="text-xs sm:text-sm">
                  iPhone / iPad
                </TabsTrigger>
                <TabsTrigger value="android" className="text-xs sm:text-sm">
                  Android
                </TabsTrigger>
              </TabsList>

              <TabsContent value="qr" className="mt-3 min-w-0">
                <div className="rounded-xl border bg-muted/20 p-4 flex flex-col items-center gap-3 text-center min-w-0">
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Dùng Camera iPhone hoặc ứng dụng quét QR trên Android để mở app trên điện thoại:
                  </p>
                  <div className="shrink-0 rounded-xl bg-white p-3 border shadow-sm">
                    {appUrl ? (
                      <QRCodeSVG
                        value={appUrl}
                        size={168}
                        level="M"
                        marginSize={2}
                        bgColor="#ffffff"
                        fgColor="#0f172a"
                        className="block"
                      />
                    ) : null}
                  </div>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] w-full items-center gap-2 pt-1">
                    <div
                      className="min-w-0 truncate rounded-md border bg-background px-2.5 py-1.5 text-xs font-mono text-left select-all"
                      title={appUrl}
                    >
                      {appUrl}
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="shrink-0"
                      onClick={() => void copyLink()}
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5 mr-1 text-emerald-600" />
                          <span className="text-xs">Đã chép</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 mr-1" />
                          <span className="text-xs">Sao chép</span>
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="ios" className="mt-3 min-w-0">
                <div className="rounded-xl border p-4 space-y-2.5 bg-muted/20">
                  <div className="font-semibold flex items-center gap-1.5">
                    <Share className="h-4 w-4 text-primary shrink-0" />
                    <span>Hướng dẫn cài trên iPhone / iPad</span>
                  </div>
                  {isIOS && !isIOSSafari && !isInAppBrowser && (
                    <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5">
                      iOS yêu cầu mở bằng trình duyệt <strong>Safari</strong> mới có nút thêm app ra màn hình chính.
                    </p>
                  )}
                  <ol className="list-decimal list-inside space-y-1.5 text-muted-foreground leading-relaxed">
                    <li>
                      Mở liên kết bằng trình duyệt <strong>Safari</strong>.
                    </li>
                    <li>
                      Chạm biểu tượng <strong>Chia sẻ (Share)</strong> ở thanh công cụ Safari.
                    </li>
                    <li>
                      Chọn <strong>Thêm vào Màn hình chính (Add to Home Screen)</strong> rồi bấm <strong>Thêm</strong>.
                    </li>
                  </ol>
                </div>
              </TabsContent>

              <TabsContent value="android" className="mt-3 min-w-0">
                <div className="rounded-xl border p-4 space-y-2.5 bg-muted/20">
                  <div className="font-semibold flex items-center gap-1.5">
                    <Download className="h-4 w-4 text-primary shrink-0" />
                    <span>Hướng dẫn cài trên Android</span>
                  </div>
                  {isInstallable ? (
                    <Button
                      className="w-full"
                      onClick={() => {
                        void install().then((ok) => {
                          if (ok) setShowGuide(false);
                        });
                      }}
                    >
                      <Download className="h-4 w-4 mr-2" />
                      Cài đặt ngay lên Android
                    </Button>
                  ) : (
                    <ol className="list-decimal list-inside space-y-1.5 text-muted-foreground leading-relaxed">
                      <li>
                        Mở liên kết bằng <strong>Google Chrome</strong> (hoặc Edge / Samsung Internet).
                      </li>
                      <li>
                        Bấm nút menu <strong>⋮</strong> ở góc trên bên phải trình duyệt.
                      </li>
                      <li>
                        Chọn <strong>Cài đặt ứng dụng (Install app)</strong> hoặc <strong>Thêm vào Màn hình chính</strong>.
                      </li>
                    </ol>
                  )}
                </div>
              </TabsContent>
            </Tabs>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 md:bottom-4 left-3 right-3 md:right-auto md:left-4 z-40 flex items-center justify-center md:justify-start gap-2 rounded-lg bg-amber-600 px-3 py-2 text-xs font-medium text-white shadow-lg">
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>Đang Offline — Vẫn sửa &amp; cảnh báo bình thường (tự đồng bộ khi có mạng)</span>
    </div>
  );
}
