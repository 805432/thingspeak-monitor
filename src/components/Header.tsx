import { Download, RefreshCw, Smartphone, Wifi, WifiOff } from 'lucide-react';
import { formatTaipeiReference } from '../utils/time';

interface HeaderProps {
  isRefreshing: boolean;
  onRefresh: () => void;
  refreshIntervalSec: number;
  onChangeInterval: (sec: number) => void;
  lastSyncedMs: number | null;
  isOfflineFallback: boolean;
  onOpenInstallGuide: () => void;
  canNativeInstall: boolean;
  isStandalone: boolean;
}

export function Header({
  isRefreshing,
  onRefresh,
  refreshIntervalSec,
  onChangeInterval,
  lastSyncedMs,
  isOfflineFallback,
  onOpenInstallGuide,
  canNativeInstall,
  isStandalone,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 bg-gradient-to-r from-[#094786] via-[#0E5CAD] to-[#1976D2] text-white shadow-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2.5 sm:flex-wrap sm:gap-3 sm:px-6 sm:py-3">
        {/* 左側品牌標誌 (呼應 reference_01 與中央氣象署官網藍底白字標題列) */}
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 shadow-inner ring-1 ring-white/25 backdrop-blur-xs sm:h-10 sm:w-10">
            <svg
              viewBox="0 0 36 36"
              className="h-7 w-7 text-white"
              fill="none"
              aria-hidden="true"
            >
              <circle
                cx="18"
                cy="18"
                r="14"
                stroke="currentColor"
                strokeOpacity="0.35"
                strokeWidth="2"
              />
              <path
                d="M11 20.5c0-3.8 3.1-6.8 6.9-6.8 2.9 0 5.4 1.8 6.4 4.3 2.1.3 3.7 2 3.7 4.2 0 2.3-1.9 4.3-4.3 4.3H12.5c-2.5 0-4.5-2-4.5-4.5 0-1.9 1.2-3.5 3-4.2"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="14" cy="11.5" r="2.2" fill="#FDE047" />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-base font-bold tracking-wide sm:text-xl">
                溫溼度資訊監測平台
              </h1>
              <span className="hidden rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-medium tracking-wider text-sky-100 ring-1 ring-white/20 sm:inline-block">
                台灣時間 UTC+8
              </span>
            </div>
            <p className="hidden text-xs text-sky-100/85 sm:block">
              ThingSpeak 多通道環境感測即時觀測與歷史分析系統
            </p>
            <p className="truncate text-[11px] text-sky-100/85 sm:hidden">
              台灣時間 UTC+8 · 即時觀測
            </p>
          </div>
        </div>

        {/* 右側工具與行動操作列 */}
        <div className="flex shrink-0 items-center gap-1.5 sm:flex-wrap sm:gap-2">
          {/* 連線狀態與同步時間 */}
          <div
            className={`hidden items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium ring-1 md:flex ${
              isOfflineFallback
                ? 'bg-amber-500/20 text-amber-100 ring-amber-300/40'
                : 'bg-white/10 text-sky-50 ring-white/20'
            }`}
            title={
              lastSyncedMs
                ? `最後同步：${formatTaipeiReference(lastSyncedMs)}`
                : '資料讀取中'
            }
          >
            {isOfflineFallback ? (
              <>
                <WifiOff className="h-3.5 w-3.5 text-amber-300" />
                <span>離線快照模式</span>
              </>
            ) : (
              <>
                <Wifi className="h-3.5 w-3.5 text-emerald-300" />
                <span>
                  {lastSyncedMs
                    ? `同步於 ${formatTaipeiReference(lastSyncedMs).split(' ').pop()}`
                    : '連線中...'}
                </span>
              </>
            )}
          </div>

          {/* 自動刷新頻率 */}
          <label className="hidden items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs ring-1 ring-white/20 sm:flex">
            <span className="text-sky-100">更新:</span>
            <select
              value={refreshIntervalSec === 30 ? 60 : refreshIntervalSec}
              onChange={(e) => onChangeInterval(Number(e.target.value))}
              aria-label="自動更新頻率"
              className="cursor-pointer bg-transparent font-medium text-white focus:outline-none"
            >
              <option value={60} className="text-slate-900">
                每 60 秒
              </option>
              <option value={180} className="text-slate-900">
                每 3 分鐘
              </option>
              <option value={0} className="text-slate-900">
                僅手動
              </option>
            </select>
          </label>

          {/* 立即刷新按鈕 */}
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            title="立即重新讀取感測資料"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-white/15 px-2.5 py-1.5 text-xs font-medium text-white ring-1 ring-white/25 transition hover:bg-white/25 active:scale-95 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">更新</span>
          </button>

          {/* 安裝成手機 App / PWA 指引 */}
          {!isStandalone && (
            <button
              type="button"
              onClick={onOpenInstallGuide}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold ring-1 transition active:scale-95 ${
                canNativeInstall
                  ? 'bg-emerald-400 text-slate-950 ring-emerald-300 hover:bg-emerald-300'
                  : 'bg-white/15 text-white ring-white/25 hover:bg-white/25'
              }`}
              title="將網頁安裝或打包為手機 App"
            >
              {canNativeInstall ? (
                <Download className="h-3.5 w-3.5" />
              ) : (
                <Smartphone className="h-3.5 w-3.5" />
              )}
              <span className="hidden md:inline">
                {canNativeInstall ? '安裝 App' : '手機 App'}
              </span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
