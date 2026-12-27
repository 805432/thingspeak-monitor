import { ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { NormalizedReading } from '../types/thingspeak';
import { getHumidityStatus, getTempStatus } from '../utils/metrics';

interface HistoryTableProps {
  stationAlias: string;
  readings: NormalizedReading[];
}

type SortKey = 'time' | 'temp' | 'hum';

const PAGE_SIZE = 10;

export function HistoryTable({ stationAlias, readings }: HistoryTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>('time');
  const [sortDesc, setSortDesc] = useState<boolean>(true);
  const [page, setPage] = useState<number>(1);

  const sorted = useMemo(() => {
    const copy = [...readings];
    copy.sort((a, b) => {
      let diff = 0;
      if (sortKey === 'time') {
        diff = a.timestampMs - b.timestampMs;
      } else if (sortKey === 'temp') {
        diff = (a.temperature ?? -999) - (b.temperature ?? -999);
      } else {
        diff = (a.humidity ?? -999) - (b.humidity ?? -999);
      }
      return sortDesc ? -diff : diff;
    });
    return copy;
  }, [readings, sortDesc, sortKey]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const slice = sorted.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const isFullPage = slice.length === PAGE_SIZE;

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDesc((v) => !v);
    } else {
      setSortKey(key);
      setSortDesc(true);
    }
    setPage(1);
  };

  return (
    <section className="flex min-h-0 w-full max-w-full min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3">
        <div>
          <h3 className="text-base font-bold text-slate-800">
            {stationAlias} — 歷史觀測數據明細表
          </h3>
          <p className="text-xs text-slate-500">
            所有時間欄位均已由 GMT/UTC 轉換為台灣標準時間 (UTC+8)
          </p>
        </div>
        <span className="font-mono text-xs text-slate-500">
          共 {sorted.length} 筆紀錄 · 第 {safePage} / {totalPages} 頁
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-x-auto overflow-y-auto">
        <table
          className={`w-full border-collapse text-left text-xs sm:text-sm ${
            isFullPage ? 'lg:h-full' : ''
          }`}
        >
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold whitespace-nowrap text-slate-600">
              <th className="px-4 py-2.5 font-mono">Entry ID</th>
              <th className="px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => toggleSort('time')}
                  className="inline-flex cursor-pointer items-center gap-1 hover:text-[#0B57A4]"
                >
                  <span>台灣時間 (UTC+8)</span>
                  <ArrowUpDown className="h-3.5 w-3.5" />
                </button>
              </th>
              <th className="px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => toggleSort('temp')}
                  className="inline-flex cursor-pointer items-center gap-1 hover:text-[#0B57A4]"
                >
                  <span>溫度 (°C)</span>
                  <ArrowUpDown className="h-3.5 w-3.5" />
                </button>
              </th>
              <th className="px-4 py-2.5">
                <button
                  type="button"
                  onClick={() => toggleSort('hum')}
                  className="inline-flex cursor-pointer items-center gap-1 hover:text-[#0B57A4]"
                >
                  <span>濕度 (%)</span>
                  <ArrowUpDown className="h-3.5 w-3.5" />
                </button>
              </th>
              <th className="hidden px-4 py-2.5 md:table-cell">體感 / 露點</th>
              <th className="px-4 py-2.5">環境判讀</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {slice.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-12 text-center text-sm text-slate-500"
                >
                  查無符合條件之資料
                </td>
              </tr>
            ) : (
              slice.map((row) => {
                const tStatus = getTempStatus(row.temperature);
                const hStatus = getHumidityStatus(row.humidity);
                return (
                  <tr
                    key={`${row.entryId}-${row.utcIso}`}
                    className="transition hover:bg-sky-50/40"
                  >
                    <td className="px-4 py-2 font-mono text-xs whitespace-nowrap text-slate-500">
                      #{row.entryId}
                    </td>
                    <td className="px-4 py-2 font-mono text-xs whitespace-nowrap text-slate-800 sm:text-[13px]">
                      <div className="leading-5">{row.taipeiReference}</div>
                      <div className="text-[10px] leading-3.5 text-slate-400">
                        UTC: {row.utcIso}
                      </div>
                    </td>
                    <td className="px-4 py-2 font-mono font-bold whitespace-nowrap text-rose-600">
                      {row.temperature !== null ? `${row.temperature.toFixed(1)}°C` : '--'}
                    </td>
                    <td className="px-4 py-2 font-mono font-bold whitespace-nowrap text-emerald-600">
                      {row.humidity !== null ? `${row.humidity.toFixed(1)}%` : '--'}
                    </td>
                    <td className="hidden px-4 py-2 font-mono text-xs whitespace-nowrap text-slate-600 md:table-cell">
                      {row.apparentTemp !== null ? `${row.apparentTemp.toFixed(1)}°C` : '--'}{' '}
                      / {row.dewPoint !== null ? `${row.dewPoint.toFixed(1)}°C` : '--'}
                    </td>
                    <td className="px-4 py-2 whitespace-nowrap">
                      <div className="flex flex-nowrap gap-1">
                        <span
                          className={`rounded-md border px-1.5 py-0.5 text-[11px] font-medium ${tStatus.badgeClass}`}
                        >
                          {tStatus.shortTag}
                        </span>
                        <span
                          className={`rounded-md border px-1.5 py-0.5 text-[11px] font-medium ${hStatus.badgeClass}`}
                        >
                          {hStatus.shortTag}
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* 分頁控制（固定於底部） */}
      <div className="mt-auto flex shrink-0 items-center justify-between border-t border-slate-100 px-4 py-2.5">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span>上一頁</span>
        </button>

        <span className="text-xs text-slate-600">
          {sorted.length > 0
            ? `顯示第 ${(safePage - 1) * PAGE_SIZE + 1} - ${Math.min(sorted.length, safePage * PAGE_SIZE)} 筆`
            : '第 0 筆'}
        </span>

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
        >
          <span>下一頁</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </section>
  );
}
