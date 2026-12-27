import { CheckCircle2, Download, Monitor, Share, Smartphone, X } from 'lucide-react';

interface AppInstallModalProps {
  open: boolean;
  onClose: () => void;
  canNativePrompt: boolean;
  onTriggerNativeInstall: () => Promise<void>;
}

export function AppInstallModal({
  open,
  onClose,
  canNativePrompt,
  onTriggerNativeInstall,
}: AppInstallModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="app-install-title"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 bg-gradient-to-r from-[#094786] to-[#1976D2] px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <Smartphone className="h-5 w-5" />
            <div>
              <h2 id="app-install-title" className="text-base font-bold">
                安裝應用程式 (PWA App)
              </h2>
              <p className="text-xs text-sky-100">
                免商店審核即裝即用 · 支援 iOS、Android 與電腦桌面獨立執行
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉"
            className="cursor-pointer rounded-lg bg-white/15 p-1.5 text-white hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs sm:text-sm">
          <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-3.5 text-xs leading-relaxed text-slate-600">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0B57A4]" />
            <span>
              安裝後將在桌面建立專屬圖示，擁有全螢幕無網址列介面與離線快取瀏覽能力。
            </span>
          </div>

          {canNativePrompt && (
            <button
              type="button"
              onClick={() => void onTriggerNativeInstall()}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0B57A4] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#094786]"
            >
              <Download className="h-4 w-4" />
              <span>立即一鍵安裝至裝置</span>
            </button>
          )}

          {/* 條列式安裝步驟：iOS / Android / 電腦 */}
          <ul className="space-y-2.5">
            <li className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <Share className="h-4 w-4 text-[#0B57A4]" />
                <span>1. iOS（iPhone / iPad）</span>
              </div>
              <p className="mt-1.5 pl-6 text-xs leading-relaxed text-slate-600">
                使用 <strong>Safari</strong>（或 iOS 16.4+ Chrome）開啟本網頁 → 點擊工具列的
                <strong>「分享」</strong>圖示 → 選擇<strong>「加入主畫面」</strong> → 點擊右上角
                <strong>「新增」</strong>即可。
              </p>
            </li>

            <li className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <Smartphone className="h-4 w-4 text-[#0B57A4]" />
                <span>2. Android（手機 / 平板）</span>
              </div>
              <p className="mt-1.5 pl-6 text-xs leading-relaxed text-slate-600">
                使用 <strong>Chrome</strong> 開啟本網頁 → 點擊右上角
                <strong>「⋮」選單</strong> → 點選<strong>「安裝應用程式」</strong>或
                <strong>「加到主畫面」</strong>並確認即可。
              </p>
            </li>

            <li className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <Monitor className="h-4 w-4 text-[#0B57A4]" />
                <span>3. 電腦版（Windows / macOS）</span>
              </div>
              <p className="mt-1.5 pl-6 text-xs leading-relaxed text-slate-600">
                使用 <strong>Chrome</strong> 或 <strong>Edge</strong> 開啟本網頁 → 點擊網址列右側的
                <strong>「安裝」圖示</strong>（螢幕加下載箭頭），即可安裝為獨立桌面視窗程式。
              </p>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
