import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Đã xảy ra lỗi không xác định.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string; operationType?: string; path?: string };
        if (parsed && parsed.error) {
          friendly = `Lỗi đồng bộ dữ liệu (${parsed.operationType ?? 'sync'} tại ${parsed.path ?? 'cloud'}): ${parsed.error}`;
        }
      } catch {
        // giữ nguyên message gốc
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-muted/40 p-4">
          <div className="max-w-md w-full rounded-xl border bg-card p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 text-destructive font-semibold">
              <AlertTriangle className="h-5 w-5" />
              <span>Không thể xử lý thao tác</span>
            </div>
            <p className="text-sm text-muted-foreground break-words">{friendly}</p>
            <Button onClick={() => window.location.reload()} className="w-full">
              <RotateCcw className="h-4 w-4 mr-2" />
              Tải lại ứng dụng
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
