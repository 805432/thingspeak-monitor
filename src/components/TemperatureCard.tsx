import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import type { MetricSummary } from '../types/thingspeak';
import { getTempStatus } from '../utils/metrics';

interface TemperatureCardProps {
  temperature: number | null;
  delta: number | null;
  summary: MetricSummary;
}

export function TemperatureCard({ temperature, delta, summary }: TemperatureCardProps) {
  const status = getTempStatus(temperature);
  // 溫度計水銀高度百分比 (0°C ~ 40°C)
  const mercuryHeight = Math.min(100, Math.max(8, status.barPercent));

  return (
    <article className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition sm:p-5">
      <div className="flex items-start justify-between gap-2.5 sm:gap-4">
        {/* 左側動態溫度計圖示 + 標題 (對應 reference_01 溫度卡片左上配置) */}
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
          <div className="flex h-14 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100/90 sm:h-16 sm:w-12">
            <svg viewBox="0 0 40 64" className="h-13 w-9" aria-hidden="true">
              {/* 溫度計刻度 */}
              <line x1="27" y1="12" x2="32" y2="12" stroke="#94A3B8" strokeWidth="1.6" strokeLinecap="round" />
              <line x1="27" y1="20" x2="30" y2="20" stroke="#94A3B8" strokeWidth="1.6" strokeLinecap="round" />
              <line x1="27" y1="28" x2="32" y2="28" stroke="#94A3B8" strokeWidth="1.6" strokeLinecap="round" />
              <line x1="27" y1="36" x2="30" y2="36" stroke="#94A3B8" strokeWidth="1.6" strokeLinecap="round" />
              {/* 玻璃外管 */}
              <path
                d="M15 10a5 5 0 0 1 10 0v29.5a10 10 0 1 1-10 0V10z"
                fill="none"
                stroke="currentColor"
                className="text-slate-600 dark:text-slate-300"
                strokeWidth="2.4"
              />
              {/* 動態水銀柱 */}
              <rect
                x="18"
                y={40 - (mercuryHeight / 100) * 28}
                width="4"
                height={(mercuryHeight / 100) * 28 + 6}
                rx="2"
                fill={status.accentColor}
                className="transition-all duration-700"
              />
              <circle
                cx="20"
                cy="47"
                r="6.2"
                fill={status.accentColor}
                className="transition-colors duration-700"
              />
            </svg>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h2 className="text-base font-bold text-slate-800 sm:text-lg">溫度</h2>
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap sm:px-2.5 sm:text-xs ${status.badgeClass}`}
              >
                {status.label}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              攝氏溫度觀測值 (°C)
            </p>
          </div>
        </div>

        {/* 右側超大溫度讀值 + 前一筆變化量 */}
        <div className="shrink-0 text-right">
          <div className="font-mono text-3xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
            {temperature !== null ? `${temperature.toFixed(1)}°C` : '--°C'}
          </div>
          {delta !== null && (
            <div
              className={`mt-1 inline-flex items-center gap-0.5 text-xs font-semibold ${
                delta > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : delta < 0
                    ? 'text-sky-600 dark:text-sky-400'
                    : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {delta > 0 ? (
                <ArrowUpRight className="h-3.5 w-3.5" />
              ) : delta < 0 ? (
                <ArrowDownRight className="h-3.5 w-3.5" />
              ) : (
                <Minus className="h-3.5 w-3.5" />
              )}
              <span>
                較前筆 {delta > 0 ? `+${delta.toFixed(1)}` : delta.toFixed(1)}°C
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 溫度冷熱橫條 (精準實作 reference_01「一個溫度橫條，用來表達當前太熱或太冷」) */}
      <div className="mt-5">
        <div className="mb-1.5 flex items-center justify-between text-xs font-semibold">
          <span className="text-sky-700 dark:text-sky-400">太冷 (0°C)</span>
          <span className="text-emerald-700 dark:text-emerald-400">舒適 (18~26°C)</span>
          <span className="text-rose-700 dark:text-rose-400">太熱 (40°C)</span>
        </div>

        <div className="relative pt-1 pb-2">
          {/* 連續氣象冷暖漸層尺 */}
          <div
            className="h-3.5 w-full rounded-full shadow-inner ring-1 ring-black/10 dark:ring-white/15"
            style={{
              background:
                'linear-gradient(90deg, #0284C7 0%, #06B6D4 25%, #10B981 50%, #FACC15 68%, #F97316 84%, #E11D48 100%)',
            }}
          />

          {/* 舒適區間括號標記 (18°C = 45%, 26°C = 65%) */}
          <div
            className="pointer-events-none absolute top-1 h-3.5 border-x-2 border-white/80"
            style={{ left: '45%', width: '20%' }}
            title="人體舒適溫度區間 18°C ~ 26°C"
          />

          {/* 即時游標指針 */}
          {temperature !== null && (
            <div
              className=" absolute top-0 -translate-x-1/2 transition-all duration-700 ease-out"
              style={{ left: `${status.barPercent}%` }}
            >
              <div className="flex flex-col items-center">
                <div
                  className="h-5 w-5 rounded-full border-[3px] border-white shadow-md ring-2 ring-slate-900/20 dark:border-slate-900 dark:ring-white/40"
                  style={{ backgroundColor: status.accentColor }}
                />
              </div>
            </div>
          )}
        </div>

        {/* 刻度數字 */}
        <div className="flex justify-between font-mono text-[11px] font-medium text-slate-500">
          <span>0°</span>
          <span>10°</span>
          <span>20°</span>
          <span>30°</span>
          <span>40°</span>
        </div>

        <p className="mt-2.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
          <strong className="font-semibold text-slate-800">
            當前狀態（{status.shortTag}）：
          </strong>
          {status.advice}
        </p>
      </div>

      {/* 查詢區間統計摘要 */}
      <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-200/80 pt-3 text-center text-xs">
        <div>
          <span className="font-medium text-slate-600">區間最低</span>
          <div className="mt-0.5 font-mono font-bold text-sky-600">
            {summary.min !== null ? `${summary.min.toFixed(1)}°C` : '--'}
          </div>
        </div>
        <div>
          <span className="font-medium text-slate-600">區間平均</span>
          <div className="mt-0.5 font-mono font-bold text-slate-800">
            {summary.avg !== null ? `${summary.avg.toFixed(1)}°C` : '--'}
          </div>
        </div>
        <div>
          <span className="font-medium text-slate-600">區間最高</span>
          <div className="mt-0.5 font-mono font-bold text-rose-600">
            {summary.max !== null ? `${summary.max.toFixed(1)}°C` : '--'}
          </div>
        </div>
      </div>
    </article>
  );
}
