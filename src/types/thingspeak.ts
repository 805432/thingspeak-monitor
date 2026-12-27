export type FieldKey =
  | 'field1'
  | 'field2'
  | 'field3'
  | 'field4'
  | 'field5'
  | 'field6'
  | 'field7'
  | 'field8';

export interface ChannelConfig {
  id: string;
  alias: string;
  subtitle?: string;
  apiKey?: string;
  tempField: FieldKey;
  humidityField: FieldKey;
  color: string;
  isBuiltIn?: boolean;
  enabled: boolean;
  order: number;
}

export interface ThingSpeakChannelMeta {
  id: number;
  name: string;
  description?: string;
  latitude?: string;
  longitude?: string;
  field1?: string;
  field2?: string;
  field3?: string;
  field4?: string;
  field5?: string;
  field6?: string;
  field7?: string;
  field8?: string;
  created_at: string;
  updated_at: string;
  last_entry_id?: number;
}

export interface ThingSpeakRawFeed {
  created_at: string;
  entry_id: number;
  field1?: string | null;
  field2?: string | null;
  field3?: string | null;
  field4?: string | null;
  field5?: string | null;
  field6?: string | null;
  field7?: string | null;
  field8?: string | null;
}

export interface ThingSpeakResponse {
  channel: ThingSpeakChannelMeta;
  feeds: ThingSpeakRawFeed[];
}

export interface NormalizedReading {
  entryId: number;
  utcIso: string;
  timestampMs: number;
  /** e.g. "12/23 星期三 23:27:36" */
  taipeiReference: string;
  /** e.g. "2026/12/23 23:27:36" */
  taipeiDateTime: string;
  /** Short label for chart X-axis */
  taipeiAxis: string;
  temperature: number | null;
  humidity: number | null;
  apparentTemp: number | null;
  dewPoint: number | null;
  thi: number | null;
}

export interface MetricSummary {
  min: number | null;
  max: number | null;
  avg: number | null;
  minTime?: string;
  maxTime?: string;
}

export interface ChannelStats {
  count: number;
  validTempCount: number;
  validHumCount: number;
  temp: MetricSummary;
  humidity: MetricSummary;
  tempDelta: number | null;
  humDelta: number | null;
}

export interface QueryOptions {
  mode: 'results' | 'range';
  results: number;
  /** Taiwan local datetime-local format YYYY-MM-DDTHH:mm */
  startTaipei: string;
  /** Taiwan local datetime-local format YYYY-MM-DDTHH:mm */
  endTaipei: string;
  /** 0 = raw, 10 / 30 / 60 / 240 minutes average */
  average: number;
  tempMin: string;
  tempMax: string;
  humMin: string;
  humMax: string;
}

export interface StationDataset {
  config: ChannelConfig;
  meta: ThingSpeakChannelMeta | null;
  readings: NormalizedReading[];
  filteredReadings: NormalizedReading[];
  latest: NormalizedReading | null;
  previous: NormalizedReading | null;
  /** 該 Channel 資料庫最早可查紀錄時間戳 (ms)，用於鎖定日期選擇器下限 */
  earliestTimestampMs: number | null;
  stats: ChannelStats;
  source: 'live' | 'fallback';
  fetchedAtMs: number;
  error?: string;
}
