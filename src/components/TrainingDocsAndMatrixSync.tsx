import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Gauge,
  Pencil,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { newId, updateData, useAppData } from '@/lib/store';
import {
  deleteDocFile,
  formatFileSize,
  getDocFile,
  listStoredDocIds,
  saveDocFile,
} from '@/lib/docFiles';
import {
  formatVN,
  resolveChbConfig,
  todayStr,
  WEATHER_CONDITION_KEYS,
  WEATHER_SHORT_LABEL,
} from '@/lib/qualification';
import type {
  RegulationRulePreset,
  TrainingDocCategory,
  TrainingDocument,
  TrainingRegConfig,
  WeatherCondition,
} from '@/lib/types';

export const DOC_CATEGORY_KEYS: TrainingDocCategory[] = [
  'syllabus',
  'regulation',
  'intensity',
  'flight_line',
  'guide',
  'other',
];

export const DOC_CATEGORY_LABEL: Record<TrainingDocCategory, string> = {
  syllabus: 'Giáo trình huấn luyện',
  regulation: 'Quy định huấn luyện',
  intensity: 'Cường độ bay',
  flight_line: 'Dây bay',
  guide: 'Hướng dẫn',
  other: 'Tài liệu khác',
};

const CATEGORY_BADGE_CLS: Record<TrainingDocCategory, string> = {
  syllabus: 'border-blue-200 bg-blue-50 text-blue-800',
  regulation: 'border-red-200 bg-red-50 text-red-800',
  intensity: 'border-amber-200 bg-amber-50 text-amber-800',
  flight_line: 'border-indigo-200 bg-indigo-50 text-indigo-800',
  guide: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  other: 'border-slate-200 bg-slate-50 text-slate-700',
};

function sanitizePreset(p: RegulationRulePreset): RegulationRulePreset | undefined {
  const out: RegulationRulePreset = {};
  if (typeof p.yellowDays === 'number' && Number.isFinite(p.yellowDays) && p.yellowDays >= 0) {
    out.yellowDays = Math.round(p.yellowDays);
  }
  if (typeof p.dayDefaultDays === 'number' && Number.isFinite(p.dayDefaultDays) && p.dayDefaultDays > 0) {
    out.dayDefaultDays = Math.round(p.dayDefaultDays);
  }
  if (typeof p.nightDefaultDays === 'number' && Number.isFinite(p.nightDefaultDays) && p.nightDefaultDays > 0) {
    out.nightDefaultDays = Math.round(p.nightDefaultDays);
  }
  if (typeof p.specialDefaultDays === 'number' && Number.isFinite(p.specialDefaultDays) && p.specialDefaultDays > 0) {
    out.specialDefaultDays = Math.round(p.specialDefaultDays);
  }
  if (p.chbBaseDaysByWeather) {
    const chb: Partial<Record<WeatherCondition, number>> = {};
    for (const k of WEATHER_CONDITION_KEYS) {
      const val = p.chbBaseDaysByWeather[k];
      if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
        chb[k] = Math.round(val);
      }
    }
    if (Object.keys(chb).length > 0) out.chbBaseDaysByWeather = chb;
  }
  if (typeof p.intensityMaxFlightsWeek === 'number' && Number.isFinite(p.intensityMaxFlightsWeek) && p.intensityMaxFlightsWeek > 0) {
    out.intensityMaxFlightsWeek = Math.round(p.intensityMaxFlightsWeek);
  }
  if (typeof p.intensityMaxHoursMonth === 'number' && Number.isFinite(p.intensityMaxHoursMonth) && p.intensityMaxHoursMonth > 0) {
    out.intensityMaxHoursMonth = Math.round(p.intensityMaxHoursMonth * 10) / 10;
  }
  if (p.flightLinePattern?.trim()) {
    out.flightLinePattern = p.flightLinePattern.trim();
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function TrainingDocsAndMatrixSync() {
  const data = useAppData();
  const docs = useMemo(() => data.trainingDocuments ?? [], [data.trainingDocuments]);
  const chbConfig = useMemo(() => resolveChbConfig(data.chbConfig), [data.chbConfig]);
  const regConfig: TrainingRegConfig = useMemo(
    () =>
      data.trainingRegConfig ?? {
        activeRegulationName: 'Quy định mặc định hệ thống',
        intensityMaxFlightsWeek: 3,
        intensityMaxHoursMonth: 15,
        flightLinePattern: 'Dây bay chuẩn: 2 ban ngày + 1 ban đêm / tuần',
        notes: '',
      },
    [data.trainingRegConfig],
  );

  const [storedIds, setStoredIds] = useState<Set<string>>(new Set());
  const [categoryFilter, setCategoryFilter] = useState<'all' | TrainingDocCategory>('all');

  const [docDialogOpen, setDocDialogOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<TrainingDocument | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [regModalOpen, setRegModalOpen] = useState(false);
  const [draftReg, setDraftReg] = useState<TrainingRegConfig>(regConfig);
  const [draftYellow, setDraftYellow] = useState<number>(data.settings.yellowDays);
  const [draftDayDays, setDraftDayDays] = useState<number>(30);
  const [draftNightDays, setDraftNightDays] = useState<number>(45);
  const [draftSpecialDays, setDraftSpecialDays] = useState<number>(60);
  const [draftChbWeather, setDraftChbWeather] = useState<Record<WeatherCondition, number>>(
    chbConfig.baseDaysByWeather,
  );
  const [applyExerciseGroups, setApplyExerciseGroups] = useState<boolean>(false);

  const [previewDoc, setPreviewDoc] = useState<TrainingDocument | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewText, setPreviewText] = useState<string | null>(null);

  useEffect(() => {
    void listStoredDocIds().then(setStoredIds);
  }, [docs.length]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const filteredDocs = useMemo(
    () =>
      categoryFilter === 'all' ? docs : docs.filter((d) => d.category === categoryFilter),
    [docs, categoryFilter],
  );

  const openNewDoc = () => {
    setPendingFile(null);
    setEditingDoc({
      id: '',
      title: '',
      category: 'regulation',
      syllabus: 'Giáo trình PC chiến đấu',
      effectiveDate: todayStr(),
      fileName: '',
      fileSize: 0,
      mimeType: '',
      externalUrl: '',
      summary: '',
      rulePreset: {
        yellowDays: data.settings.yellowDays,
        intensityMaxFlightsWeek: regConfig.intensityMaxFlightsWeek,
        intensityMaxHoursMonth: regConfig.intensityMaxHoursMonth,
        flightLinePattern: regConfig.flightLinePattern,
      },
      createdAt: todayStr(),
    });
    setDocDialogOpen(true);
  };

  const openEditDoc = (docItem: TrainingDocument) => {
    setPendingFile(null);
    setEditingDoc({
      ...docItem,
      rulePreset: docItem.rulePreset
        ? {
            ...docItem.rulePreset,
            chbBaseDaysByWeather: docItem.rulePreset.chbBaseDaysByWeather
              ? { ...docItem.rulePreset.chbBaseDaysByWeather }
              : undefined,
          }
        : undefined,
    });
    setDocDialogOpen(true);
  };

  const handleFilePick = (file: File | null) => {
    if (!file || !editingDoc) return;
    setPendingFile(file);
    const inferredTitle = editingDoc.title.trim()
      ? editingDoc.title
      : file.name.replace(/\.[^.]+$/, '');
    setEditingDoc({
      ...editingDoc,
      title: inferredTitle,
      fileName: file.name,
      fileSize: file.size,
      mimeType: file.type || 'application/octet-stream',
    });
  };

  const saveDocument = async () => {
    if (!editingDoc || !editingDoc.title.trim()) return;
    const finalId = editingDoc.id || newId();
    const cleaned: TrainingDocument = {
      ...editingDoc,
      id: finalId,
      title: editingDoc.title.trim(),
      syllabus: editingDoc.syllabus.trim(),
      externalUrl: editingDoc.externalUrl.trim(),
      summary: editingDoc.summary.trim(),
      rulePreset: editingDoc.rulePreset ? sanitizePreset(editingDoc.rulePreset) : undefined,
    };

    if (pendingFile) {
      const ok = await saveDocFile(finalId, pendingFile);
      if (ok) {
        setStoredIds((prev) => new Set(prev).add(finalId));
      } else {
        toast.warning('Không thể lưu tệp nhị phân vào bộ nhớ cục bộ, nhưng thông tin tài liệu đã được lưu.');
      }
    }

    updateData((d) => {
      const list = d.trainingDocuments ?? [];
      const exists = list.some((x) => x.id === finalId);
      return {
        ...d,
        trainingDocuments: exists
          ? list.map((x) => (x.id === finalId ? cleaned : x))
          : [cleaned, ...list],
      };
    });

    setDocDialogOpen(false);
    setEditingDoc(null);
    setPendingFile(null);
    toast.success(`Đã lưu tài liệu "${cleaned.title}".`);
  };

  const removeDocument = async (docItem: TrainingDocument) => {
    if (!confirm(`Xóa tài liệu "${docItem.title}"?`)) return;
    await deleteDocFile(docItem.id);
    setStoredIds((prev) => {
      const next = new Set(prev);
      next.delete(docItem.id);
      return next;
    });
    updateData((d) => ({
      ...d,
      trainingDocuments: (d.trainingDocuments ?? []).filter((x) => x.id !== docItem.id),
    }));
    toast.success('Đã xóa tài liệu.');
  };

  const downloadLocalFile = async (docItem: TrainingDocument) => {
    const blob = await getDocFile(docItem.id);
    if (!blob) {
      toast.error('Tệp đính kèm được tải lên trên thiết bị khác hoặc chưa có tệp cục bộ.');
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = docItem.fileName || `${docItem.title}.bin`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const openPreview = async (docItem: TrainingDocument) => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setPreviewText(null);
    setPreviewDoc(docItem);

    const blob = await getDocFile(docItem.id);
    if (!blob) return;
    const mime = (docItem.mimeType || blob.type || '').toLowerCase();
    const isText =
      mime.startsWith('text/') ||
      /\.(txt|csv|md|json)$/i.test(docItem.fileName);
    if (isText) {
      try {
        const text = await blob.text();
        setPreviewText(text.slice(0, 50000));
        return;
      } catch {
        // Fallback to URL preview
      }
    }
    setPreviewUrl(URL.createObjectURL(blob));
  };

  const closePreview = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setPreviewText(null);
    setPreviewDoc(null);
  };

  const applyDocumentPresetToMatrices = (docItem: TrainingDocument) => {
    const preset = docItem.rulePreset;
    updateData((d) => {
      const nextSettings =
        preset?.yellowDays !== undefined
          ? { ...d.settings, yellowDays: preset.yellowDays }
          : d.settings;

      const nextExercises = d.exercises.map((ex) => {
        const grp = ex.group.toLowerCase();
        if (preset?.dayDefaultDays && grp.includes('ngày')) {
          return { ...ex, defaultDays: preset.dayDefaultDays };
        }
        if (preset?.nightDefaultDays && grp.includes('đêm')) {
          return { ...ex, defaultDays: preset.nightDefaultDays };
        }
        if (preset?.specialDefaultDays && grp.includes('đặc biệt')) {
          return { ...ex, defaultDays: preset.specialDefaultDays };
        }
        return ex;
      });

      const prevChb = resolveChbConfig(d.chbConfig);
      const nextChb = preset?.chbBaseDaysByWeather
        ? {
            ...prevChb,
            baseDaysByWeather: {
              ...prevChb.baseDaysByWeather,
              ...preset.chbBaseDaysByWeather,
            },
          }
        : prevChb;

      const prevReg = d.trainingRegConfig ?? regConfig;
      const nextReg: TrainingRegConfig = {
        activeDocId: docItem.id,
        activeRegulationName: docItem.title,
        intensityMaxFlightsWeek:
          preset?.intensityMaxFlightsWeek ?? prevReg.intensityMaxFlightsWeek,
        intensityMaxHoursMonth:
          preset?.intensityMaxHoursMonth ?? prevReg.intensityMaxHoursMonth,
        flightLinePattern:
          preset?.flightLinePattern ?? prevReg.flightLinePattern,
        notes: docItem.summary || prevReg.notes,
      };

      return {
        ...d,
        settings: nextSettings,
        exercises: nextExercises,
        chbConfig: nextChb,
        trainingRegConfig: nextReg,
      };
    });
    toast.success(`Đã áp dụng quy định "${docItem.title}" vào Ma trận tính toán & Cảnh báo.`);
  };

  const openQuickRegAdjustModal = () => {
    const dayEx = data.exercises.find((e) => e.group.toLowerCase().includes('ngày'));
    const nightEx = data.exercises.find((e) => e.group.toLowerCase().includes('đêm'));
    const specEx = data.exercises.find((e) => e.group.toLowerCase().includes('đặc biệt'));
    setDraftReg({ ...regConfig });
    setDraftYellow(data.settings.yellowDays);
    setDraftDayDays(dayEx?.defaultDays ?? 30);
    setDraftNightDays(nightEx?.defaultDays ?? 45);
    setDraftSpecialDays(specEx?.defaultDays ?? 60);
    setDraftChbWeather({ ...chbConfig.baseDaysByWeather });
    setApplyExerciseGroups(false);
    setRegModalOpen(true);
  };

  const saveQuickRegAdjust = () => {
    updateData((d) => {
      const nextExercises = applyExerciseGroups
        ? d.exercises.map((ex) => {
            const grp = ex.group.toLowerCase();
            if (grp.includes('ngày')) return { ...ex, defaultDays: Math.max(1, draftDayDays) };
            if (grp.includes('đêm')) return { ...ex, defaultDays: Math.max(1, draftNightDays) };
            if (grp.includes('đặc biệt')) return { ...ex, defaultDays: Math.max(1, draftSpecialDays) };
            return ex;
          })
        : d.exercises;

      const prevChb = resolveChbConfig(d.chbConfig);
      return {
        ...d,
        settings: {
          ...d.settings,
          yellowDays: Math.max(0, Math.round(draftYellow)),
        },
        exercises: nextExercises,
        chbConfig: {
          ...prevChb,
          baseDaysByWeather: { ...draftChbWeather },
        },
        trainingRegConfig: {
          ...draftReg,
          intensityMaxFlightsWeek: Math.max(0, Math.round(draftReg.intensityMaxFlightsWeek)),
          intensityMaxHoursMonth: Math.max(0, Math.round(draftReg.intensityMaxHoursMonth * 10) / 10),
        },
      };
    });
    setRegModalOpen(false);
    toast.success('Đã cập nhật quy định cường độ, dây bay và ma trận tính toán.');
  };

  const setPresetNum = (
    key: keyof Omit<RegulationRulePreset, 'chbBaseDaysByWeather' | 'flightLinePattern'>,
    raw: string,
  ) => {
    if (!editingDoc) return;
    const val = raw.trim() === '' ? undefined : Number(raw);
    setEditingDoc({
      ...editingDoc,
      rulePreset: {
        ...(editingDoc.rulePreset ?? {}),
        [key]: val !== undefined && Number.isFinite(val) ? val : undefined,
      },
    });
  };

  return (
    <Card id="section-docs" className="border-primary/20">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base font-semibold flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-primary" />
              Tài liệu, Hướng dẫn, Quy định cường độ &amp; Dây bay theo Giáo trình
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-0.5">
              Tải lên giáo trình, văn bản hướng dẫn, quy định cường độ bay, dây bay và đồng bộ nhanh thông số vào Ma trận tính toán giãn cách
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={openQuickRegAdjustModal}>
              <SlidersHorizontal className="h-3.5 w-3.5 mr-1.5" />
              Điều chỉnh ma trận theo quy định
            </Button>
            <Button size="sm" onClick={openNewDoc}>
              <Upload className="h-3.5 w-3.5 mr-1.5" />
              Tải tài liệu / Quy định
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Quy định hiện hành đang áp dụng cho Ma trận tính toán */}
        <div className="rounded-lg border bg-emerald-50/60 border-emerald-200 p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-emerald-950">
              <Gauge className="h-4 w-4 text-emerald-700 shrink-0" />
              <span>Quy định đang áp dụng cho Ma trận tính toán:</span>
              <span className="text-primary">{regConfig.activeRegulationName || 'Chưa chọn'}</span>
            </div>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 text-xs text-emerald-900 hover:bg-emerald-100"
              onClick={openQuickRegAdjustModal}
            >
              <Pencil className="h-3 w-3 mr-1" /> Chỉnh thông số
            </Button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            <div className="rounded bg-white/85 border border-emerald-200/80 px-2.5 py-1.5">
              <div className="text-muted-foreground">Cường độ tối đa</div>
              <div className="font-semibold text-foreground mt-0.5">
                {regConfig.intensityMaxFlightsWeek} ban/tuần · {regConfig.intensityMaxHoursMonth} giờ/tháng
              </div>
            </div>
            <div className="rounded bg-white/85 border border-emerald-200/80 px-2.5 py-1.5 sm:col-span-2">
              <div className="text-muted-foreground">Tổ chức dây bay</div>
              <div className="font-semibold text-foreground mt-0.5 truncate" title={regConfig.flightLinePattern}>
                {regConfig.flightLinePattern || '—'}
              </div>
            </div>
            <div className="rounded bg-white/85 border border-emerald-200/80 px-2.5 py-1.5">
              <div className="text-muted-foreground">Ngưỡng Vàng / CHB ngày GĐ</div>
              <div className="font-semibold text-foreground mt-0.5">
                {data.settings.yellowDays} ngày / CHB {chbConfig.baseDaysByWeather.day_simple} ngày
              </div>
            </div>
          </div>
        </div>

        {/* Bộ lọc danh mục tài liệu */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
              categoryFilter === 'all'
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-background hover:bg-muted'
            }`}
          >
            Tất cả ({docs.length})
          </button>
          {DOC_CATEGORY_KEYS.map((cat) => {
            const count = docs.filter((d) => d.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                  categoryFilter === cat
                    ? 'bg-primary text-primary-foreground border-primary font-medium'
                    : 'bg-background hover:bg-muted text-muted-foreground'
                }`}
              >
                {DOC_CATEGORY_LABEL[cat]} ({count})
              </button>
            );
          })}
        </div>

        {/* Danh sách tài liệu */}
        {filteredDocs.length === 0 ? (
          <div className="rounded-md border border-dashed py-8 text-center text-sm text-muted-foreground">
            Chưa có tài liệu nào trong nhóm này. Nhấn &quot;Tải tài liệu / Quy định&quot; để thêm mới.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {filteredDocs.map((docItem) => {
              const hasLocal = storedIds.has(docItem.id);
              const isApplied = regConfig.activeDocId === docItem.id;
              const p = docItem.rulePreset;
              return (
                <div
                  key={docItem.id}
                  className={`rounded-lg border p-3.5 flex flex-col justify-between gap-2.5 transition-colors ${
                    isApplied ? 'border-emerald-400 bg-emerald-50/25' : 'bg-card hover:bg-muted/15'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline" className={`text-[11px] ${CATEGORY_BADGE_CLS[docItem.category]}`}>
                          {DOC_CATEGORY_LABEL[docItem.category]}
                        </Badge>
                        {isApplied && (
                          <Badge className="text-[11px] bg-emerald-600 hover:bg-emerald-600 text-white">
                            <CheckCircle2 className="h-3 w-3 mr-1" /> Đang áp dụng
                          </Badge>
                        )}
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        {docItem.effectiveDate ? `Hiệu lực: ${formatVN(docItem.effectiveDate)}` : ''}
                      </span>
                    </div>

                    <div className="font-semibold text-sm leading-snug">{docItem.title}</div>
                    <div className="text-xs text-muted-foreground">
                      Giáo trình: <b>{docItem.syllabus || 'Chung'}</b>
                      {docItem.fileName && (
                        <>
                          {' '}· Tệp: <span className="font-mono">{docItem.fileName}</span> ({formatFileSize(docItem.fileSize)})
                        </>
                      )}
                    </div>
                    {docItem.summary && (
                      <p className="text-xs text-muted-foreground leading-relaxed">{docItem.summary}</p>
                    )}

                    {p && (
                      <div className="flex flex-wrap gap-1.5 pt-1 text-[11px]">
                        {p.dayDefaultDays !== undefined && (
                          <span className="rounded bg-sky-50 border border-sky-200 text-sky-900 px-1.5 py-0.5">
                            Bay ngày: {p.dayDefaultDays}d
                          </span>
                        )}
                        {p.nightDefaultDays !== undefined && (
                          <span className="rounded bg-indigo-50 border border-indigo-200 text-indigo-900 px-1.5 py-0.5">
                            Bay đêm: {p.nightDefaultDays}d
                          </span>
                        )}
                        {p.yellowDays !== undefined && (
                          <span className="rounded bg-amber-50 border border-amber-200 text-amber-900 px-1.5 py-0.5">
                            Cảnh báo vàng: {p.yellowDays}d
                          </span>
                        )}
                        {p.intensityMaxFlightsWeek !== undefined && (
                          <span className="rounded bg-muted border px-1.5 py-0.5">
                            Cường độ: {p.intensityMaxFlightsWeek} ban/tuần
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t">
                    <div className="flex flex-wrap items-center gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs"
                        onClick={() => openPreview(docItem)}
                      >
                        <Eye className="h-3.5 w-3.5 mr-1" />
                        {hasLocal ? 'Xem tài liệu' : 'Chi tiết'}
                      </Button>
                      {hasLocal && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-xs"
                          onClick={() => downloadLocalFile(docItem)}
                        >
                          <Download className="h-3.5 w-3.5 mr-1" /> Tải về
                        </Button>
                      )}
                      {docItem.externalUrl && (
                        <a
                          href={docItem.externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md border px-2 h-7 text-xs hover:bg-muted"
                        >
                          <ExternalLink className="h-3 w-3" /> Liên kết
                        </a>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      {p && (
                        <Button
                          type="button"
                          size="sm"
                          variant={isApplied ? 'secondary' : 'default'}
                          className="h-7 px-2.5 text-xs"
                          onClick={() => applyDocumentPresetToMatrices(docItem)}
                        >
                          <RefreshCw className="h-3 w-3 mr-1" />
                          Áp dụng vào Ma trận
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7"
                        title="Sửa tài liệu"
                        onClick={() => openEditDoc(docItem)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-destructive"
                        title="Xóa tài liệu"
                        onClick={() => removeDocument(docItem)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>

      {/* Dialog Tải lên / Sửa Tài liệu & Quy định */}
      <Dialog open={docDialogOpen} onOpenChange={setDocDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingDoc?.id ? 'Sửa tài liệu / quy định' : 'Tải lên tài liệu, hướng dẫn & quy định'}
            </DialogTitle>
          </DialogHeader>
          {editingDoc && (
            <div className="grid gap-3.5 sm:grid-cols-2 py-1">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Tên tài liệu / quy định *</Label>
                <Input
                  value={editingDoc.title}
                  onChange={(e) => setEditingDoc({ ...editingDoc, title: e.target.value })}
                  placeholder="VD: Quy định giãn cách bay & dây bay mùa huấn luyện 2026"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Phân loại tài liệu</Label>
                <Select
                  value={editingDoc.category}
                  onValueChange={(v) =>
                    setEditingDoc({ ...editingDoc, category: v as TrainingDocCategory })
                  }
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {DOC_CATEGORY_KEYS.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {DOC_CATEGORY_LABEL[cat]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Giáo trình / Đối tượng áp dụng</Label>
                <Input
                  value={editingDoc.syllabus}
                  onChange={(e) => setEditingDoc({ ...editingDoc, syllabus: e.target.value })}
                  placeholder="VD: Giáo trình PC chiến đấu, CHB..."
                />
              </div>
              <div className="space-y-1.5">
                <Label>Ngày ban hành / hiệu lực</Label>
                <Input
                  type="date"
                  value={editingDoc.effectiveDate}
                  onChange={(e) => setEditingDoc({ ...editingDoc, effectiveDate: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Liên kết tài liệu trực tuyến (tùy chọn)</Label>
                <Input
                  value={editingDoc.externalUrl}
                  onChange={(e) => setEditingDoc({ ...editingDoc, externalUrl: e.target.value })}
                  placeholder="https://... (nếu chia sẻ qua đám mây)"
                />
              </div>

              {/* Chọn file từ thiết bị */}
              <div className="space-y-1.5 sm:col-span-2 rounded-md border bg-muted/20 p-3">
                <Label className="flex items-center gap-1.5">
                  <FileText className="h-4 w-4 text-primary" />
                  Đính kèm tệp tài liệu (PDF, Word, Excel, Ảnh, TXT — lưu offline trên thiết bị)
                </Label>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.png,.jpg,.jpeg"
                    className="hidden"
                    onChange={(e) => handleFilePick(e.target.files?.[0] ?? null)}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="h-3.5 w-3.5 mr-1.5" /> Chọn tệp từ máy
                  </Button>
                  {editingDoc.fileName ? (
                    <span className="text-xs font-mono text-primary">
                      {editingDoc.fileName} ({formatFileSize(editingDoc.fileSize)})
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">Chưa chọn tệp</span>
                  )}
                </div>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label>Tóm tắt nội dung quy định, cường độ, dây bay</Label>
                <Input
                  value={editingDoc.summary}
                  onChange={(e) => setEditingDoc({ ...editingDoc, summary: e.target.value })}
                  placeholder="VD: Bay ngày 30d, Bay đêm 45d, tối đa 3 ban/tuần..."
                />
              </div>

              {/* Thông số quy chuẩn đính kèm để 1-click áp dụng vào ma trận */}
              <div className="sm:col-span-2 rounded-md border p-3 space-y-3 bg-sky-50/40 border-sky-200">
                <div>
                  <div className="text-sm font-semibold text-sky-950">
                    Thông số ma trận đi kèm (tùy chọn — để áp dụng tự động vào hệ thống)
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Khi nhập các thông số này, bạn có thể bấm &quot;Áp dụng vào Ma trận&quot; bất kỳ lúc nào khi quy định thay đổi.
                  </p>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-4">
                  <div className="space-y-1">
                    <Label className="text-xs">Cảnh báo vàng (ngày)</Label>
                    <Input
                      type="number"
                      min={0}
                      value={editingDoc.rulePreset?.yellowDays ?? ''}
                      onChange={(e) => setPresetNum('yellowDays', e.target.value)}
                      placeholder="10"
                      className="h-8 text-xs bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Bay ngày gốc (ngày)</Label>
                    <Input
                      type="number"
                      min={1}
                      value={editingDoc.rulePreset?.dayDefaultDays ?? ''}
                      onChange={(e) => setPresetNum('dayDefaultDays', e.target.value)}
                      placeholder="30"
                      className="h-8 text-xs bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Bay đêm gốc (ngày)</Label>
                    <Input
                      type="number"
                      min={1}
                      value={editingDoc.rulePreset?.nightDefaultDays ?? ''}
                      onChange={(e) => setPresetNum('nightDefaultDays', e.target.value)}
                      placeholder="45"
                      className="h-8 text-xs bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Đặc biệt gốc (ngày)</Label>
                    <Input
                      type="number"
                      min={1}
                      value={editingDoc.rulePreset?.specialDefaultDays ?? ''}
                      onChange={(e) => setPresetNum('specialDefaultDays', e.target.value)}
                      placeholder="60"
                      className="h-8 text-xs bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Cường độ (ban/tuần)</Label>
                    <Input
                      type="number"
                      min={1}
                      value={editingDoc.rulePreset?.intensityMaxFlightsWeek ?? ''}
                      onChange={(e) => setPresetNum('intensityMaxFlightsWeek', e.target.value)}
                      placeholder="3"
                      className="h-8 text-xs bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Giờ tối đa / tháng</Label>
                    <Input
                      type="number"
                      min={1}
                      step="0.5"
                      value={editingDoc.rulePreset?.intensityMaxHoursMonth ?? ''}
                      onChange={(e) => setPresetNum('intensityMaxHoursMonth', e.target.value)}
                      placeholder="15"
                      className="h-8 text-xs bg-white"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label className="text-xs">Quy định dây bay</Label>
                    <Input
                      value={editingDoc.rulePreset?.flightLinePattern ?? ''}
                      onChange={(e) =>
                        setEditingDoc({
                          ...editingDoc,
                          rulePreset: {
                            ...(editingDoc.rulePreset ?? {}),
                            flightLinePattern: e.target.value,
                          },
                        })
                      }
                      placeholder="VD: 2 ban ngày + 1 ban đêm / tuần"
                      className="h-8 text-xs bg-white"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDocDialogOpen(false)}>
              Hủy
            </Button>
            <Button onClick={saveDocument} disabled={!editingDoc?.title.trim()}>
              <Plus className="h-4 w-4 mr-1" /> Lưu tài liệu
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Xem trước tài liệu */}
      <Dialog open={Boolean(previewDoc)} onOpenChange={(v) => { if (!v) closePreview(); }}>
        <DialogContent className="max-w-3xl max-h-[88vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between gap-2 pr-6">
              <span className="truncate">{previewDoc?.title ?? ''}</span>
              {previewDoc && (
                <Badge variant="outline" className={CATEGORY_BADGE_CLS[previewDoc.category]}>
                  {DOC_CATEGORY_LABEL[previewDoc.category]}
                </Badge>
              )}
            </DialogTitle>
          </DialogHeader>

          {previewDoc && (
            <div className="space-y-3 flex-1 overflow-y-auto">
              <div className="rounded-md border bg-muted/20 p-3 text-xs space-y-1">
                <div>
                  <b>Giáo trình:</b> {previewDoc.syllabus || 'Chung'} ·{' '}
                  <b>Hiệu lực:</b> {previewDoc.effectiveDate ? formatVN(previewDoc.effectiveDate) : '—'}
                </div>
                {previewDoc.summary && <div><b>Nội dung tóm tắt:</b> {previewDoc.summary}</div>}
                {previewDoc.fileName && (
                  <div>
                    <b>Tệp đính kèm:</b> <span className="font-mono">{previewDoc.fileName}</span> ({formatFileSize(previewDoc.fileSize)})
                  </div>
                )}
              </div>

              {previewText !== null ? (
                <pre className="rounded-md border bg-card p-3 text-xs font-mono whitespace-pre-wrap max-h-[50vh] overflow-y-auto">
                  {previewText}
                </pre>
              ) : previewUrl ? (
                previewDoc.mimeType.startsWith('image/') ||
                /\.(png|jpg|jpeg|gif|webp)$/i.test(previewDoc.fileName) ? (
                  <div className="rounded-md border p-2 bg-muted/10 flex justify-center">
                    <img
                      src={previewUrl}
                      alt={previewDoc.title}
                      className="max-h-[52vh] object-contain rounded"
                    />
                  </div>
                ) : previewDoc.mimeType.includes('pdf') || /\.pdf$/i.test(previewDoc.fileName) ? (
                  <iframe
                    src={previewUrl}
                    title={previewDoc.title}
                    className="w-full h-[55vh] rounded-md border bg-white"
                  />
                ) : (
                  <div className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground space-y-2">
                    <p>Định dạng tệp <b>{previewDoc.fileName}</b> không hỗ trợ xem trực tiếp trên trình duyệt.</p>
                    <Button size="sm" onClick={() => downloadLocalFile(previewDoc)}>
                      <Download className="h-4 w-4 mr-1.5" /> Tải tệp về máy để mở
                    </Button>
                  </div>
                )
              ) : (
                <div className="rounded-md border border-dashed p-6 text-center text-xs text-muted-foreground">
                  {previewDoc.fileName
                    ? 'Tệp nhị phân được đính kèm trên thiết bị gốc. Bạn vẫn có thể xem tóm tắt, liên kết hoặc áp dụng thông số quy định vào Ma trận.'
                    : 'Tài liệu này lưu thông tin quy định và thông số ma trận (chưa đính kèm tệp nhị phân).'}
                </div>
              )}
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            {previewDoc && storedIds.has(previewDoc.id) && (
              <Button variant="outline" onClick={() => downloadLocalFile(previewDoc)}>
                <Download className="h-4 w-4 mr-1.5" /> Tải xuống
              </Button>
            )}
            {previewDoc?.rulePreset && (
              <Button
                onClick={() => {
                  applyDocumentPresetToMatrices(previewDoc);
                  closePreview();
                }}
              >
                <RefreshCw className="h-4 w-4 mr-1.5" /> Áp dụng vào Ma trận
              </Button>
            )}
            <Button variant="secondary" onClick={closePreview}>
              Đóng
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog điều chỉnh nhanh Ma trận tính toán & Quy định cường độ / dây bay */}
      <Dialog open={regModalOpen} onOpenChange={setRegModalOpen}>
        <DialogContent className="max-w-xl max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Điều chỉnh Ma trận tính toán theo Quy định &amp; Giáo trình</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-1">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Tên quy định / giáo trình đang áp dụng</Label>
                <Input
                  value={draftReg.activeRegulationName}
                  onChange={(e) =>
                    setDraftReg({ ...draftReg, activeRegulationName: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>Cường độ tối đa (ban / tuần)</Label>
                <Input
                  type="number"
                  min={0}
                  value={draftReg.intensityMaxFlightsWeek}
                  onChange={(e) =>
                    setDraftReg({
                      ...draftReg,
                      intensityMaxFlightsWeek: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>Giới hạn giờ bay / tháng (giờ)</Label>
                <Input
                  type="number"
                  min={0}
                  step="0.5"
                  value={draftReg.intensityMaxHoursMonth}
                  onChange={(e) =>
                    setDraftReg({
                      ...draftReg,
                      intensityMaxHoursMonth: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Tổ chức dây bay theo quy định</Label>
                <Input
                  value={draftReg.flightLinePattern}
                  onChange={(e) =>
                    setDraftReg({ ...draftReg, flightLinePattern: e.target.value })
                  }
                  placeholder="VD: Dây bay chuẩn: 2 ban ngày + 1 ban đêm / tuần"
                />
              </div>
            </div>

            <div className="rounded-md border p-3 space-y-3 bg-muted/20">
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-semibold">Ngưỡng cảnh báo &amp; Giãn cách CHB gốc</div>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label className="text-xs">Ngưỡng Vàng (ngày)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={draftYellow}
                    onChange={(e) => setDraftYellow(Math.max(0, Number(e.target.value) || 0))}
                    className="h-8 text-xs bg-white"
                  />
                </div>
                {WEATHER_CONDITION_KEYS.map((w) => (
                  <div key={w} className="space-y-1">
                    <Label className="text-xs">CHB {WEATHER_SHORT_LABEL[w]} (ngày)</Label>
                    <Input
                      type="number"
                      min={1}
                      value={draftChbWeather[w]}
                      onChange={(e) =>
                        setDraftChbWeather((prev) => ({
                          ...prev,
                          [w]: Math.max(1, Number(e.target.value) || 1),
                        }))
                      }
                      className="h-8 text-xs bg-white"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-md border p-3 space-y-2.5 bg-sky-50/40 border-sky-200">
              <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyExerciseGroups}
                  onChange={(e) => setApplyExerciseGroups(e.target.checked)}
                />
                <span>Đồng bộ giãn cách gốc hàng loạt cho các nhóm Khoa mục bay</span>
              </label>
              {applyExerciseGroups && (
                <div className="grid gap-2.5 sm:grid-cols-3 pt-1">
                  <div className="space-y-1">
                    <Label className="text-xs">Nhóm Bay ngày (ngày)</Label>
                    <Input
                      type="number"
                      min={1}
                      value={draftDayDays}
                      onChange={(e) => setDraftDayDays(Math.max(1, Number(e.target.value) || 1))}
                      className="h-8 text-xs bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Nhóm Bay đêm (ngày)</Label>
                    <Input
                      type="number"
                      min={1}
                      value={draftNightDays}
                      onChange={(e) => setDraftNightDays(Math.max(1, Number(e.target.value) || 1))}
                      className="h-8 text-xs bg-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Nhóm Đặc biệt (ngày)</Label>
                    <Input
                      type="number"
                      min={1}
                      value={draftSpecialDays}
                      onChange={(e) => setDraftSpecialDays(Math.max(1, Number(e.target.value) || 1))}
                      className="h-8 text-xs bg-white"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRegModalOpen(false)}>
              Hủy
            </Button>
            <Button onClick={saveQuickRegAdjust}>Lưu &amp; Cập nhật Ma trận</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
