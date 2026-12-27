import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { ALL_FIELD_KEYS, STATION_PALETTE } from '../config/defaultChannels';
import { type ChannelProbeResult, probeChannel } from '../services/thingspeakApi';
import type { ChannelConfig, FieldKey } from '../types/thingspeak';

interface ChannelManagerModalProps {
  open: boolean;
  onClose: () => void;
  channels: ChannelConfig[];
  onAddChannel: (ch: Omit<ChannelConfig, 'order' | 'color'> & { color?: string }) => void;
  onUpdateChannel: (id: string, patch: Partial<ChannelConfig>) => void;
  onRemoveChannel: (id: string) => void;
  onMoveChannel: (id: string, dir: 'up' | 'down') => void;
  onResetDefaults: () => void;
  onImportJson: (jsonText: string) => void;
}

export function ChannelManagerModal({
  open,
  onClose,
  channels,
  onAddChannel,
  onUpdateChannel,
  onRemoveChannel,
  onMoveChannel,
  onResetDefaults,
  onImportJson,
}: ChannelManagerModalProps) {
  const [urlOrId, setUrlOrId] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [alias, setAlias] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [tempField, setTempField] = useState<FieldKey>('field1');
  const [humidityField, setHumidityField] = useState<FieldKey>('field2');
  const [color, setColor] = useState(
    STATION_PALETTE[channels.length % STATION_PALETTE.length],
  );
  const [probing, setProbing] = useState(false);
  const [probeResult, setProbeResult] = useState<ChannelProbeResult | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const handleProbe = async () => {
    setFormError(null);
    setStatusNote(null);
    if (!urlOrId.trim()) {
      setFormError('請先輸入 ThingSpeak Channel ID 或 feeds.json 網址');
      return;
    }
    setProbing(true);
    try {
      const res = await probeChannel(urlOrId, apiKey);
      setProbeResult(res);
      setUrlOrId(res.channelId);
      if (!alias.trim()) {
        setAlias(res.meta.name || `測站 ${res.channelId}`);
      }
      if (!subtitle.trim() && res.meta.description) {
        setSubtitle(res.meta.description);
      }
      setTempField(res.suggestedTempField);
      setHumidityField(res.suggestedHumField);
      setStatusNote(
        `成功連線至「${res.meta.name}」(#${res.channelId})，已自動帶入建議欄位！`,
      );
    } catch (err) {
      setProbeResult(null);
      setFormError(err instanceof Error ? err.message : '測站偵測失敗');
    } finally {
      setProbing(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const idMatch = urlOrId.trim().match(/^\d+$/)
      ? urlOrId.trim()
      : urlOrId.match(/channels\/(\d+)/i)?.[1];

    if (!idMatch) {
      setFormError('請輸入有效的數字 Channel ID 或包含 channels/{ID} 的網址');
      return;
    }

    onAddChannel({
      id: idMatch,
      alias: alias.trim() || probeResult?.meta.name || `測站 ${idMatch}`,
      subtitle: subtitle.trim() || undefined,
      apiKey: apiKey.trim() || undefined,
      tempField,
      humidityField,
      color,
      enabled: true,
    });

    setUrlOrId('');
    setApiKey('');
    setAlias('');
    setSubtitle('');
    setProbeResult(null);
    setStatusNote(`已成功加入測站 #${idMatch}！`);
  };

  const handleExportConfig = () => {
    const blob = new Blob([JSON.stringify(channels, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'thingspeak-channels-config.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      onImportJson(text);
      setStatusNote('已成功匯入測站設定檔！');
      setFormError(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '匯入 JSON 失敗');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="channel-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        {/* 頂部標題 */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-gradient-to-r from-[#094786] to-[#1976D2] px-5 py-4 text-white">
          <div>
            <h2 id="channel-modal-title" className="text-base font-bold sm:text-lg">
              新增與管理擴充測站 (ThingSpeak Channel)
            </h2>
            <p className="text-xs text-sky-100">
              支援動態新增任意公開或私有 ThingSpeak Channel、自訂欄位對應與排序
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉視窗"
            className="cursor-pointer rounded-lg bg-white/15 p-1.5 text-white hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          {/* 訊息提示 */}
          {formError && (
            <div className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800">
              {formError}
            </div>
          )}
          {statusNote && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{statusNote}</span>
            </div>
          )}

          {/* 新增 Channel 表單 */}
          <form
            onSubmit={handleSubmit}
            className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
          >
            <h3 className="text-sm font-bold text-slate-800">
              新增或更新 ThingSpeak Channel
            </h3>

            <div className="grid gap-3 sm:grid-cols-12">
              <div className="sm:col-span-7">
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Channel ID 或完整 feeds.json 網址 *
                </label>
                <input
                  type="text"
                  value={urlOrId}
                  onChange={(e) => setUrlOrId(e.target.value)}
                  placeholder="例如: 726135 或 https://api.thingspeak.com/channels/726135/feeds.json"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#0B57A4] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  Read API Key（公開免填）
                </label>
                <input
                  type="text"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="選填"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 focus:border-[#0B57A4] focus:outline-none"
                />
              </div>

              <div className="flex items-end sm:col-span-2">
                <button
                  type="button"
                  onClick={() => void handleProbe()}
                  disabled={probing}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-700 disabled:opacity-50"
                >
                  {probing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Search className="h-3.5 w-3.5" />
                  )}
                  <span>自動偵測</span>
                </button>
              </div>
            </div>

            {/* 偵測到的欄位預覽 */}
            {probeResult && (
              <div className="rounded-xl bg-white p-3 text-xs ring-1 ring-slate-200">
                <div className="font-semibold text-[#0B57A4]">
                  遠端通道資訊：{probeResult.meta.name} (#{probeResult.channelId})
                </div>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {probeResult.availableFields.map((f) => (
                    <span
                      key={f.key}
                      className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700"
                    >
                      {f.key} ({f.label}): <strong>{f.sampleValue}</strong>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  顯示名稱 (Alias)
                </label>
                <input
                  type="text"
                  value={alias}
                  onChange={(e) => setAlias(e.target.value)}
                  placeholder="例如: 羅東 / 礁溪"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  溫度對應欄位
                </label>
                <select
                  value={tempField}
                  onChange={(e) => setTempField(e.target.value as FieldKey)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  {ALL_FIELD_KEYS.map((fk) => (
                    <option key={fk} value={fk}>
                      {fk}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  濕度對應欄位
                </label>
                <select
                  value={humidityField}
                  onChange={(e) => setHumidityField(e.target.value as FieldKey)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                >
                  {ALL_FIELD_KEYS.map((fk) => (
                    <option key={fk} value={fk}>
                      {fk}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">
                  代表色與新增
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    aria-label="選擇代表色"
                    className="h-8 w-10 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                  />
                  <button
                    type="submit"
                    className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg bg-[#0B57A4] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#094786]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>加入測站</span>
                  </button>
                </div>
              </div>
            </div>
          </form>

          {/* 已設定之測站清單 */}
          <div>
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-800">
                目前已納管測站清單 ({channels.length})
              </h3>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleExportConfig}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>匯出設定 JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>匯入設定</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json"
                  onChange={(e) => void handleImportFile(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={onResetDefaults}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>還原預設三站</span>
                </button>
              </div>
            </div>

            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {channels.map((ch, idx) => (
                <div
                  key={ch.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={ch.enabled}
                      onChange={(e) =>
                        onUpdateChannel(ch.id, { enabled: e.target.checked })
                      }
                      title="啟用或暫停此測站"
                      className="h-4 w-4 cursor-pointer accent-[#0B57A4]"
                    />
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: ch.color }}
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={ch.alias}
                          onChange={(e) =>
                            onUpdateChannel(ch.id, { alias: e.target.value })
                          }
                          aria-label={`${ch.alias} 名稱`}
                          className="w-28 rounded border border-transparent bg-transparent px-1 py-0.5 text-sm font-bold text-slate-900 hover:border-slate-300 focus:border-[#0B57A4] focus:bg-white focus:outline-none"
                        />
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                          ID: {ch.id}
                        </span>
                        {ch.isBuiltIn && (
                          <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#0B57A4]">
                            預設測站
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        溫度欄位: <code>{ch.tempField}</code> · 濕度欄位:{' '}
                        <code>{ch.humidityField}</code>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onMoveChannel(ch.id, 'up')}
                      title="上移順序"
                      className="cursor-pointer rounded p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === channels.length - 1}
                      onClick={() => onMoveChannel(ch.id, 'down')}
                      title="下移順序"
                      className="cursor-pointer rounded p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    {channels.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onRemoveChannel(ch.id)}
                        title="移除此測站"
                        className="cursor-pointer rounded p-1.5 text-rose-500 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
