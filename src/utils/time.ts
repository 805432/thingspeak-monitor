/**
 * 台灣當地時間 (Asia/Taipei, UTC+8) 轉換工具
 * ThingSpeak 資料庫 created_at 為 GMT/UTC (ISO 8601 Z)，
 * 此模組強制指定 timeZone: 'Asia/Taipei'，不受瀏覽器所在系統時區影響。
 */

const TAIPEI_TZ = 'Asia/Taipei';

const partsFormatter = new Intl.DateTimeFormat('zh-TW', {
  timeZone: TAIPEI_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  weekday: 'long',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

interface TaipeiParts {
  year: string;
  month: string;
  day: string;
  weekday: string;
  hour: string;
  minute: string;
  second: string;
}

function extractTaipeiParts(input: string | number | Date): TaipeiParts | null {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return null;

  const map: Record<string, string> = {};
  for (const part of partsFormatter.formatToParts(date)) {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  }

  return {
    year: map.year ?? '1970',
    month: map.month ?? '01',
    day: map.day ?? '01',
    weekday: map.weekday ?? '',
    hour: map.hour ?? '00',
    minute: map.minute ?? '00',
    second: map.second ?? '00',
  };
}

/**
 * 對應 reference_01 格式：「12/23 星期三 23:27:36」
 */
export function formatTaipeiReference(
  input: string | number | Date,
  includeSeconds = true,
): string {
  const p = extractTaipeiParts(input);
  if (!p) return '無效時間';
  const timePart = includeSeconds ? `${p.hour}:${p.minute}:${p.second}` : `${p.hour}:${p.minute}`;
  return `${p.month}/${p.day} ${p.weekday} ${timePart}`;
}

/**
 * 完整台灣日期時間：「2026/12/23 23:27:36」
 */
export function formatTaipeiDateTime(input: string | number | Date): string {
  const p = extractTaipeiParts(input);
  if (!p) return '無效時間';
  return `${p.year}/${p.month}/${p.day} ${p.hour}:${p.minute}:${p.second}`;
}

/**
 * 圖表 X 軸刻度：若跨度超過 20 小時自動加上 MM/DD，否則顯示 HH:mm
 */
export function formatTaipeiChartAxis(timestampMs: number, spanMs: number): string {
  const p = extractTaipeiParts(timestampMs);
  if (!p) return '';
  const twentyHours = 20 * 60 * 60 * 1000;
  if (spanMs >= twentyHours) {
    return `${p.month}/${p.day} ${p.hour}:${p.minute}`;
  }
  return `${p.hour}:${p.minute}`;
}

/**
 * 將使用者於 <input type="datetime-local"> 輸入的台灣時間 (YYYY-MM-DDTHH:mm)
 * 明確視為 +08:00 並轉為 ThingSpeak API 所需的 UTC 字串 ("YYYY-MM-DD HH:mm:ss")
 */
export function taipeiInputToThingSpeakUtc(taipeiLocalValue: string): string | null {
  if (!taipeiLocalValue) return null;
  const normalized =
    taipeiLocalValue.length === 16 ? `${taipeiLocalValue}:00+08:00` : `${taipeiLocalValue}+08:00`;
  const dt = new Date(normalized);
  if (Number.isNaN(dt.getTime())) return null;

  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())} ` +
    `${pad(dt.getUTCHours())}:${pad(dt.getUTCMinutes())}:${pad(dt.getUTCSeconds())}`
  );
}

/**
 * 將毫秒時間戳轉為台灣時區的 <input type="datetime-local"> 格式 ("YYYY-MM-DDTHH:mm")
 */
export function msToTaipeiInput(timestampMs: number): string {
  const p = extractTaipeiParts(timestampMs);
  if (!p) return '';
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

/**
 * 台灣時區簡短日期時間：「2026/12/27 21:53」
 */
export function formatTaipeiMinute(input: string | number | Date): string {
  const p = extractTaipeiParts(input);
  if (!p) return '無效時間';
  return `${p.year}/${p.month}/${p.day} ${p.hour}:${p.minute}`;
}

/**
 * 產生預設台灣時間區間供 <input type="datetime-local"> 使用
 */
export function getDefaultTaipeiRangeInputs(
  hoursBack = 6,
  anchorMs = Date.now(),
): { start: string; end: string } {
  const safeEndMs = Math.min(anchorMs, Date.now());
  const startMs = safeEndMs - hoursBack * 60 * 60 * 1000;

  return {
    start: msToTaipeiInput(startMs),
    end: msToTaipeiInput(safeEndMs),
  };
}

/**
 * 計算最後一筆資料距今多久，用於判斷測站是否即時在線或已停更
 */
export function getFreshnessStatus(
  timestampMs: number | undefined | null,
  nowMs = Date.now(),
): {
  label: string;
  isLive: boolean;
  isStale: boolean;
  minutesAgo: number;
} {
  if (!timestampMs) {
    return { label: '尚無回傳紀錄', isLive: false, isStale: true, minutesAgo: Infinity };
  }
  const diffSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  const minutesAgo = Math.floor(diffSec / 60);

  if (diffSec < 90) {
    return { label: '即時連線中（剛剛更新）', isLive: true, isStale: false, minutesAgo };
  }
  if (minutesAgo < 30) {
    return { label: `即時連線中（${minutesAgo} 分鐘前）`, isLive: true, isStale: false, minutesAgo };
  }
  if (minutesAgo < 60) {
    return { label: `${minutesAgo} 分鐘前更新`, isLive: false, isStale: false, minutesAgo };
  }
  const hoursAgo = Math.floor(minutesAgo / 60);
  if (hoursAgo < 24) {
    return { label: `延遲（${hoursAgo} 小時前最後回傳）`, isLive: false, isStale: true, minutesAgo };
  }
  const daysAgo = Math.floor(hoursAgo / 24);
  return { label: `歷史靜態資料（${daysAgo} 天前最後回傳）`, isLive: false, isStale: true, minutesAgo };
}
