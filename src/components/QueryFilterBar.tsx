import {
  BarChart3,
  CalendarClock,
  Download,
  Filter,
  GitCompareArrows,
  RotateCcw,
  Table2,
} from 'lucide-react';
import { useState } from 'react';
import type { QueryOptions } from '../types/thingspeak';
import {
  formatTaipeiMinute,
  getDefaultTaipeiRangeInputs,
  msToTaipeiInput,
} from '../utils/time';

export type DataViewTab = 'charts' | 'table';

interface QueryFilterBarProps {
  query: QueryOptions;
  onChangeQuery: (updater: (prev: QueryOptions) => QueryOptions) => void;
  activeTab: DataViewTab;
  onChangeTab: (tab: DataViewTab) => void;
  compareMode: boolean;
  onToggleCompare: () => void;
  stationCount: number;
  totalCount: number;
  filteredCount: number;
  earliestMs: number | null;
  latestMs: number | null;
  onExportCsv: () => void;
}

const RESULT_PRESETS = [30, 60, 120, 300, 800];
const AVERAGE_OPTIONS = [
  { value: 0, label: '原始逐筆' },
  { value: 10, label: '10 分鐘平均' },
  { value: 30, label: '30 分鐘平均' },
  { value: 60, label: '1 小時平均' },
  { value: 240, label: '4 小時平均' },
];

function clampDateTimeStr(val: string, minStr?: string, maxStr?: string): string {
  if (!val) return val;
  let next = val;
  if (minStr && next < minStr) next = minStr;
  if (maxStr && next > maxStr) next = maxStr;
  return next;
}

export function QueryFilterBar({
  query,
  onChangeQuery,
  activeTab,
  onChangeTab,
  compareMode,
  onToggleCompare,
  stationCount,
  totalCount,
  filteredCount,
  earliestMs,
  latestMs,
  onExportCsv,
}: QueryFilterBarProps) {
  const [showThresholdFilter, setShowThresholdFilter] = useState(false);

  const hasThresholds =
    query.tempMin !== '' ||
    query.tempMax !== '' ||
    query.humMin !== '' ||
    query.humMax !== '';

  // 動態計算允許選取的最早與最晚台灣時間（禁止選取未來時間與首筆資料之前的時間）
  const upperBoundMs = latestMs ? Math.min(latestMs, Date.now()) : Date.now();
  const minTaipei = earliestMs ? msToTaipeiInput(earliestMs) : undefined;
  const maxTaipei = msToTaipeiInput(upperBoundMs);

  const startInputMax =
    query.endTaipei && query.endTaipei < maxTaipei ? query.endTaipei : maxTaipei;
  const endInputMin =
    query.startTaipei && (!minTaipei || query.startTaipei > minTaipei)
      ? query.startTaipei
      : minTaipei;

  const applyQuickRangeHours = (hours: number) => {
    const { start, end } = getDefaultTaipeiRangeInputs(hours, upperBoundMs);
    onChangeQuery((prev) => ({
      ...prev,
      mode: 'range',
      startTaipei: clampDateTimeStr(start, minTaipei, maxTaipei),
      endTaipei: clampDateTimeStr(end, minTaipei, maxTaipei),
    }));
  };

  const handleStartChange = (raw: string) => {
    if (!raw) return;
    const clampedStart = clampDateTimeStr(raw, minTaipei, maxTaipei);
    onChangeQuery((prev) => {
      const nextEnd =
        prev.endTaipei && prev.endTaipei < clampedStart
          ? clampedStart
          : clampDateTimeStr(prev.endTaipei, minTaipei, maxTaipei);
      return {
        ...prev,
        startTaipei: clampedStart,
        endTaipei: nextEnd,
      };
    });
  };

  const handleEndChange = (raw: string) => {
    if (!raw) return;
    const clampedEnd = clampDateTimeStr(raw, minTaipei, maxTaipei);
    onChangeQuery((prev) => {
      const nextStart =
        prev.startTaipei && prev.startTaipei > clampedEnd
          ? clampedEnd
          : clampDateTimeStr(prev.startTaipei, minTaipei, maxTaipei);
      return {
        ...prev,
        startTaipei: nextStart,
        endTaipei: clampedEnd,
      };
    });
  };

  const clearThresholds = () => {
    onChangeQuery((prev) => ({
      ...prev,
      tempMin: '',
      tempMax: '',
      humMin: '',
      humMax: '',
    }));
  };

  return (
    <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-4">
      {/* 第一排：圖表/表格切換 + 多站比較 + 匯出 CSV */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-100 pb-3">
        <div className="flex w-full rounded-xl bg-slate-100 p-1 sm:inline-flex sm:w-auto">
          <button
            type="button"
            onClick={() => onChangeTab('charts')}
            className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:flex-none ${
              activeTab === 'charts'
                ? 'bg-white text-[#0B57A4] shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span>歷史趨勢圖表</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('table')}
            className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:flex-none ${
              activeTab === 'table'
                ? 'bg-white text-[#0B57A4] shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Table2 className="h-3.5 w-3.5" />
            <span>數據明細表 ({filteredCount})</span>
          </button>
        </div>

        <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto sm:gap-2">
          {activeTab === 'charts' && stationCount > 1 && (
            <button
              type="button"
              onClick={onToggleCompare}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                compareMode
                  ? 'border-[#0B57A4] bg-[#0B57A4] text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <GitCompareArrows className="h-3.5 w-3.5" />
              <span>{compareMode ? '多站疊圖比較中' : '多站疊圖比較'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowThresholdFilter((v) => !v)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
              hasThresholds || showThresholdFilter
                ? 'border-amber-400 bg-amber-50 text-amber-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Filter className="h-3.5 w-3.5" />
            <span>數值篩選{hasThresholds ? ' (已啟用)' : ''}</span>
          </button>

          <button
            type="button"
            onClick={onExportCsv}
            disabled={filteredCount === 0}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            <span>匯出 CSV</span>
          </button>
        </div>
      </div>

      {/* 第二排：查詢模式（最新筆數 vs 自訂台灣時間區間）與資料平均粒度 */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => onChangeQuery((p) => ({ ...p, mode: 'results' }))}
              className={`cursor-pointer rounded-md px-2.5 py-1 font-medium transition ${
                query.mode === 'results'
                  ? 'bg-[#0B57A4] text-white'
                  : 'text-slate-600'
              }`}
            >
              依最新筆數
            </button>
            <button
              type="button"
              onClick={() => {
                const { start, end } = getDefaultTaipeiRangeInputs(6, upperBoundMs);
                onChangeQuery((p) => ({
                  ...p,
                  mode: 'range',
                  startTaipei: clampDateTimeStr(
                    p.startTaipei || start,
                    minTaipei,
                    maxTaipei,
                  ),
                  endTaipei: clampDateTimeStr(
                    p.endTaipei && p.endTaipei <= maxTaipei ? p.endTaipei : end,
                    minTaipei,
                    maxTaipei,
                  ),
                }));
              }}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                query.mode === 'range'
                  ? 'bg-[#0B57A4] text-white'
                  : 'text-slate-600'
              }`}
            >
              <CalendarClock className="h-3 w-3" />
              <span>依台灣時間區間</span>
            </button>
          </div>

          {query.mode === 'results' ? (
            <div className="flex flex-wrap items-center gap-1">
              {RESULT_PRESETS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => onChangeQuery((p) => ({ ...p, results: n }))}
                  className={`cursor-pointer rounded-lg px-2.5 py-1 font-mono text-xs font-semibold transition ${
                    query.results === n
                      ? 'bg-sky-100 text-[#0B57A4] ring-1 ring-[#0B57A4]/30'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                  }`}
                >
                  {n} 筆
                </button>
              ))}
            </div>
          ) : (
            <div className="flex w-full flex-wrap items-center gap-1.5 text-xs sm:w-auto">
              <input
                type="datetime-local"
                value={query.startTaipei}
                min={minTaipei}
                max={startInputMax}
                onChange={(e) => handleStartChange(e.target.value)}
                aria-label="起始台灣時間"
                className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-800 sm:flex-none"
              />
              <span className="text-slate-400">至</span>
              <input
                type="datetime-local"
                value={query.endTaipei}
                min={endInputMin}
                max={maxTaipei}
                onChange={(e) => handleEndChange(e.target.value)}
                aria-label="結束台灣時間"
                className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-800 sm:flex-none"
              />
              <div className="flex flex-wrap gap-1">
                {[3, 12, 24, 72, 168].map((hrs) => (
                  <button
                    key={hrs}
                    type="button"
                    onClick={() => applyQuickRangeHours(hrs)}
                    className="cursor-pointer rounded bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-sky-100 hover:text-[#0B57A4]"
                  >
                    近{hrs >= 24 ? `${hrs / 24}天` : `${hrs}時`}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 聚合粒度 */}
        <label className="flex items-center gap-1.5 text-xs text-slate-600">
          <span>取樣粒度:</span>
          <select
            value={query.average}
            onChange={(e) =>
              onChangeQuery((p) => ({ ...p, average: Number(e.target.value) }))
            }
            className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-800"
          >
            {AVERAGE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* 時間區間模式下顯示該測站有效首尾時間範圍提示 */}
      {query.mode === 'range' && (
        <div className="mt-2 text-[11px] text-slate-500">
          可選時間範圍：
          <span className="font-mono font-medium text-slate-700">
            {earliestMs ? formatTaipeiMinute(earliestMs) : '測站啟用日'} ～{' '}
            {formatTaipeiMinute(upperBoundMs)}
          </span>
          （已自動鎖定建站前與未來時間；若選中感測器停機未上傳的空窗期則會顯示 0 筆）
        </div>
      )}

      {/* 第三排（可摺疊）：溫度與濕度數值條件過濾 */}
      {showThresholdFilter && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-slate-700">
                溫度條件 (°C):
              </span>
              <input
                type="number"
                step="0.5"
                placeholder="最低"
                value={query.tempMin}
                onChange={(e) =>
                  onChangeQuery((p) => ({ ...p, tempMin: e.target.value }))
                }
                className="w-20 rounded-md border border-slate-300 bg-white px-2 py-1 font-mono"
              />
              <span>~</span>
              <input
                type="number"
                step="0.5"
                placeholder="最高"
                value={query.tempMax}
                onChange={(e) =>
                  onChangeQuery((p) => ({ ...p, tempMax: e.target.value }))
                }
                className="w-20 rounded-md border border-slate-300 bg-white px-2 py-1 font-mono"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-slate-700">
                濕度條件 (%):
              </span>
              <input
                type="number"
                step="1"
                placeholder="最低"
                value={query.humMin}
                onChange={(e) =>
                  onChangeQuery((p) => ({ ...p, humMin: e.target.value }))
                }
                className="w-20 rounded-md border border-slate-300 bg-white px-2 py-1 font-mono"
              />
              <span>~</span>
              <input
                type="number"
                step="1"
                placeholder="最高"
                value={query.humMax}
                onChange={(e) =>
                  onChangeQuery((p) => ({ ...p, humMax: e.target.value }))
                }
                className="w-20 rounded-md border border-slate-300 bg-white px-2 py-1 font-mono"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-500">
              符合 {filteredCount} / {totalCount} 筆
            </span>
            {hasThresholds && (
              <button
                type="button"
                onClick={clearThresholds}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-white px-2 py-1 font-medium text-rose-600 ring-1 ring-slate-200 hover:bg-rose-50"
              >
                <RotateCcw className="h-3 w-3" />
                <span>清除條件</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
