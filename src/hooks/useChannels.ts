import { useCallback, useEffect, useMemo, useState } from 'react';
import { DEFAULT_CHANNELS, STATION_PALETTE } from '../config/defaultChannels';
import type { ChannelConfig } from '../types/thingspeak';

const STORAGE_KEY = 'cwa_thingspeak_channels_v1';
const SELECTED_KEY = 'cwa_thingspeak_selected_id_v1';

function loadStoredChannels(): ChannelConfig[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CHANNELS;
    const parsed = JSON.parse(raw) as ChannelConfig[];
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_CHANNELS;
    return [...parsed].sort((a, b) => a.order - b.order);
  } catch {
    return DEFAULT_CHANNELS;
  }
}

export function useChannels() {
  const [channels, setChannels] = useState<ChannelConfig[]>(loadStoredChannels);
  const [selectedId, setSelectedId] = useState<string>(() => {
    const saved = localStorage.getItem(SELECTED_KEY);
    const list = loadStoredChannels();
    if (saved && list.some((c) => c.id === saved && c.enabled)) {
      return saved;
    }
    return list.find((c) => c.enabled)?.id ?? list[0]?.id ?? '726135';
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(channels));
    } catch {
      // Ignore storage quota errors
    }
  }, [channels]);

  useEffect(() => {
    try {
      localStorage.setItem(SELECTED_KEY, selectedId);
    } catch {
      // Ignore storage quota errors
    }
  }, [selectedId]);

  const enabledChannels = useMemo(
    () => channels.filter((c) => c.enabled).sort((a, b) => a.order - b.order),
    [channels],
  );

  const selectedChannel = useMemo(
    () =>
      enabledChannels.find((c) => c.id === selectedId) ??
      enabledChannels[0] ??
      channels[0] ??
      DEFAULT_CHANNELS[0],
    [channels, enabledChannels, selectedId],
  );

  useEffect(() => {
    if (selectedChannel && selectedChannel.id !== selectedId) {
      setSelectedId(selectedChannel.id);
    }
  }, [selectedChannel, selectedId]);

  const addChannel = useCallback(
    (newChannel: Omit<ChannelConfig, 'order' | 'color'> & { color?: string }) => {
      setChannels((prev) => {
        const cleanId = newChannel.id.trim();
        const existingIdx = prev.findIndex((c) => c.id === cleanId);
        const color =
          newChannel.color ?? STATION_PALETTE[prev.length % STATION_PALETTE.length];

        if (existingIdx >= 0) {
          const updated = [...prev];
          updated[existingIdx] = {
            ...updated[existingIdx],
            ...newChannel,
            id: cleanId,
            color: newChannel.color ?? updated[existingIdx].color,
            enabled: true,
          };
          return updated;
        }

        const maxOrder = prev.reduce((m, c) => Math.max(m, c.order), -1);
        return [
          ...prev,
          {
            ...newChannel,
            id: cleanId,
            color,
            enabled: true,
            order: maxOrder + 1,
          },
        ];
      });
      setSelectedId(newChannel.id.trim());
    },
    [],
  );

  const updateChannel = useCallback((id: string, patch: Partial<ChannelConfig>) => {
    setChannels((prev) =>
      prev.map((ch) => {
        if (ch.id !== id) return ch;
        if (patch.enabled === false) {
          const enabledCount = prev.filter((c) => c.enabled).length;
          if (enabledCount <= 1 && ch.enabled) {
            return ch;
          }
        }
        return { ...ch, ...patch };
      }),
    );
  }, []);

  const removeChannel = useCallback((id: string) => {
    setChannels((prev) => {
      if (prev.length <= 1) return prev;
      return prev
        .filter((c) => c.id !== id)
        .map((c, idx) => ({ ...c, order: idx }));
    });
  }, []);

  const moveChannel = useCallback((id: string, direction: 'up' | 'down') => {
    setChannels((prev) => {
      const sorted = [...prev].sort((a, b) => a.order - b.order);
      const idx = sorted.findIndex((c) => c.id === id);
      if (idx < 0) return prev;
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (swapIdx < 0 || swapIdx >= sorted.length) return prev;

      const copy = [...sorted];
      [copy[idx], copy[swapIdx]] = [copy[swapIdx], copy[idx]];
      return copy.map((c, i) => ({ ...c, order: i }));
    });
  }, []);

  const resetDefaults = useCallback(() => {
    setChannels(DEFAULT_CHANNELS);
    setSelectedId(DEFAULT_CHANNELS[0].id);
  }, []);

  const importChannelsJson = useCallback((jsonText: string) => {
    const parsed = JSON.parse(jsonText) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error('JSON 格式錯誤：需為非空的測站設定陣列');
    }
    const sanitized: ChannelConfig[] = parsed.map((item, idx) => {
      const obj = item as Partial<ChannelConfig>;
      if (!obj.id || !obj.alias) {
        throw new Error(`第 ${idx + 1} 筆設定缺少 id 或 alias`);
      }
      return {
        id: String(obj.id).trim(),
        alias: String(obj.alias).trim(),
        subtitle: obj.subtitle ? String(obj.subtitle) : undefined,
        apiKey: obj.apiKey ? String(obj.apiKey) : undefined,
        tempField: obj.tempField ?? 'field1',
        humidityField: obj.humidityField ?? 'field2',
        color: obj.color ?? STATION_PALETTE[idx % STATION_PALETTE.length],
        isBuiltIn: Boolean(obj.isBuiltIn),
        enabled: obj.enabled !== false,
        order: idx,
      };
    });
    setChannels(sanitized);
    setSelectedId(sanitized.find((c) => c.enabled)?.id ?? sanitized[0].id);
  }, []);

  return {
    channels,
    enabledChannels,
    selectedId,
    selectedChannel,
    setSelectedId,
    addChannel,
    updateChannel,
    removeChannel,
    moveChannel,
    resetDefaults,
    importChannelsJson,
  };
}
