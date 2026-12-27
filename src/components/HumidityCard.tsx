import { ArrowDownRight, ArrowUpRight, Droplets, Minus } from 'lucide-react';
import type { MetricSummary } from '../types/thingspeak';
import { getHumidityStatus } from '../utils/metrics';

interface HumidityCardProps {
  humidity: number | null;
  delta: number | null;
  summary: MetricSummary;
}

export function HumidityCard({ humidity, delta, summary }: HumidityCardProps) {
  const status = getHumidityStatus(humidity);

  // SVG 260° 儀表弧形計算 (半徑 r = 56)
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const arcFraction = 260 / 360; // 開口朝下的 260 度圓形濕度計
  const totalArcLength = circumference * arcFraction;
  const clampedHum = humidity !== null ? Math.min(100, Math.max(0, humidity)) : 0;
  const filledArcLength = totalArcLength * (clampedHum / 100);

  return (
    <article className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition sm:p-5">
      {/* 標題列 (對應 reference_01 水滴圖示 + 濕度) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-500 sm:h-11 sm:w-11">
            <Droplets className="h-5 w-5 fill-sky-400/30 sm:h-6 sm:w-6" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <h2 className="text-base font-bold text-slate-800 sm:text-lg">濕度</h2>
              <span
                className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap sm:px-2.5 sm:text-xs ${status.badgeClass}`}
              >
                {status.shortTag} · {status.label}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              相對濕度圓形儀表 (%)
            </p>
          </div>
        </div>

        {delta !== null && (
          <div
            className={`inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold whitespace-nowrap ${
              delta > 0
                ? 'text-sky-600 dark:text-sky-400'
                : delta < 0
                  ? 'text-amber-600 dark:text-amber-400'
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
              較前筆 {delta > 0 ? `+${delta.toFixed(1)}` : delta.toFixed(1)}%
            </span>
          </div>
        )}
      </div>

      {/* 圓形濕度計樣式 + 太濕/太乾指示 (精準對應 reference_01 下方卡片) */}
      <div className="mt-4 flex flex-col items-center justify-center sm:flex-row sm:gap-6">
        <div className="relative flex h-40 w-40 shrink-0 items-center justify-center">
          <svg viewBox="0 0 140 140" className="h-full w-full overflow-visible">
            {/* 旋轉使 260 度圓弧對稱開口於底部 (140 deg 起點) */}
            <g transform="rotate(140 70 70)">
              {/* 底軌 */}
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="currentColor"
                className="text-slate-100 dark:text-slate-800"
                strokeWidth="12"
                strokeDasharray={`${totalArcLength} ${circumference}`}
                strokeLinecap="round"
              />
              {/* 動態填滿弧 */}
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke={status.ringColor}
                strokeWidth="12"
                strokeDasharray={`${filledArcLength} ${circumference}`}
                strokeLinecap="round"
                className="transition-all duration-700 ease-out"
              />
            </g>
          </svg>

          {/* 圓心數值與太濕/太乾標籤 */}
          <div className="absolute inset-0 flex flex-col items-center justify-center pt-2 text-center">
            <span className="font-mono text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {humidity !== null ? `${humidity.toFixed(1)}%` : '--%'}
            </span>
            <span
              className="mt-1 rounded-md px-2 py-0.5 text-xs font-bold"
              style={{
                backgroundColor: `${status.ringColor}18`,
                color: status.ringColor,
              }}
            >
              {status.shortTag}
            </span>
            <span className="mt-1 font-mono text-[10px] font-medium text-slate-500">
              0% ─── 100%
            </span>
          </div>
        </div>

        {/* 右側乾濕分級尺與建議 */}
        <div className="mt-2 w-full flex-1 space-y-2 sm:mt-0">
          <div className="grid grid-cols-3 gap-1.5 text-center text-[11px] font-medium">
            <div
              className={`rounded-lg border py-1.5 ${
                humidity !== null && humidity < 40
                  ? 'border-amber-400 bg-amber-50 font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-200'
                  : 'border-slate-100 bg-slate-50/70 text-slate-400 dark:border-slate-800 dark:bg-slate-800/40'
              }`}
            >
              <div>太乾</div>
              <div className="font-mono text-[10px]">&lt; 40%</div>
            </div>
            <div
              className={`rounded-lg border py-1.5 ${
                humidity !== null && humidity >= 40 && humidity <= 70
                  ? 'border-emerald-400 bg-emerald-50 font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200'
                  : 'border-slate-100 bg-slate-50/70 text-slate-400 dark:border-slate-800 dark:bg-slate-800/40'
              }`}
            >
              <div>適中</div>
              <div className="font-mono text-[10px]">40~70%</div>
            </div>
            <div
              className={`rounded-lg border py-1.5 ${
                humidity !== null && humidity > 70
                  ? 'border-sky-400 bg-sky-50 font-bold text-sky-800 dark:bg-sky-950/60 dark:text-sky-200'
                  : 'border-slate-100 bg-slate-50/70 text-slate-400 dark:border-slate-800 dark:bg-slate-800/40'
              }`}
            >
              <div>太濕</div>
              <div className="font-mono text-[10px]">&gt; 70%</div>
            </div>
          </div>

          <p className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs leading-relaxed text-slate-600">
            {status.advice}
          </p>
        </div>
      </div>

      {/* 查詢區間統計摘要 */}
      <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-200/80 pt-3 text-center text-xs">
        <div>
          <span className="font-medium text-slate-600">區間最低</span>
          <div className="mt-0.5 font-mono font-bold text-amber-600">
            {summary.min !== null ? `${summary.min.toFixed(1)}%` : '--'}
          </div>
        </div>
        <div>
          <span className="font-medium text-slate-600">區間平均</span>
          <div className="mt-0.5 font-mono font-bold text-slate-800">
            {summary.avg !== null ? `${summary.avg.toFixed(1)}%` : '--'}
          </div>
        </div>
        <div>
          <span className="font-medium text-slate-600">區間最高</span>
          <div className="mt-0.5 font-mono font-bold text-sky-600">
            {summary.max !== null ? `${summary.max.toFixed(1)}%` : '--'}
          </div>
        </div>
      </div>
    </article>
  );
}
