import { MapPin, Plus, Radio } from 'lucide-react';
import type { ChannelConfig, StationDataset } from '../types/thingspeak';
import { getFreshnessStatus } from '../utils/time';

interface StationStripProps {
  channels: ChannelConfig[];
  datasets: Record<string, StationDataset>;
  selectedId: string;
  onSelect: (id: string) => void;
  onOpenAddChannel: () => void;
}

export function StationStrip({
  channels,
  datasets,
  selectedId,
  onSelect,
  onOpenAddChannel,
}: StationStripProps) {
  return (
    <section aria-label="選擇地區與測站速覽" className="min-w-0 space-y-3">
      {/* 標題列與下拉快速選擇器 (對應 reference_01 左上「選擇地區」) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:flex-none sm:gap-3">
          <label
            htmlFor="region-select"
            className="flex shrink-0 items-center gap-1.5 text-base font-bold text-[#0B57A4]"
          >
            <MapPin className="h-4 w-4" />
            <span>選擇地區</span>
          </label>
          <select
            id="region-select"
            value={selectedId}
            onChange={(e) => onSelect(e.target.value)}
            className="min-w-0 flex-1 cursor-pointer truncate rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-800 shadow-2xs transition focus:border-[#0B57A4] focus:ring-2 focus:ring-[#0B57A4]/20 focus:outline-none sm:flex-none"
          >
            {channels.map((ch) => {
              const ds = datasets[ch.id];
              const tempText =
                ds?.latest?.temperature !== null && ds?.latest?.temperature !== undefined
                  ? `${ds.latest.temperature.toFixed(1)}°C`
                  : '--';
              return (
                <option key={ch.id} value={ch.id}>
                  {ch.alias} (#{ch.id}) · {tempText}
                </option>
              );
            })}
          </select>
        </div>

        <span className="text-xs text-slate-500">
          共監測 <strong className="text-slate-700">{channels.length}</strong> 個感測通道（點擊卡片可快速切換）
        </span>
      </div>

      {/* 多測站並排氣象速覽卡 + 新增擴充測站卡 */}
      <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1.5 sm:grid sm:snap-none sm:grid-cols-2 sm:overflow-visible sm:pb-0 lg:grid-cols-4">
        {channels.map((ch) => {
          const ds = datasets[ch.id];
          const latest = ds?.latest;
          const isSelected = ch.id === selectedId;
          const freshness = getFreshnessStatus(latest?.timestampMs);
          const lat = ds?.meta?.latitude;
          const lon = ds?.meta?.longitude;
          const hasCoords =
            lat !== undefined &&
            lon !== undefined &&
            lat !== '' &&
            lon !== '' &&
            Number.isFinite(Number(lat)) &&
            Number.isFinite(Number(lon));

          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => onSelect(ch.id)}
              className={`group relative flex min-w-[240px] shrink-0 snap-start cursor-pointer flex-col justify-between rounded-2xl border bg-white p-3.5 text-left transition-all sm:min-w-0 sm:shrink ${
                isSelected
                  ? 'border-[#0B57A4] shadow-md ring-2 ring-[#0B57A4]/25'
                  : 'border-slate-200 hover:border-sky-300 hover:shadow-xs'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: ch.color }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-base font-bold text-slate-900">
                        {ch.alias}
                      </span>
                      <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500">
                        #{ch.id}
                      </span>
                    </div>
                    <p className="truncate font-mono text-[11px] text-slate-500">
                      {hasCoords
                        ? `${Number(lat).toFixed(4)}, ${Number(lon).toFixed(4)}`
                        : ds
                          ? '未提供座標'
                          : '座標讀取中...'}
                    </p>
                  </div>
                </div>

                {/* 即時在線狀態燈（加上 shrink-0 whitespace-nowrap 防止手機上「即/時」斷成兩行） */}
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium whitespace-nowrap ${
                    freshness.isLive
                      ? 'bg-emerald-50 text-emerald-700'
                      : freshness.isStale
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <Radio
                    className={`h-2.5 w-2.5 ${freshness.isLive ? 'animate-pulse text-emerald-500' : ''}`}
                  />
                  {freshness.isLive ? '即時' : freshness.isStale ? '歷史' : '連線'}
                </span>
              </div>

              <div className="mt-3 flex items-baseline justify-between border-t border-slate-100 pt-2.5">
                <div>
                  <span className="text-[11px] text-slate-500">溫度</span>
                  <div className="text-xl font-extrabold tracking-tight text-slate-900">
                    {latest?.temperature !== null && latest?.temperature !== undefined
                      ? `${latest.temperature.toFixed(1)}°C`
                      : '--'}
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[11px] text-slate-500">濕度</span>
                  <div className="text-xl font-extrabold tracking-tight text-sky-600">
                    {latest?.humidity !== null && latest?.humidity !== undefined
                      ? `${latest.humidity.toFixed(1)}%`
                      : '--'}
                  </div>
                </div>
              </div>
            </button>
          );
        })}

        {/* 新增自訂 Channel 快捷卡 */}
        <button
          type="button"
          onClick={onOpenAddChannel}
          className="flex min-w-[175px] shrink-0 snap-start cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-slate-300 bg-white p-3.5 text-slate-500 transition hover:border-[#0B57A4] hover:text-[#0B57A4] sm:min-w-0 sm:shrink"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-2xs ring-1 ring-slate-200">
            <Plus className="h-4 w-4" />
          </div>
          <span className="text-xs font-semibold">新增擴充測站</span>
          <span className="text-[11px] opacity-75">支援任意 ThingSpeak ID</span>
        </button>
      </div>
    </section>
  );
}
