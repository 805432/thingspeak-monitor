import type { NormalizedReading } from '../types/thingspeak';

/**
 * 匯出含 UTF-8 BOM 的 CSV，確保 Windows Excel 直接雙擊開啟時繁體中文不亂碼
 */
export function exportReadingsToCsv(
  alias: string,
  channelId: string,
  readings: NormalizedReading[],
): void {
  const headers = [
    '序號',
    'entry_id',
    '台灣時間 (UTC+8)',
    '原始時間 (UTC)',
    '溫度 (°C)',
    '濕度 (%)',
    '體感溫度 (°C)',
    '露點溫度 (°C)',
    '舒適度指數 (THI)',
  ];

  const escapeCsv = (val: string | number | null | undefined) => {
    if (val === null || val === undefined) return '';
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = readings.map((r, idx) =>
    [
      idx + 1,
      r.entryId,
      r.taipeiDateTime,
      r.utcIso,
      r.temperature,
      r.humidity,
      r.apparentTemp,
      r.dewPoint,
      r.thi,
    ]
      .map(escapeCsv)
      .join(','),
  );

  const bom = '\uFEFF';
  const csvContent = bom + [headers.join(','), ...rows].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  link.href = url;
  link.download = `${alias}_Channel_${channelId}_${stamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
