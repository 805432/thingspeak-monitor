import { AlertTriangle, Clock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AppInstallModal } from './components/AppInstallModal';
import { ChannelManagerModal } from './components/ChannelManagerModal';
import { ComfortMetricsCard } from './components/ComfortMetricsCard';
import { Header } from './components/Header';
import { HistoryCharts } from './components/HistoryCharts';
import { HistoryTable } from './components/HistoryTable';
import { HumidityCard } from './components/HumidityCard';
import { type DataViewTab, QueryFilterBar } from './components/QueryFilterBar';
import { StationStrip } from './components/StationStrip';
import { TemperatureCard } from './components/TemperatureCard';
import { useChannelData } from './hooks/useChannelData';
import { useChannels } from './hooks/useChannels';
import { usePwaInstall } from './hooks/usePwaInstall';
import { exportReadingsToCsv } from './utils/csv';
import { getDefaultTaipeiRangeInputs } from './utils/time';

export function App() {
  const [activeTab, setActiveTab] = useState<DataViewTab>('charts');
  const [compareMode, setCompareMode] = useState<boolean>(false);
  const [channelModalOpen, setChannelModalOpen] = useState<boolean>(false);
  const [installModalOpen, setInstallModalOpen] = useState<boolean>(false);

  // 確保移除舊版可能殘留於瀏覽器的 dark class
  useEffect(() => {
    document.documentElement.classList.remove('dark');
    try {
      localStorage.removeItem('cwa_thingspeak_dark_v1');
    } catch {
      // Ignore storage errors
    }
  }, []);

  const {
    channels,
    enabledChannels,
    selectedChannel,
    setSelectedId,
    addChannel,
    updateChannel,
    removeChannel,
    moveChannel,
    resetDefaults,
    importChannelsJson,
  } = useChannels();

  const {
    query,
    setQuery,
    datasets,
    isLoading,
    isRefreshing,
    refreshIntervalSec,
    setRefreshIntervalSec,
    lastSyncedMs,
    refreshNow,
  } = useChannelData(enabledChannels);

  const { canNativePrompt, isStandalone, promptInstall } = usePwaInstall();

  const activeDataset = datasets[selectedChannel.id];
  const latest = activeDataset?.latest ?? null;
  const isOfflineFallback = activeDataset?.source === 'fallback';

  const handleInstallButtonClick = async () => {
    if (canNativePrompt) {
      const outcome = await promptInstall();
      if (outcome === 'manual') {
        setInstallModalOpen(true);
      }
    } else {
      setInstallModalOpen(true);
    }
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-white text-slate-900">
      <Header
        isRefreshing={isLoading || isRefreshing}
        onRefresh={refreshNow}
        refreshIntervalSec={refreshIntervalSec}
        onChangeInterval={setRefreshIntervalSec}
        lastSyncedMs={lastSyncedMs}
        isOfflineFallback={isOfflineFallback}
        onOpenInstallGuide={() => void handleInstallButtonClick()}
        canNativeInstall={canNativePrompt}
        isStandalone={isStandalone}
      />

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:px-6">
        {/* 頂部地區選擇與多測站速覽列（含新增擴充測站快捷卡） */}
        <StationStrip
          channels={enabledChannels}
          datasets={datasets}
          selectedId={selectedChannel.id}
          onSelect={setSelectedId}
          onOpenAddChannel={() => setChannelModalOpen(true)}
        />

        {/* 錯誤或離線備援提示列 */}
        {activeDataset?.error && (
          <div className="flex items-center gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>{activeDataset.error}</span>
          </div>
        )}

        {/* 主儀表板雙欄等高對齊佈局 (手機 grid-cols-1 + min-w-0 防止橫向撐爆視窗；電腦雙欄等高對齊) */}
        <div className="grid grid-cols-1 gap-4 sm:gap-5 lg:grid-cols-12 lg:items-stretch">
          {/* 左欄 (5/12)：台灣資料時間 + 溫度橫條卡 + 圓形濕度計卡 + 氣象衍生指標 */}
          <div className="flex min-w-0 flex-col gap-4 lg:col-span-5">
            {/* 資料時間資訊卡 */}
            <div className="shrink-0 rounded-2xl border border-slate-200/90 bg-white px-4 py-3.5 shadow-xs sm:px-5 sm:py-4">
              <div className="flex items-center gap-2 text-slate-900 sm:gap-2.5">
                <Clock className="h-4 w-4 shrink-0 sm:h-5 sm:w-5" />
                <span className="text-base font-bold tracking-tight sm:text-xl">
                  資料時間：
                  {isLoading && !latest
                    ? '讀取感測資料中...'
                    : latest
                      ? latest.taipeiReference
                      : '尚無回傳資料'}
                </span>
              </div>
            </div>

            <TemperatureCard
              temperature={latest?.temperature ?? null}
              delta={activeDataset?.stats.tempDelta ?? null}
              summary={
                activeDataset?.stats.temp ?? { min: null, max: null, avg: null }
              }
            />

            <HumidityCard
              humidity={latest?.humidity ?? null}
              delta={activeDataset?.stats.humDelta ?? null}
              summary={
                activeDataset?.stats.humidity ?? { min: null, max: null, avg: null }
              }
            />

            <div className="shrink-0">
              <ComfortMetricsCard reading={latest} />
            </div>
          </div>

          {/* 右欄 (7/12)：以左欄自然高度為基準鎖定上下邊界，絕不反向拉伸左欄 */}
          <div className="min-w-0 lg:relative lg:col-span-7">
            <div className="flex min-w-0 flex-col gap-4 lg:absolute lg:inset-0">
              <div className="shrink-0">
                <QueryFilterBar
                  query={query}
                  onChangeQuery={setQuery}
                  activeTab={activeTab}
                  onChangeTab={setActiveTab}
                  compareMode={compareMode}
                  onToggleCompare={() => setCompareMode((c) => !c)}
                  stationCount={enabledChannels.length}
                  totalCount={activeDataset?.readings.length ?? 0}
                  filteredCount={activeDataset?.filteredReadings.length ?? 0}
                  earliestMs={activeDataset?.earliestTimestampMs ?? null}
                  latestMs={latest?.timestampMs ?? null}
                  onExportCsv={() =>
                    exportReadingsToCsv(
                      selectedChannel.alias,
                      selectedChannel.id,
                      activeDataset?.filteredReadings ?? [],
                    )
                  }
                />
              </div>

              {activeTab === 'charts' ? (
                <HistoryCharts
                  dataset={activeDataset}
                  allDatasets={datasets}
                  channels={enabledChannels}
                  compareMode={compareMode}
                  onJumpToLatest={() => {
                    const anchor = latest?.timestampMs ?? Date.now();
                    const { start, end } = getDefaultTaipeiRangeInputs(24, anchor);
                    setQuery((prev) => ({
                      ...prev,
                      startTaipei: start,
                      endTaipei: end,
                      tempMin: '',
                      tempMax: '',
                      humMin: '',
                      humMax: '',
                    }));
                  }}
                />
              ) : (
                <HistoryTable
                  stationAlias={selectedChannel.alias}
                  readings={activeDataset?.filteredReadings ?? []}
                />
              )}
            </div>
          </div>
        </div>
      </main>

      <footer className="mt-10 border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 sm:px-6">
          <span>
            溫溼度資訊監測平台 · 資料來源：ThingSpeak IoT (宜蘭 #726135 / 三星 #1079893 / 南澳 #1248765 及自訂擴充通道)
          </span>
          <span>時區基準：台灣標準時間 Asia/Taipei (UTC+8) · PWA 離線支援</span>
        </div>
      </footer>

      {/* 測站管理與新增 Modal（由測站列「+ 新增擴充測站」開啟） */}
      <ChannelManagerModal
        open={channelModalOpen}
        onClose={() => setChannelModalOpen(false)}
        channels={channels}
        onAddChannel={addChannel}
        onUpdateChannel={updateChannel}
        onRemoveChannel={removeChannel}
        onMoveChannel={moveChannel}
        onResetDefaults={resetDefaults}
        onImportJson={importChannelsJson}
      />

      {/* 手機與電腦 App 安裝說明 Modal */}
      <AppInstallModal
        open={installModalOpen}
        onClose={() => setInstallModalOpen(false)}
        canNativePrompt={canNativePrompt}
        onTriggerNativeInstall={async () => {
          await promptInstall();
          setInstallModalOpen(false);
        }}
      />
    </div>
  );
}
