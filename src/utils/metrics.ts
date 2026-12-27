import type { ChannelStats, MetricSummary, NormalizedReading } from '../types/thingspeak';

/**
 * 解析並過濾感測器異常突波（例如 DHT 常見 -999、NaN 或超出物理極限值）
 */
export function parseSensorTemp(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const num = typeof raw === 'number' ? raw : Number.parseFloat(String(raw).trim());
  if (!Number.isFinite(num) || num < -40 || num > 85) return null;
  return Math.round(num * 100) / 100;
}

export function parseSensorHumidity(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const num = typeof raw === 'number' ? raw : Number.parseFloat(String(raw).trim());
  if (!Number.isFinite(num) || num < 0 || num > 100) return null;
  return Math.round(num * 100) / 100;
}

/**
 * 計算露點溫度 Dew Point (Magnus-Tetens 公式)
 */
export function calcDewPoint(tempC: number | null, rh: number | null): number | null {
  if (tempC === null || rh === null || rh <= 0) return null;
  const a = 17.27;
  const b = 237.7;
  const alpha = (a * tempC) / (b + tempC) + Math.log(Math.max(rh, 0.5) / 100);
  const dp = (b * alpha) / (a - alpha);
  return Math.round(dp * 10) / 10;
}

/**
 * 計算中央氣象署採用的體感溫度 Apparent Temperature (無強風微風環境 v = 1.0 m/s)
 */
export function calcApparentTemp(tempC: number | null, rh: number | null): number | null {
  if (tempC === null || rh === null) return null;
  const vaporPressure = (rh / 100) * 6.105 * Math.exp((17.27 * tempC) / (237.7 + tempC));
  const windSpeed = 1.0;
  const at = 1.04 * tempC + 0.2 * vaporPressure - 0.65 * windSpeed - 2.7;
  return Math.round(at * 10) / 10;
}

/**
 * 計算溫濕度舒適度指數 THI (Thom's Discomfort Index)
 */
export function calcTHI(tempC: number | null, rh: number | null): number | null {
  if (tempC === null || rh === null) return null;
  const thi = tempC - 0.55 * (1 - rh / 100) * (tempC - 14.5);
  return Math.round(thi * 10) / 10;
}

export interface TempScaleStatus {
  label: string;
  shortTag: string;
  advice: string;
  /** 0 ~ 100 對應溫度橫條位置 (區間 0°C ~ 40°C) */
  barPercent: number;
  badgeClass: string;
  accentColor: string;
}

export function getTempStatus(tempC: number | null): TempScaleStatus {
  if (tempC === null) {
    return {
      label: '無資料',
      shortTag: '--',
      advice: '等待感測器回傳溫度資料',
      barPercent: 50,
      badgeClass: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
      accentColor: '#64748B',
    };
  }

  // 將 0°C ~ 40°C 線性映射至 0% ~ 100% 橫條游標
  const barPercent = Math.min(100, Math.max(0, ((tempC - 0) / 40) * 100));

  if (tempC < 12) {
    return {
      label: '寒冷偏冷',
      shortTag: '太冷',
      advice: '氣溫明顯偏低，請注意保暖與農作物防寒',
      barPercent,
      badgeClass: 'bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950/70 dark:text-sky-200 dark:border-sky-800',
      accentColor: '#0284C7',
    };
  }
  if (tempC < 18) {
    return {
      label: '稍有寒意',
      shortTag: '偏涼',
      advice: '體感微涼，外出建議增添薄外套',
      barPercent,
      badgeClass: 'bg-cyan-100 text-cyan-800 border-cyan-300 dark:bg-cyan-950/70 dark:text-cyan-200 dark:border-cyan-800',
      accentColor: '#0891B2',
    };
  }
  if (tempC <= 26) {
    return {
      label: '舒適宜人',
      shortTag: '適中',
      advice: '溫度落於人體最舒適範圍',
      barPercent,
      badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-800',
      accentColor: '#10B981',
    };
  }
  if (tempC <= 31) {
    return {
      label: '溫暖偏熱',
      shortTag: '偏熱',
      advice: '氣溫偏高，請保持室內通風並適時補水',
      barPercent,
      badgeClass: 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-800',
      accentColor: '#F59E0B',
    };
  }
  return {
    label: '高溫酷熱',
    shortTag: '太熱',
    advice: '高溫警示，注意防曬降溫與熱傷害預防',
    barPercent,
    badgeClass: 'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/70 dark:text-rose-200 dark:border-rose-800',
    accentColor: '#E11D48',
  };
}

export interface HumidityStatus {
  label: string;
  shortTag: '太乾' | '適中' | '偏濕' | '太濕' | '--';
  advice: string;
  ringColor: string;
  trackColor: string;
  badgeClass: string;
}

export function getHumidityStatus(rh: number | null): HumidityStatus {
  if (rh === null) {
    return {
      label: '無資料',
      shortTag: '--',
      advice: '等待感測器回傳濕度資料',
      ringColor: '#94A3B8',
      trackColor: '#E2E8F0',
      badgeClass: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    };
  }
  if (rh < 40) {
    return {
      label: '空氣乾燥',
      shortTag: '太乾',
      advice: '環境偏乾，注意補充水分與靜電防護',
      ringColor: '#F59E0B',
      trackColor: '#FEF3C7',
      badgeClass: 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/70 dark:text-amber-200 dark:border-amber-800',
    };
  }
  if (rh <= 70) {
    return {
      label: '乾濕適中',
      shortTag: '適中',
      advice: '相對濕度理想，體感乾爽舒適',
      ringColor: '#10B981',
      trackColor: '#D1FAE5',
      badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-200 dark:border-emerald-800',
    };
  }
  if (rh <= 85) {
    return {
      label: '環境偏濕',
      shortTag: '偏濕',
      advice: '濕氣稍重，建議開啟除濕或加強空氣流通',
      ringColor: '#0284C7',
      trackColor: '#E0F2FE',
      badgeClass: 'bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950/70 dark:text-sky-200 dark:border-sky-800',
    };
  }
  return {
    label: '極度潮濕',
    shortTag: '太濕',
    advice: '空氣接近飽和（易結露或降雨），建議啟動除濕防霉',
    ringColor: '#2563EB',
    trackColor: '#DBEAFE',
    badgeClass: 'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-950/70 dark:text-blue-200 dark:border-blue-800',
  };
}

export function getTHIDescription(thi: number | null): string {
  if (thi === null) return '--';
  if (thi < 15) return '寒冷';
  if (thi < 20) return '稍涼舒適';
  if (thi < 25) return '非常舒適';
  if (thi < 27) return '悶熱感';
  return '極度悶熱';
}

function summarizeSeries(
  items: NormalizedReading[],
  pick: (r: NormalizedReading) => number | null,
): { summary: MetricSummary; validCount: number } {
  let min = Infinity;
  let max = -Infinity;
  let minTime: string | undefined;
  let maxTime: string | undefined;
  let sum = 0;
  let count = 0;

  for (const item of items) {
    const val = pick(item);
    if (val === null) continue;
    count += 1;
    sum += val;
    if (val < min) {
      min = val;
      minTime = item.taipeiReference;
    }
    if (val > max) {
      max = val;
      maxTime = item.taipeiReference;
    }
  }

  if (count === 0) {
    return {
      summary: { min: null, max: null, avg: null },
      validCount: 0,
    };
  }

  return {
    summary: {
      min: Math.round(min * 100) / 100,
      max: Math.round(max * 100) / 100,
      avg: Math.round((sum / count) * 100) / 100,
      minTime,
      maxTime,
    },
    validCount: count,
  };
}

export function computeChannelStats(readings: NormalizedReading[]): ChannelStats {
  const tempRes = summarizeSeries(readings, (r) => r.temperature);
  const humRes = summarizeSeries(readings, (r) => r.humidity);

  let tempDelta: number | null = null;
  let humDelta: number | null = null;

  if (readings.length >= 2) {
    const last = readings[readings.length - 1];
    const prev = readings[readings.length - 2];
    if (last.temperature !== null && prev.temperature !== null) {
      tempDelta = Math.round((last.temperature - prev.temperature) * 100) / 100;
    }
    if (last.humidity !== null && prev.humidity !== null) {
      humDelta = Math.round((last.humidity - prev.humidity) * 100) / 100;
    }
  }

  return {
    count: readings.length,
    validTempCount: tempRes.validCount,
    validHumCount: humRes.validCount,
    temp: tempRes.summary,
    humidity: humRes.summary,
    tempDelta,
    humDelta,
  };
}
