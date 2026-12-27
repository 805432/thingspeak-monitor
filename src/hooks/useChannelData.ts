import { useCallback, useEffect, useRef, useState } from 'react';
import { applyNumericThresholds, fetchStationDataset } from '../services/thingspeakApi';
import type { ChannelConfig, QueryOptions, StationDataset } from '../types/thingspeak';
import { computeChannelStats } from '../utils/metrics';
import { getDefaultTaipeiRangeInputs } from '../utils/time';

export function createInitialQueryOptions(): QueryOptions {
  const { start, end } = getDefaultTaipeiRangeInputs(6);
  return {
    mode: 'results',
    results: 60,
    startTaipei: start,
    endTaipei: end,
    average: 0,
    tempMin: '',
    tempMax: '',
    humMin: '',
    humMax: '',
  };
}

export function useChannelData(enabledChannels: ChannelConfig[]) {
  const [query, setQuery] = useState<QueryOptions>(createInitialQueryOptions);
  const [datasets, setDatasets] = useState<Record<string, StationDataset>>({});
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [refreshIntervalSec, setRefreshIntervalSec] = useState<number>(60);
  const [lastSyncedMs, setLastSyncedMs] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // 只影響前端數值門檻過濾的欄位不需重打 API，影響 ThingSpeak 參數的欄位才重抓
  const apiQueryKey = JSON.stringify({
    channels: enabledChannels.map((c) => ({
      id: c.id,
      apiKey: c.apiKey,
      tf: c.tempField,
      hf: c.humidityField,
      alias: c.alias,
      color: c.color,
    })),
    mode: query.mode,
    results: query.results,
    startTaipei: query.mode === 'range' ? query.startTaipei : '',
    endTaipei: query.mode === 'range' ? query.endTaipei : '',
    average: query.average,
  });

  const loadAll = useCallback(
    async (silent = false) => {
      if (enabledChannels.length === 0) return;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (silent) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }

      try {
        const results = await Promise.all(
          enabledChannels.map((ch) => fetchStationDataset(ch, query, controller.signal)),
        );
        if (controller.signal.aborted) return;

        const nextMap: Record<string, StationDataset> = {};
        for (const ds of results) {
          nextMap[ds.config.id] = ds;
        }
        setDatasets(nextMap);
        setLastSyncedMs(Date.now());
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [apiQueryKey],
  );

  useEffect(() => {
    void loadAll(Object.keys(datasets).length > 0);
    return () => {
      abortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadAll]);

  // 前端即時套用溫度 / 濕度上下限過濾，零延遲更新圖表與統計
  useEffect(() => {
    setDatasets((prev) => {
      const entries = Object.entries(prev);
      if (entries.length === 0) return prev;
      const updated: Record<string, StationDataset> = {};
      for (const [id, ds] of entries) {
        const filteredReadings = applyNumericThresholds(ds.readings, query);
        updated[id] = {
          ...ds,
          filteredReadings,
          stats: computeChannelStats(filteredReadings),
        };
      }
      return updated;
    });
  }, [query.tempMin, query.tempMax, query.humMin, query.humMax, query]);

  // 自動定時輪詢
  useEffect(() => {
    if (refreshIntervalSec <= 0) return undefined;
    const timer = window.setInterval(() => {
      void loadAll(true);
    }, refreshIntervalSec * 1000);
    return () => window.clearInterval(timer);
  }, [refreshIntervalSec, loadAll]);

  const refreshNow = useCallback(() => {
    void loadAll(true);
  }, [loadAll]);

  return {
    query,
    setQuery,
    datasets,
    isLoading,
    isRefreshing,
    refreshIntervalSec,
    setRefreshIntervalSec,
    lastSyncedMs,
    refreshNow,
  };
}
