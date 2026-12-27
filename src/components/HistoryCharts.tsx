import { RotateCcw } from 'lucide-react';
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

export function HistoryCharts({
  dataset,
  allDatasets,
  channels,
  compareMode,
}: HistoryChartsProps) {
  const gridColor = '#E2E8F0';
  const axisColor = '#64748B';
  const tooltipBg = '#FFFFFF';
  const tooltipBorder = '#CBD5E1';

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
        <p className="mt-1 text-xs text-slate-500">
          請嘗試放寬日期時間區間、調整最新筆數或清除數值篩選門檻。
        </p>
      </div>
    );
  }

  const stationTitle = compareMode
    ? '多測站同步比較'
    : dataset?.config.alias ?? '測站';

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4">
      {/* 上方圖表：溫度歷史趨勢圖（獨立時間滑桿，不設 syncId） */}
      <section className="flex min-h-0 min-w-0 flex-1 flex-col rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-800">
              {stationTitle} — 溫度歷史趨勢
            </h3>
            <p className="text-xs text-slate-500">
              台灣當地時間 (UTC+8) · 拖曳底部溫度時間滑桿可獨立縮放檢視區間
            </p>
          </div>
          <div className="flex items-center gap-2">
            {isTempZoomed && (
              <button
                type="button"
                onClick={() => setTempBrush(null)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100"
              >
                <RotateCcw className="h-3 w-3" />
                <span>重置溫度滑桿 ({tempVisibleCount} 筆)</span>
              </button>
            )}
            {!compareMode &&
              dataset?.stats.temp.avg !== null &&
              dataset?.stats.temp.avg !== undefined && (
                <span className="rounded-lg bg-rose-50 px-2.5 py-1 font-mono text-xs font-semibold text-rose-700">
                  均溫 {dataset.stats.temp.avg.toFixed(2)}°C
                </span>
              )}
          </div>
        </div>

        <div className="relative min-h-[260px] w-full flex-1">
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
                        stroke="#F43F5E"
                        strokeDasharray="4 4"
                        strokeOpacity={0.6}
                      />
                    )}
                  <Line
                    type="monotone"
                    dataKey="temperature"
                    name="溫度 (°C)"
                    stroke="#E53935"
                    strokeWidth={2.3}
                    dot={showTempDots ? { r: 3, fill: '#E53935', strokeWidth: 0 } : false}
                    activeDot={{
                      r: 5.5,
                      fill: '#E53935',
                      stroke: '#FFFFFF',
                      strokeWidth: 2,
                    }}
                    connectNulls
                  />
                </>
              )}
              {showBrush && (
                <Brush
                  key={`temp-brush-${resetScopeKey}`}
                  dataKey="taipeiAxis"
                  height={24}
                  stroke="#E53935"
                  fill="#FFF5F5"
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

      {/* 下方圖表：濕度歷史趨勢圖（獨立時間滑桿，不設 syncId） */}
      <section className="flex min-h-0 min-w-0 flex-1 flex-col rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-800">
              {stationTitle} — 濕度歷史趨勢
            </h3>
            <p className="text-xs text-slate-500">
              相對濕度時間序列 (%) · 拖曳底部濕度時間滑桿可獨立縮放檢視區間
            </p>
          </div>
          <div className="flex items-center gap-2">
            {isHumZoomed && (
              <button
                type="button"
                onClick={() => setHumBrush(null)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-100"
              >
                <RotateCcw className="h-3 w-3" />
                <span>重置濕度滑桿 ({humVisibleCount} 筆)</span>
              </button>
            )}
            {!compareMode &&
              dataset?.stats.humidity.avg !== null &&
              dataset?.stats.humidity.avg !== undefined && (
                <span className="rounded-lg bg-emerald-50 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-700">
                  平均濕度 {dataset.stats.humidity.avg.toFixed(2)}%
                </span>
              )}
          </div>
        </div>

        <div className="relative min-h-[260px] w-full flex-1">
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
                        stroke="#10B981"
                        strokeDasharray="4 4"
                        strokeOpacity={0.6}
                      />
                    )}
                  <Line
                    type="monotone"
                    dataKey="humidity"
                    name="濕度 (%)"
                    stroke="#16A34A"
                    strokeWidth={2.3}
                    dot={showHumDots ? { r: 3, fill: '#16A34A', strokeWidth: 0 } : false}
                    activeDot={{
                      r: 5.5,
                      fill: '#16A34A',
                      stroke: '#FFFFFF',
                      strokeWidth: 2,
                    }}
                    connectNulls
                  />
                </>
              )}
              {showBrush && (
                <Brush
                  key={`hum-brush-${resetScopeKey}`}
                  dataKey="taipeiAxis"
                  height={24}
                  stroke="#16A34A"
                  fill="#F0FDF4"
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
