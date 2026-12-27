import { ALL_FIELD_KEYS } from '../config/defaultChannels';
import type {
  ChannelConfig,
  FieldKey,
  NormalizedReading,
  QueryOptions,
  StationDataset,
  ThingSpeakChannelMeta,
  ThingSpeakResponse,
} from '../types/thingspeak';
import {
  calcApparentTemp,
  calcDewPoint,
  calcTHI,
  computeChannelStats,
  parseSensorHumidity,
  parseSensorTemp,
} from '../utils/metrics';
import {
  formatTaipeiChartAxis,
  formatTaipeiDateTime,
  formatTaipeiReference,
  taipeiInputToThingSpeakUtc,
} from '../utils/time';

/**
 * 支援直接輸入純數字 Channel ID ("726135") 或貼上任意 ThingSpeak URL
 * 例如 "https://api.thingspeak.com/channels/726135/feeds.json?results=2"
 */
export function extractChannelId(input: string): string | null {
  const trimmed = input.trim();
  if (/^\d+$/.test(trimmed)) {
    return trimmed;
  }
  const match = trimmed.match(/channels\/(\d+)/i);
  return match ? match[1] : null;
}

function buildThingSpeakUrl(config: ChannelConfig, options?: QueryOptions): string {
  const base = `https://api.thingspeak.com/channels/${encodeURIComponent(config.id)}/feeds.json`;
  const params = new URLSearchParams();

  if (config.apiKey?.trim()) {
    params.set('api_key', config.apiKey.trim());
  }

  if (!options) {
    params.set('results', '100');
  } else if (options.mode === 'range') {
    const startUtc = taipeiInputToThingSpeakUtc(options.startTaipei);
    const endUtc = taipeiInputToThingSpeakUtc(options.endTaipei);
    if (startUtc) params.set('start', startUtc);
    if (endUtc) params.set('end', endUtc);
    params.set('results', '8000');
  } else {
    params.set('results', String(options.results || 100));
  }

  if (options && options.average > 0) {
    params.set('average', String(options.average));
  }

  return `${base}?${params.toString()}`;
}

const earliestEntryCache = new Map<string, number>();

async function fetchEarliestEntryMs(
  config: ChannelConfig,
  meta: ThingSpeakChannelMeta | null,
): Promise<number | null> {
  const cached = earliestEntryCache.get(config.id);
  if (cached !== undefined) return cached;

  try {
    const params = new URLSearchParams();
    if (config.apiKey?.trim()) {
      params.set('api_key', config.apiKey.trim());
    }
    const qs = params.toString();
    const url = `https://api.thingspeak.com/channels/${encodeURIComponent(config.id)}/feeds/1.json${
      qs ? `?${qs}` : ''
    }`;
    const resp = await fetch(url);
    if (resp.ok) {
      const firstFeed = (await resp.json()) as { created_at?: string } | null;
      if (firstFeed?.created_at) {
        const ms = new Date(firstFeed.created_at).getTime();
        if (!Number.isNaN(ms)) {
          earliestEntryCache.set(config.id, ms);
          return ms;
        }
      }
    }
  } catch {
    // 若離線或無 entry_id=1，退回使用 channel.created_at
  }

  if (meta?.created_at) {
    const fallbackMs = new Date(meta.created_at).getTime();
    if (!Number.isNaN(fallbackMs)) {
      earliestEntryCache.set(config.id, fallbackMs);
      return fallbackMs;
    }
  }
  return null;
}

async function fetchFallbackPayload(channelId: string): Promise<ThingSpeakResponse | null> {
  try {
    const resp = await fetch(`./fallback/channel-${encodeURIComponent(channelId)}.json`);
    if (!resp.ok) return null;
    return (await resp.json()) as ThingSpeakResponse;
  } catch {
    return null;
  }
}

export function normalizeFeeds(
  payload: ThingSpeakResponse,
  config: ChannelConfig,
): NormalizedReading[] {
  const rawFeeds = Array.isArray(payload.feeds) ? payload.feeds : [];
  if (rawFeeds.length === 0) return [];

  const sorted = [...rawFeeds].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
  );

  const firstMs = new Date(sorted[0].created_at).getTime();
  const lastMs = new Date(sorted[sorted.length - 1].created_at).getTime();
  const spanMs = Math.max(0, lastMs - firstMs);

  return sorted
    .map((feed, idx) => {
      const timestampMs = new Date(feed.created_at).getTime();
      if (Number.isNaN(timestampMs)) return null;

      const temperature = parseSensorTemp(feed[config.tempField]);
      const humidity = parseSensorHumidity(feed[config.humidityField]);

      return {
        entryId: feed.entry_id ?? idx + 1,
        utcIso: feed.created_at,
        timestampMs,
        taipeiReference: formatTaipeiReference(timestampMs, true),
        taipeiDateTime: formatTaipeiDateTime(timestampMs),
        taipeiAxis: formatTaipeiChartAxis(timestampMs, spanMs),
        temperature,
        humidity,
        apparentTemp: calcApparentTemp(temperature, humidity),
        dewPoint: calcDewPoint(temperature, humidity),
        thi: calcTHI(temperature, humidity),
      } satisfies NormalizedReading;
    })
    .filter((item): item is NormalizedReading => item !== null);
}

export function applyNumericThresholds(
  readings: NormalizedReading[],
  options: QueryOptions,
): NormalizedReading[] {
  const tMin = options.tempMin.trim() !== '' ? Number(options.tempMin) : null;
  const tMax = options.tempMax.trim() !== '' ? Number(options.tempMax) : null;
  const hMin = options.humMin.trim() !== '' ? Number(options.humMin) : null;
  const hMax = options.humMax.trim() !== '' ? Number(options.humMax) : null;

  if (tMin === null && tMax === null && hMin === null && hMax === null) {
    return readings;
  }

  return readings.filter((r) => {
    if (tMin !== null && Number.isFinite(tMin)) {
      if (r.temperature === null || r.temperature < tMin) return false;
    }
    if (tMax !== null && Number.isFinite(tMax)) {
      if (r.temperature === null || r.temperature > tMax) return false;
    }
    if (hMin !== null && Number.isFinite(hMin)) {
      if (r.humidity === null || r.humidity < hMin) return false;
    }
    if (hMax !== null && Number.isFinite(hMax)) {
      if (r.humidity === null || r.humidity > hMax) return false;
    }
    return true;
  });
}

export async function fetchStationDataset(
  config: ChannelConfig,
  options: QueryOptions,
  signal?: AbortSignal,
): Promise<StationDataset> {
  const url = buildThingSpeakUrl(config, options);
  let payload: ThingSpeakResponse | null = null;
  let source: 'live' | 'fallback' = 'live';
  let liveError: string | undefined;

  try {
    const resp = await fetch(url, { signal, cache: 'no-store' });
    if (!resp.ok) {
      throw new Error(`ThingSpeak 回應 HTTP ${resp.status}`);
    }
    payload = (await resp.json()) as ThingSpeakResponse;
  } catch (err) {
    if (signal?.aborted) {
      throw err;
    }
    liveError = err instanceof Error ? err.message : '網路連線失敗';
    const fallback = await fetchFallbackPayload(config.id);
    if (fallback) {
      payload = fallback;
      source = 'fallback';
    }
  }

  if (!payload) {
    return {
      config,
      meta: null,
      readings: [],
      filteredReadings: [],
      latest: null,
      previous: null,
      earliestTimestampMs: null,
      stats: computeChannelStats([]),
      source: 'live',
      fetchedAtMs: Date.now(),
      error: liveError ?? '無法讀取該 Channel 資料，請檢查 ID 或網路狀態',
    };
  }

  const readings = normalizeFeeds(payload, config);
  const filteredReadings = applyNumericThresholds(readings, options);
  const latest = readings.length > 0 ? readings[readings.length - 1] : null;
  const previous = readings.length > 1 ? readings[readings.length - 2] : null;
  const earliestTimestampMs =
    (await fetchEarliestEntryMs(config, payload.channel ?? null)) ??
    readings[0]?.timestampMs ??
    null;

  return {
    config,
    meta: payload.channel ?? null,
    readings,
    filteredReadings,
    latest,
    previous,
    earliestTimestampMs,
    stats: computeChannelStats(filteredReadings),
    source,
    fetchedAtMs: Date.now(),
    error: source === 'fallback' ? `目前顯示離線備援快照（${liveError}）` : undefined,
  };
}

export interface ChannelProbeResult {
  channelId: string;
  meta: ThingSpeakChannelMeta;
  availableFields: { key: FieldKey; label: string; sampleValue: string }[];
  suggestedTempField: FieldKey;
  suggestedHumField: FieldKey;
}

/**
 * 新增自訂測站時的自動連線偵測與欄位智慧推論
 */
export async function probeChannel(
  inputIdOrUrl: string,
  apiKey?: string,
): Promise<ChannelProbeResult> {
  const channelId = extractChannelId(inputIdOrUrl);
  if (!channelId) {
    throw new Error('請輸入有效的 ThingSpeak Channel ID 數字或完整 feeds.json 網址');
  }

  const params = new URLSearchParams({ results: '5' });
  if (apiKey?.trim()) params.set('api_key', apiKey.trim());

  const resp = await fetch(
    `https://api.thingspeak.com/channels/${encodeURIComponent(channelId)}/feeds.json?${params.toString()}`,
  );
  if (!resp.ok) {
    if (resp.status === 404) {
      throw new Error(`找不到 Channel #${channelId}，請確認 ID 是否正確`);
    }
    if (resp.status === 400 || resp.status === 401) {
      throw new Error(`Channel #${channelId} 為私有通道，請提供正確的 Read API Key`);
    }
    throw new Error(`ThingSpeak 連線錯誤 (HTTP ${resp.status})`);
  }

  const data = (await resp.json()) as ThingSpeakResponse;
  const meta = data.channel;
  const lastFeed = data.feeds?.[data.feeds.length - 1];

  const availableFields: { key: FieldKey; label: string; sampleValue: string }[] = [];
  for (const key of ALL_FIELD_KEYS) {
    const label = meta[key];
    const sample = lastFeed?.[key];
    if (label || (sample !== undefined && sample !== null && sample !== '')) {
      availableFields.push({
        key,
        label: label || key,
        sampleValue: sample !== undefined && sample !== null ? String(sample) : '--',
      });
    }
  }

  // 智慧推測哪個欄位是溫度、哪個是濕度
  const tempCandidate = availableFields.find((f) =>
    /溫|temp|°c|celsius/i.test(f.label),
  );
  const humCandidate = availableFields.find((f) =>
    /濕|溼|hum|rh|%/i.test(f.label),
  );

  const suggestedTempField = tempCandidate?.key ?? availableFields[0]?.key ?? 'field1';
  const suggestedHumField =
    humCandidate?.key ??
    availableFields.find((f) => f.key !== suggestedTempField)?.key ??
    'field2';

  return {
    channelId,
    meta,
    availableFields,
    suggestedTempField,
    suggestedHumField,
  };
}
