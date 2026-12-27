import { Palette, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  Brush,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ChannelConfig, StationDataset } from '../types/thingspeak';
import { formatTaipeiChartAxis, formatTaipeiReference } from '../utils/time';

interface HistoryChartsProps {
  dataset: StationDataset | undefined;
  allDatasets: Record<string, StationDataset>;
  channels: ChannelConfig[];
  compareMode: boolean;
  onJumpToLatest?: () => void;
}

interface ComparePoint {
  bucketMs: number;
  taipeiAxis: string;
  taipeiReference: string;
  [key: string]: number | string | null;
}

interface BrushRange {
  startIndex: number;
  endIndex: number;
}

const TEMP_COLOR_KEY = 'cwa_thingspeak_temp_color_v1';
const HUM_COLOR_KEY = 'cwa_thingspeak_hum_color_v1';

const TEMP_COLOR_PRESETS = [
  { hex: '#E53935', label: '氣象紅' },
  { hex: '#EA580C', label: '暖陽橘' },
  { hex: '#D97706', label: '琥珀金' },
  { hex: '#0284C7', label: '晴空藍' },
  { hex: '#7C3AED', label: '極光紫' },
];

const HUM_COLOR_PRESETS = [
  { hex: '#16A34A', label: '翠玉綠' },
  { hex: '#0D9488', label: '湖水青' },
  { hex: '#0284C7', label: '海洋藍' },
  { hex: '#2563EB', label: '深海藍' },
  { hex: '#9333EA', label: '紫羅蘭' },
];

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `rgba(11, 87, 164, ${alpha})`;
  }
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

interface ChartColorPickerProps {
  value: string;
  presets: { hex: string; label: string }[];
  onChange: (hex: string) => void;
  ariaLabel: string;
}

function ChartColorPicker({
  value,
  presets,
  onChange,
  ariaLabel,
}: ChartColorPickerProps) {
  const normalized = value.toUpperCase();
  const isCustom = !presets.some((p) => p.hex.toUpperCase() === normalized);

  return (
    <div
      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1"
      aria-label={ariaLabel}
    >
      {presets.map((preset) => {
        const active = preset.hex.toUpperCase() === normalized;
        return (
          <button
            key={preset.hex}
            type="button"
            title={`切換為${preset.label} (${preset.hex})`}
            aria-label={`切換為${preset.label}`}
            onClick={() => onChange(preset.hex)}
            className={`h-4 w-4 cursor-pointer rounded-full transition ${
              active ? 'scale-110 ring-2 ring-slate-400 ring-offset-1' : 'opacity-80 hover:scale-110 hover:opacity-100'
            }`}
            style={{ backgroundColor: preset.hex }}
          />
        );
      })}

      {/* 自訂任意顏色選擇器 */}
      <label
        title="自訂任意折線顏色"
        className={`relative ml-0.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-md transition ${
          isCustom
            ? 'ring-2 ring-slate-400 ring-offset-1'
            : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
        }`}
        style={isCustom ? { backgroundColor: value, color: '#FFFFFF' } : undefined}
      >
        <Palette className="h-3.5 w-3.5" />
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={`${ariaLabel}（自訂選色）`}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </label>
    </div>
  );
}

export function HistoryCharts({
  dataset,
  allDatasets,
  channels,
  compareMode,
  onJumpToLatest,
}: HistoryChartsProps) {
  const gridColor = '#E2E8F0';
  const axisColor = '#64748B';
  const tooltipBg = '#FFFFFF';
  const tooltipBorder = '#CBD5E1';

  const [tempColor, setTempColor] = useState<string>(() => {
    try {
      return localStorage.getItem(TEMP_COLOR_KEY) || '#E53935';
    } catch {
      return '#E53935';
    }
  });

  const [humColor, setHumColor] = useState<string>(() => {
    try {
      return localStorage.getItem(HUM_COLOR_KEY) || '#16A34A';
    } catch {
      return '#16A34A';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(TEMP_COLOR_KEY, tempColor);
    } catch {
      // Ignore storage errors
    }
  }, [tempColor]);

  useEffect(() => {
    try {
      localStorage.setItem(HUM_COLOR_KEY, humColor);
    } catch {
      // Ignore storage errors
    }
  }, [humColor]);

  // 多站比較資料對齊（以 1 分鐘時間桶對齊各站資料）
  const compareData = useMemo<ComparePoint[]>(() => {
    if (!compareMode) return [];
    const bucketMap = new Map<number, ComparePoint>();
    let minMs = Infinity;
    let maxMs = -Infinity;

    for (const ch of channels) {
      const readings = allDatasets[ch.id]?.filteredReadings ?? [];
      for (const r of readings) {
        const bucketMs = Math.round(r.timestampMs / 60000) * 60000;
        if (bucketMs < minMs) minMs = bucketMs;
        if (bucketMs > maxMs) maxMs = bucketMs;

        let entry = bucketMap.get(bucketMs);
        if (!entry) {
          entry = {
            bucketMs,
            taipeiAxis: '',
            taipeiReference: formatTaipeiReference(bucketMs, false),
          };
          bucketMap.set(bucketMs, entry);
        }
        entry[`temp_${ch.id}`] = r.temperature;
        entry[`hum_${ch.id}`] = r.humidity;
      }
    }

    const spanMs = maxMs > minMs ? maxMs - minMs : 0;
    return Array.from(bucketMap.values())
      .sort((a, b) => a.bucketMs - b.bucketMs)
      .map((pt) => ({
        ...pt,
        taipeiAxis: formatTaipeiChartAxis(pt.bucketMs, spanMs),
      }));
  }, [allDatasets, channels, compareMode]);

  const singleReadings = dataset?.filteredReadings ?? [];
  const activeData = compareMode ? compareData : singleReadings;
  const dataLen = activeData.length;

  // 為溫度與濕度分別建立獨立陣列參考與獨立的滑桿區間狀態，確保兩邊拖曳互不干擾
  const tempData = useMemo(() => [...activeData], [activeData]);
  const humData = useMemo(() => [...activeData], [activeData]);

  const [tempBrush, setTempBrush] = useState<BrushRange | null>(null);
  const [humBrush, setHumBrush] = useState<BrushRange | null>(null);
  const [tempResetSeq, setTempResetSeq] = useState(0);
  const [humResetSeq, setHumResetSeq] = useState(0);

  const resetScopeKey = `${compareMode ? 'cmp' : dataset?.config.id ?? ''}-${dataLen}`;
  useEffect(() => {
    setTempBrush(null);
    setHumBrush(null);
  }, [resetScopeKey]);

  const lastIdx = Math.max(0, dataLen - 1);
  const tStart = tempBrush ? Math.min(tempBrush.startIndex, lastIdx) : 0;
  const tEnd = tempBrush
    ? Math.min(Math.max(tempBrush.endIndex, tStart), lastIdx)
    : lastIdx;
  const hStart = humBrush ? Math.min(humBrush.startIndex, lastIdx) : 0;
  const hEnd = humBrush
    ? Math.min(Math.max(humBrush.endIndex, hStart), lastIdx)
    : lastIdx;

  const isTempZoomed = dataLen > 1 && (tStart > 0 || tEnd < lastIdx);
  const isHumZoomed = dataLen > 1 && (hStart > 0 || hEnd < lastIdx);

  const tempVisibleCount = tEnd - tStart + 1;
  const humVisibleCount = hEnd - hStart + 1;
  const showTempDots = tempVisibleCount <= 80;
  const showHumDots = humVisibleCount <= 80;
  const showBrush = dataLen >= 2;

  if (!compareMode && singleReadings.length === 0) {
    return (
      <div className="flex min-h-[380px] flex-1 flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-base font-semibold text-slate-700">
          目前查詢條件下無相符的溫濕度紀錄
        </p>
        <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-500">
          該時間區段感測器可能處於停機未回傳的空窗期，或數值篩選門檻過嚴。
        </p>
        {onJumpToLatest && (
          <button
            type="button"
            onClick={onJumpToLatest}
            className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0B57A4] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#094786]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>跳回最新有資料時段（近 24 小時）</span>
          </button>
        )}
      </div>
    );
  }

  const stationTitle = compareMode
    ? '多測站同步比較'
    : dataset?.config.alias ?? '測站';

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4">
      {/* 上方圖表：溫度歷史趨勢圖（獨立配色 + 獨立時間滑桿，雙列固定高度標題避免拖曳跳動） */}
      <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-5">
        <div className="mb-2.5 shrink-0 space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-800">
              {stationTitle} — 溫度歷史趨勢
            </h3>

            <div className="flex flex-wrap items-center gap-2">
              {!compareMode && (
                <ChartColorPicker
                  value={tempColor}
                  presets={TEMP_COLOR_PRESETS}
                  onChange={setTempColor}
                  ariaLabel="溫度折線圖顏色設定"
                />
              )}

              {!compareMode &&
                dataset?.stats.temp.avg !== null &&
                dataset?.stats.temp.avg !== undefined && (
                  <span
                    className="rounded-lg px-2.5 py-1 font-mono text-xs font-semibold"
                    style={{
                      backgroundColor: hexToRgba(tempColor, 0.1),
                      color: tempColor,
                    }}
                  >
                    均溫 {dataset.stats.temp.avg.toFixed(2)}°C
                  </span>
                )}
            </div>
          </div>

          <div className="flex min-h-[24px] items-center justify-between gap-2">
            <p className="text-xs text-slate-500">
              台灣時間 (UTC+8) · 拖曳底部滑桿可獨立縮放區間
            </p>
            {isTempZoomed && (
              <button
                type="button"
                onClick={() => {
                  setTempBrush(null);
                  setTempResetSeq((n) => n + 1);
                }}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 transition hover:bg-slate-100"
              >
                <RotateCcw className="h-3 w-3" />
                <span>重置滑桿 ({tempVisibleCount} 筆)</span>
              </button>
            )}
          </div>
        </div>

        <div className="relative min-h-[250px] w-full flex-1 lg:min-h-0">
          <div className="absolute inset-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={tempData}
                margin={{ top: 8, right: 16, left: 0, bottom: 6 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis
                  dataKey="taipeiAxis"
                  tick={{ fontSize: 11, fill: axisColor }}
                  minTickGap={26}
                  stroke={gridColor}
                />
                <YAxis
                  domain={['auto', 'auto']}
                  padding={{ top: 14, bottom: 14 }}
                  tick={{ fontSize: 11, fill: axisColor }}
                  unit="°C"
                  width={52}
                  stroke={gridColor}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                    boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.15)',
                  }}
                  labelFormatter={(_label, payload) => {
                    const first = payload?.[0]?.payload as
                      | { taipeiReference?: string }
                      | undefined;
                    return first?.taipeiReference
                      ? `台灣時間：${first.taipeiReference}`
                      : String(_label);
                  }}
                />
                {compareMode ? (
                  <>
                    <Legend
                      verticalAlign="top"
                      height={30}
                      wrapperStyle={{ fontSize: '12px' }}
                    />
                    {channels.map((ch) => (
                      <Line
                        key={ch.id}
                        type="monotone"
                        dataKey={`temp_${ch.id}`}
                        name={`${ch.alias} 溫度 (°C)`}
                        stroke={ch.color}
                        strokeWidth={2.2}
                        dot={showTempDots ? { r: 2.5 } : false}
                        activeDot={{ r: 5 }}
                        connectNulls
                      />
                    ))}
                  </>
                ) : (
                  <>
                    {dataset?.stats.temp.avg !== null &&
                      dataset?.stats.temp.avg !== undefined && (
                        <ReferenceLine
                          y={dataset.stats.temp.avg}
                          stroke={tempColor}
                          strokeDasharray="4 4"
                          strokeOpacity={0.55}
                        />
                      )}
                    <Line
                      type="monotone"
                      dataKey="temperature"
                      name="溫度 (°C)"
                      stroke={tempColor}
                      strokeWidth={2.3}
                      dot={
                        showTempDots
                          ? { r: 3, fill: tempColor, strokeWidth: 0 }
                          : false
                      }
                      activeDot={{
                        r: 5.5,
                        fill: tempColor,
                        stroke: '#FFFFFF',
                        strokeWidth: 2,
                      }}
                      connectNulls
                    />
                  </>
                )}
                {showBrush && (
                  <Brush
                    key={`temp-brush-${resetScopeKey}-${tempResetSeq}`}
                    dataKey="taipeiAxis"
                    height={24}
                    stroke={tempColor}
                    fill={hexToRgba(tempColor, 0.08)}
                    startIndex={tStart}
                    endIndex={tEnd}
                    onChange={(range) => {
                      if (
                        typeof range?.startIndex === 'number' &&
                        typeof range?.endIndex === 'number'
                      ) {
                        setTempBrush({
                          startIndex: range.startIndex,
                          endIndex: range.endIndex,
                        });
                      }
                    }}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* 下方圖表：濕度歷史趨勢圖（獨立配色 + 獨立時間滑桿，雙列固定高度標題避免拖曳跳動） */}
      <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-5">
        <div className="mb-2.5 shrink-0 space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-bold text-slate-800">
              {stationTitle} — 濕度歷史趨勢
            </h3>

            <div className="flex flex-wrap items-center gap-2">
              {!compareMode && (
                <ChartColorPicker
                  value={humColor}
                  presets={HUM_COLOR_PRESETS}
                  onChange={setHumColor}
                  ariaLabel="濕度折線圖顏色設定"
                />
              )}

              {!compareMode &&
                dataset?.stats.humidity.avg !== null &&
                dataset?.stats.humidity.avg !== undefined && (
                  <span
                    className="rounded-lg px-2.5 py-1 font-mono text-xs font-semibold"
                    style={{
                      backgroundColor: hexToRgba(humColor, 0.1),
                      color: humColor,
                    }}
                  >
                    平均濕度 {dataset.stats.humidity.avg.toFixed(2)}%
                  </span>
                )}
            </div>
          </div>

          <div className="flex min-h-[24px] items-center justify-between gap-2">
            <p className="text-xs text-slate-500">
              相對濕度時間序列 (%) · 拖曳底部滑桿可獨立縮放區間
            </p>
            {isHumZoomed && (
              <button
                type="button"
                onClick={() => {
                  setHumBrush(null);
                  setHumResetSeq((n) => n + 1);
                }}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 transition hover:bg-slate-100"
              >
                <RotateCcw className="h-3 w-3" />
                <span>重置滑桿 ({humVisibleCount} 筆)</span>
              </button>
            )}
          </div>
        </div>

        <div className="relative min-h-[250px] w-full flex-1 lg:min-h-0">
          <div className="absolute inset-0">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={humData}
                margin={{ top: 8, right: 16, left: 0, bottom: 6 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis
                  dataKey="taipeiAxis"
                  tick={{ fontSize: 11, fill: axisColor }}
                  minTickGap={26}
                  stroke={gridColor}
                />
                <YAxis
                  domain={['auto', 'auto']}
                  padding={{ top: 14, bottom: 14 }}
                  tick={{ fontSize: 11, fill: axisColor }}
                  unit="%"
                  width={52}
                  stroke={gridColor}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    borderColor: tooltipBorder,
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                    boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.15)',
                  }}
                  labelFormatter={(_label, payload) => {
                    const first = payload?.[0]?.payload as
                      | { taipeiReference?: string }
                      | undefined;
                    return first?.taipeiReference
                      ? `台灣時間：${first.taipeiReference}`
                      : String(_label);
                  }}
                />
                {compareMode ? (
                  <>
                    <Legend
                      verticalAlign="top"
                      height={30}
                      wrapperStyle={{ fontSize: '12px' }}
                    />
                    {channels.map((ch) => (
                      <Line
                        key={ch.id}
                        type="monotone"
                        dataKey={`hum_${ch.id}`}
                        name={`${ch.alias} 濕度 (%)`}
                        stroke={ch.color}
                        strokeWidth={2.2}
                        dot={showHumDots ? { r: 2.5 } : false}
                        activeDot={{ r: 5 }}
                        connectNulls
                      />
                    ))}
                  </>
                ) : (
                  <>
                    {dataset?.stats.humidity.avg !== null &&
                      dataset?.stats.humidity.avg !== undefined && (
                        <ReferenceLine
                          y={dataset.stats.humidity.avg}
                          stroke={humColor}
                          strokeDasharray="4 4"
                          strokeOpacity={0.55}
                        />
                      )}
                    <Line
                      type="monotone"
                      dataKey="humidity"
                      name="濕度 (%)"
                      stroke={humColor}
                      strokeWidth={2.3}
                      dot={
                        showHumDots
                          ? { r: 3, fill: humColor, strokeWidth: 0 }
                          : false
                      }
                      activeDot={{
                        r: 5.5,
                        fill: humColor,
                        stroke: '#FFFFFF',
                        strokeWidth: 2,
                      }}
                      connectNulls
                    />
                  </>
                )}
                {showBrush && (
                  <Brush
                    key={`hum-brush-${resetScopeKey}-${humResetSeq}`}
                    dataKey="taipeiAxis"
                    height={24}
                    stroke={humColor}
                    fill={hexToRgba(humColor, 0.08)}
                    startIndex={hStart}
                    endIndex={hEnd}
                    onChange={(range) => {
                      if (
                        typeof range?.startIndex === 'number' &&
                        typeof range?.endIndex === 'number'
                      ) {
                        setHumBrush({
                          startIndex: range.startIndex,
                          endIndex: range.endIndex,
                        });
                      }
                    }}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>
    </div>
  );
}
