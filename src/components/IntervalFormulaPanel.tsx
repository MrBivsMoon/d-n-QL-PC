import { useMemo, useState } from 'react';
import {
  Calculator,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Sliders,
  X,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import { updateData, useAppData } from '@/lib/store';
import {
  explainChbDays,
  explainEffectiveDays,
  resolveChbConfig,
  WEATHER_CONDITION_KEYS,
  WEATHER_CONDITION_LABEL,
  WEATHER_SHORT_LABEL,
} from '@/lib/qualification';
import type { Exercise, ProficiencyLevel, WeatherCondition } from '@/lib/types';

function LevelMultiplierInput({
  value,
  label,
  onCommit,
}: {
  value: number;
  label: string;
  onCommit: (val: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  const [prevProp, setPrevProp] = useState(value);

  if (prevProp !== value) {
    setPrevProp(value);
    setDraft(String(value));
  }

  const commit = () => {
    const num = Number(draft);
    const clamped =
      Number.isFinite(num) && num > 0
        ? Math.max(0.1, Math.min(10, Math.round(num * 100) / 100))
        : 1;
    setDraft(String(clamped));
    if (clamped !== value) onCommit(clamped);
  };

  return (
    <Input
      type="number"
      min={0.1}
      max={10}
      step={0.1}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
      }}
      className="h-8 w-22 text-right text-xs"
      aria-label={label}
    />
  );
}

function LevelOffsetInput({
  value,
  label,
  onCommit,
}: {
  value: number;
  label: string;
  onCommit: (val: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  const [prevProp, setPrevProp] = useState(value);

  if (prevProp !== value) {
    setPrevProp(value);
    setDraft(String(value));
  }

  const commit = () => {
    const num = Number(draft);
    const clamped = Number.isFinite(num)
      ? Math.max(-365, Math.min(365, Math.round(num)))
      : 0;
    setDraft(String(clamped));
    if (clamped !== value) onCommit(clamped);
  };

  return (
    <Input
      type="number"
      min={-365}
      max={365}
      step={1}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
      }}
      className="h-8 w-22 text-right text-xs"
      aria-label={label}
    />
  );
}

function PositiveDaysInput({
  value,
  label,
  onCommit,
}: {
  value: number;
  label: string;
  onCommit: (val: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  const [prevProp, setPrevProp] = useState(value);

  if (prevProp !== value) {
    setPrevProp(value);
    setDraft(String(value));
  }

  const commit = () => {
    const num = Number(draft);
    const clamped = Number.isFinite(num) && num >= 1 ? Math.min(3650, Math.round(num)) : value;
    setDraft(String(clamped));
    if (clamped !== value) onCommit(clamped);
  };

  return (
    <Input
      type="number"
      min={1}
      max={3650}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
      }}
      className="h-8 w-20 text-right text-xs font-semibold"
      aria-label={label}
    />
  );
}

function MatrixCellInput({
  value,
  isOverride,
  onSetOverride,
  onClearOverride,
}: {
  value: number;
  isOverride: boolean;
  onSetOverride: (days: number) => void;
  onClearOverride: () => void;
}) {
  const [draft, setDraft] = useState(String(value));
  const [prevProp, setPrevProp] = useState(value);

  if (prevProp !== value) {
    setPrevProp(value);
    setDraft(String(value));
  }

  const commit = () => {
    const num = Number(draft);
    const clamped = Number.isFinite(num) && num >= 1 ? Math.min(3650, Math.round(num)) : value;
    setDraft(String(clamped));
    if (clamped !== value) {
      onSetOverride(clamped);
    }
  };

  return (
    <div className="flex flex-col items-center gap-0.5">
      <div className="flex items-center gap-1">
        <Input
          type="number"
          min={1}
          max={3650}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          }}
          className={`h-7 w-16 text-center text-xs px-1 ${
            isOverride ? 'border-primary bg-primary/5 font-semibold' : ''
          }`}
        />
        {isOverride && (
          <button
            type="button"
            title="Xóa quy định riêng, quay về dùng công thức theo trình độ"
            onClick={onClearOverride}
            className="text-muted-foreground hover:text-destructive p-0.5"
          >
            <X className="h-3 w-3" />
          </button>
        )}
      </div>
      <span
        className={`text-[10px] ${
          isOverride ? 'text-primary font-medium' : 'text-muted-foreground'
        }`}
      >
        {isOverride ? 'Riêng' : 'Theo CT'}
      </span>
    </div>
  );
}

function DefaultDaysInlineInput({
  exercise,
  onCommit,
}: {
  exercise: Exercise;
  onCommit: (days: number) => void;
}) {
  const [draft, setDraft] = useState(String(exercise.defaultDays));
  const [prevProp, setPrevProp] = useState(exercise.defaultDays);

  if (prevProp !== exercise.defaultDays) {
    setPrevProp(exercise.defaultDays);
    setDraft(String(exercise.defaultDays));
  }

  const commit = () => {
    const num = Number(draft);
    const clamped =
      Number.isFinite(num) && num >= 1 ? Math.min(3650, Math.round(num)) : exercise.defaultDays;
    setDraft(String(clamped));
    if (clamped !== exercise.defaultDays) onCommit(clamped);
  };

  return (
    <Input
      type="number"
      min={1}
      max={3650}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
      }}
      className="h-7 w-16 text-center text-xs px-1"
    />
  );
}

export function IntervalFormulaPanel({
  defaultOpen = true,
  defaultMode = 'exercise',
  defaultShowMatrix = false,
  title = 'Công thức tính & Điều chỉnh ma trận giãn cách theo trình độ',
}: {
  defaultOpen?: boolean;
  defaultMode?: 'exercise' | 'chb';
  defaultShowMatrix?: boolean;
  title?: string;
}) {
  const data = useAppData();
  const [open, setOpen] = useState(defaultOpen);
  const [mode, setMode] = useState<'exercise' | 'chb'>(defaultMode);
  const [showMatrix, setShowMatrix] = useState(defaultShowMatrix);

  const activeLevels = useMemo(
    () => [...data.levels].filter((l) => l.active).sort((a, b) => a.rank - b.rank),
    [data.levels],
  );
  const activeExercises = useMemo(
    () => data.exercises.filter((e) => e.active),
    [data.exercises],
  );

  const chbConfig = useMemo(() => resolveChbConfig(data.chbConfig), [data.chbConfig]);

  const [simExId, setSimExId] = useState<string>('');
  const [simLvId, setSimLvId] = useState<string>('');

  const effectiveSimEx =
    activeExercises.find((e) => e.id === simExId) ?? activeExercises[0] ?? data.exercises[0];
  const effectiveSimLv =
    activeLevels.find((l) => l.id === simLvId) ?? activeLevels[0] ?? data.levels[0];

  const simExplanation =
    effectiveSimEx && effectiveSimLv
      ? explainEffectiveDays(effectiveSimEx, effectiveSimLv.id, data.levels)
      : null;

  const updateLevelRule = (
    levelId: string,
    patch: { intervalMultiplier?: number; intervalOffsetDays?: number },
  ) => {
    updateData((d) => ({
      ...d,
      levels: d.levels.map((l) => (l.id === levelId ? { ...l, ...patch } : l)),
    }));
    toast.success('Đã cập nhật quy tắc giãn cách theo trình độ và tính lại toàn hệ thống.');
  };

  const resetLevelRule = (levelId: string) => {
    updateData((d) => ({
      ...d,
      levels: d.levels.map((l) =>
        l.id === levelId ? { ...l, intervalMultiplier: 1, intervalOffsetDays: 0 } : l,
      ),
    }));
    toast.success('Đã đặt lại hệ số trình độ về mặc định (×1.0, +0 ngày).');
  };

  const updateChbBaseWeather = (weather: WeatherCondition, days: number) => {
    updateData((d) => {
      const prev = resolveChbConfig(d.chbConfig);
      return {
        ...d,
        chbConfig: {
          ...prev,
          baseDaysByWeather: {
            ...prev.baseDaysByWeather,
            [weather]: days,
          },
        },
      };
    });
    toast.success(`Đã cập nhật giãn cách CHB gốc (${WEATHER_CONDITION_LABEL[weather]}) = ${days} ngày.`);
  };

  const updateChbLevelRule = (
    levelId: string,
    patch: { multiplier?: number; offsetDays?: number },
  ) => {
    updateData((d) => {
      const prev = resolveChbConfig(d.chbConfig);
      const exists = prev.levelRules.some((r) => r.levelId === levelId);
      const nextRules = exists
        ? prev.levelRules.map((r) => (r.levelId === levelId ? { ...r, ...patch } : r))
        : [
            ...prev.levelRules,
            {
              levelId,
              multiplier: patch.multiplier ?? 1,
              offsetDays: patch.offsetDays ?? 0,
            },
          ];
      return {
        ...d,
        chbConfig: {
          ...prev,
          levelRules: nextRules,
        },
      };
    });
    toast.success('Đã cập nhật công thức giãn cách CHB theo trình độ.');
  };

  const resetChbLevelRule = (levelId: string) => {
    updateChbLevelRule(levelId, { multiplier: 1, offsetDays: 0 });
  };

  const setExerciseDefaultDays = (exId: string, days: number) => {
    updateData((d) => ({
      ...d,
      exercises: d.exercises.map((e) => (e.id === exId ? { ...e, defaultDays: days } : e)),
    }));
    toast.success('Đã cập nhật giãn cách gốc khoa mục.');
  };

  const setExerciseLevelOverride = (exId: string, levelId: string, days: number) => {
    updateData((d) => ({
      ...d,
      exercises: d.exercises.map((e) => {
        if (e.id !== exId) return e;
        const has = e.perLevel.some((p) => p.levelId === levelId);
        return {
          ...e,
          perLevel: has
            ? e.perLevel.map((p) => (p.levelId === levelId ? { ...p, days } : p))
            : [...e.perLevel, { levelId, days }],
        };
      }),
    }));
    toast.success('Đã lưu giãn cách riêng cho cặp khoa mục – trình độ.');
  };

  const clearExerciseLevelOverride = (exId: string, levelId: string) => {
    updateData((d) => ({
      ...d,
      exercises: d.exercises.map((e) =>
        e.id === exId
          ? { ...e, perLevel: e.perLevel.filter((p) => p.levelId !== levelId) }
          : e,
      ),
    }));
    toast.success('Đã bỏ quy định riêng; quay về dùng công thức chung theo trình độ.');
  };

  return (
    <Card className="border-primary/25">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-primary shrink-0" />
            <CardTitle className="text-base">{title}</CardTitle>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex rounded-md border bg-muted/30 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setMode('exercise');
                  if (!open) setOpen(true);
                }}
                className={`px-2.5 py-1 rounded-sm font-medium transition-colors ${
                  mode === 'exercise' ? 'bg-card shadow-xs text-primary' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                Khoa mục bay
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('chb');
                  if (!open) setOpen(true);
                }}
                className={`px-2.5 py-1 rounded-sm font-medium transition-colors flex items-center gap-1 ${
                  mode === 'chb' ? 'bg-primary text-primary-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Chỉ huy bay (CHB)
              </button>
            </div>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 gap-1 text-xs"
              onClick={() => setOpen((v) => !v)}
            >
              {open ? (
                <>
                  Thu gọn <ChevronUp className="h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  Mở công thức <ChevronDown className="h-3.5 w-3.5" />
                </>
              )}
            </Button>
          </div>
        </div>
      </CardHeader>

      {open && mode === 'exercise' && (
        <CardContent className="space-y-4">
          {/* 1. Công thức chuẩn Khoa mục */}
          <div className="rounded-lg border bg-sky-50/70 border-sky-200 p-3.5 space-y-2 text-sm text-sky-950">
            <div className="font-semibold flex items-center gap-1.5 text-sky-900">
              <Calculator className="h-4 w-4 shrink-0" />
              Công thức tính ngày hết hạn &amp; trạng thái giãn cách khoa mục
            </div>
            <div className="grid gap-1.5 text-xs sm:text-sm font-mono bg-white/80 rounded-md border border-sky-200/80 p-2.5">
              <div>
                <span className="font-semibold text-primary">1) Giãn cách áp dụng</span>{' '}
                = <span className="underline decoration-dotted">Quy định riêng (nếu có)</span>{' '}
                <i>hoặc</i>{' '}
                <span className="font-semibold">
                  max(1, round(Giãn cách gốc × Hệ số trình độ) + Cộng/Trừ ngày)
                </span>
              </div>
              <div>
                <span className="font-semibold text-primary">2) Ngày hết hạn</span>{' '}
                = Ngày bay &quot;Đạt&quot; gần nhất + Giãn cách áp dụng
              </div>
              <div>
                <span className="font-semibold text-primary">3) Số ngày còn lại</span>{' '}
                = Ngày hết hạn − Hôm nay{' '}
                <span className="text-muted-foreground font-sans text-xs">
                  (≤ 0: Đỏ quá hạn · 1 → {data.settings.yellowDays} ngày: Vàng sắp hết hạn · &gt;{' '}
                  {data.settings.yellowDays} ngày: Xanh còn hạn)
                </span>
              </div>
            </div>

            {effectiveSimEx && effectiveSimLv && simExplanation && (
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                <span className="font-medium text-sky-900">Tính thử nhanh:</span>
                <Select value={effectiveSimEx.id} onValueChange={setSimExId}>
                  <SelectTrigger className="h-7 w-52 bg-white text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {activeExercises.map((e) => (
                      <SelectItem key={e.id} value={e.id}>
                        {e.code} ({e.defaultDays}d) - {e.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={effectiveSimLv.id} onValueChange={setSimLvId}>
                  <SelectTrigger className="h-7 w-32 bg-white text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {activeLevels.map((l) => (
                      <SelectItem key={l.id} value={l.id}>
                        {l.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <span className="rounded bg-white px-2 py-1 border border-sky-200 font-semibold text-primary">
                  ⇒ {simExplanation.formulaText}
                </span>
              </div>
            )}
          </div>

          {/* 2. Bảng điều chỉnh quy tắc theo trình độ */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-semibold flex items-center gap-1.5">
                  <Sliders className="h-4 w-4 text-primary" />
                  Điều chỉnh hệ số &amp; số ngày giãn cách theo trình độ phi công
                </div>
                <p className="text-xs text-muted-foreground">
                  Áp dụng tự động cho các khoa mục chưa đặt số ngày riêng. Thay đổi có hiệu lực ngay lập tức trên toàn hệ thống.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 text-xs"
                onClick={() => setShowMatrix((v) => !v)}
              >
                {showMatrix ? 'Ẩn bảng chi tiết Khoa mục × Trình độ' : 'Chỉnh chi tiết Khoa mục × Trình độ'}
              </Button>
            </div>

            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>Trình độ</TableHead>
                    <TableHead className="text-right">Nhân sự</TableHead>
                    <TableHead className="text-right">Hệ số nhân (×)</TableHead>
                    <TableHead className="text-right">Cộng / Trừ (ngày)</TableHead>
                    <TableHead>
                      Ví dụ áp dụng ({effectiveSimEx ? `${effectiveSimEx.code}: ${effectiveSimEx.defaultDays}d` : '—'})
                    </TableHead>
                    <TableHead className="text-right w-20">Đặt lại</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activeLevels.map((lv: ProficiencyLevel) => {
                    const count = data.personnel.filter((p) => p.levelId === lv.id).length;
                    const mult = lv.intervalMultiplier ?? 1;
                    const off = lv.intervalOffsetDays ?? 0;
                    const exInfo = effectiveSimEx
                      ? explainEffectiveDays(effectiveSimEx, lv.id, data.levels)
                      : null;
                    const isDefault = mult === 1 && off === 0;
                    return (
                      <TableRow key={lv.id}>
                        <TableCell className="font-medium">{lv.name}</TableCell>
                        <TableCell className="text-right text-muted-foreground">{count}</TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex justify-end">
                            <LevelMultiplierInput
                              value={mult}
                              label={`Hệ số giãn cách cho ${lv.name}`}
                              onCommit={(val) => updateLevelRule(lv.id, { intervalMultiplier: val })}
                            />
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex justify-end">
                            <LevelOffsetInput
                              value={off}
                              label={`Cộng trừ ngày cho ${lv.name}`}
                              onCommit={(val) => updateLevelRule(lv.id, { intervalOffsetDays: val })}
                            />
                          </div>
                        </TableCell>
                        <TableCell className="text-xs">
                          {exInfo ? (
                            <span className={exInfo.mode === 'override' ? 'text-amber-700 font-medium' : 'text-foreground'}>
                              {exInfo.formulaText}
                            </span>
                          ) : '—'}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            disabled={isDefault}
                            title="Đặt lại về mặc định (×1.0, +0 ngày)"
                            onClick={() => resetLevelRule(lv.id)}
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </div>

          {showMatrix && (
            <div className="space-y-2 border-t pt-3">
              <div>
                <div className="text-sm font-semibold">
                  Bảng giãn cách chi tiết (Khoa mục × Trình độ)
                </div>
                <p className="text-xs text-muted-foreground">
                  Ô đánh dấu <b>Theo CT</b> đang tự tính theo hệ số/ngày ở trên; gõ trực tiếp vào ô bất kỳ để đặt quy định riêng (<b>Riêng</b>), hoặc bấm <b>×</b> để quay lại công thức.
                </p>
              </div>
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40">
                      <TableHead className="min-w-[180px]">Khoa mục</TableHead>
                      <TableHead className="text-center">Gốc (ngày)</TableHead>
                      {activeLevels.map((lv) => (
                        <TableHead key={lv.id} className="text-center min-w-[105px]">
                          {lv.name}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {activeExercises.map((ex) => (
                      <TableRow key={ex.id}>
                        <TableCell>
                          <div className="font-medium text-xs">{ex.code}</div>
                          <div className="text-xs text-muted-foreground">{ex.name}</div>
                        </TableCell>
                        <TableCell className="text-center">
                          <div className="inline-flex justify-center">
                            <DefaultDaysInlineInput
                              exercise={ex}
                              onCommit={(days) => setExerciseDefaultDays(ex.id, days)}
                            />
                          </div>
                        </TableCell>
                        {activeLevels.map((lv) => {
                          const info = explainEffectiveDays(ex, lv.id, data.levels);
                          return (
                            <TableCell key={lv.id} className="text-center">
                              <MatrixCellInput
                                value={info.appliedDays}
                                isOverride={info.mode === 'override'}
                                onSetOverride={(days) => setExerciseLevelOverride(ex.id, lv.id, days)}
                                onClearOverride={() => clearExerciseLevelOverride(ex.id, lv.id)}
                              />
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </CardContent>
      )}

      {open && mode === 'chb' && (
        <CardContent className="space-y-4">
          {/* Công thức CHB theo điều kiện khí tượng & trình độ */}
          <div className="rounded-lg border bg-indigo-50/60 border-indigo-200 p-3.5 space-y-2 text-sm text-indigo-950">
            <div className="font-semibold flex items-center gap-1.5 text-indigo-900">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              Công thức tính giãn cách Chỉ huy bay (CHB) theo điều kiện khí tượng &amp; trình độ
            </div>
            <div className="grid gap-1.5 text-xs sm:text-sm font-mono bg-white/85 rounded-md border border-indigo-200/80 p-2.5">
              <div>
                <span className="font-semibold text-primary">1) Giãn cách CHB (theo ĐKKT)</span>{' '}
                ={' '}
                <span className="font-semibold">
                  max(1, round(Giãn cách CHB gốc theo ĐKKT × Hệ số CHB trình độ) + Cộng/Trừ ngày CHB)
                </span>
              </div>
              <div>
                <span className="font-semibold text-primary">2) Ngày hết hạn CHB</span>{' '}
                = Ngày CHB &quot;Đạt&quot; gần nhất (cùng ĐKKT) + Giãn cách CHB áp dụng
              </div>
              <div>
                <span className="font-semibold text-primary">3) Nguồn ghi nhận</span>{' '}
                = Nhật ký bay đạt của các khoa mục nhóm &quot;Chỉ huy bay&quot; phân loại theo 4 ĐKKT (Ngày GĐ, Ngày PT, Đêm GĐ, Đêm PT)
              </div>
            </div>
          </div>

          {/* Giãn cách CHB gốc theo 4 điều kiện khí tượng */}
          <div className="space-y-2">
            <div className="text-sm font-semibold">
              1. Giãn cách CHB gốc theo điều kiện khí tượng (ngày)
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {WEATHER_CONDITION_KEYS.map((w) => (
                <div key={w} className="rounded-md border bg-muted/20 p-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold">{WEATHER_CONDITION_LABEL[w]}</div>
                    <div className="text-[11px] text-muted-foreground">{WEATHER_SHORT_LABEL[w]}</div>
                  </div>
                  <PositiveDaysInput
                    value={chbConfig.baseDaysByWeather[w]}
                    label={`Giãn cách CHB gốc ${WEATHER_CONDITION_LABEL[w]}`}
                    onCommit={(days) => updateChbBaseWeather(w, days)}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Điều chỉnh công thức CHB theo trình độ */}
          <div className="space-y-2">
            <div>
              <div className="text-sm font-semibold">
                2. Điều chỉnh công thức giãn cách CHB theo trình độ
              </div>
              <p className="text-xs text-muted-foreground">
                Thay đổi Hệ số nhân hoặc Cộng/Trừ ngày cho từng trình độ sẽ tự động tính lại hạn CHB trên cả 4 điều kiện khí tượng.
              </p>
            </div>
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40">
                    <TableHead>Trình độ</TableHead>
                    <TableHead className="text-right">Hệ số CHB (×)</TableHead>
                    <TableHead className="text-right">Cộng / Trừ (ngày)</TableHead>
                    {WEATHER_CONDITION_KEYS.map((w) => (
                      <TableHead key={w} className="text-center text-xs whitespace-nowrap">
                        {WEATHER_SHORT_LABEL[w]}
                      </TableHead>
                    ))}
                    <TableHead className="text-right w-16">Đặt lại</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activeLevels.map((lv) => {
                    const rule = chbConfig.levelRules.find((r) => r.levelId === lv.id);
                    const mult = rule?.multiplier ?? 1;
                    const off = rule?.offsetDays ?? 0;
                    const isDefault = mult === 1 && off === 0;
                    return (
                      <TableRow key={lv.id}>
                        <TableCell className="font-medium">{lv.name}</TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex justify-end">
                            <LevelMultiplierInput
                              value={mult}
                              label={`Hệ số CHB cho ${lv.name}`}
                              onCommit={(val) => updateChbLevelRule(lv.id, { multiplier: val })}
                            />
                          </div>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex justify-end">
                            <LevelOffsetInput
                              value={off}
                              label={`Cộng trừ ngày CHB cho ${lv.name}`}
                              onCommit={(val) => updateChbLevelRule(lv.id, { offsetDays: val })}
                            />
                          </div>
                        </TableCell>
                        {WEATHER_CONDITION_KEYS.map((w) => {
                          const info = explainChbDays(w, lv.id, data.chbConfig, data.levels);
                          return (
                            <TableCell key={w} className="text-center font-semibold text-xs text-primary">
                              {info.appliedDays} ngày
                            </TableCell>
                          );
                        })}
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            disabled={isDefault}
                            title="Đặt lại công thức CHB về mặc định"
                            onClick={() => resetChbLevelRule(lv.id)}
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </div>
        </CardContent>
      )}
    </Card>
  );
}
