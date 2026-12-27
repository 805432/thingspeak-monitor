import { CloudRain, Gauge, ThermometerSun } from 'lucide-react';
import type { NormalizedReading } from '../types/thingspeak';
import { getTHIDescription } from '../utils/metrics';

interface ComfortMetricsCardProps {
  reading: NormalizedReading | null;
}

export function ComfortMetricsCard({ reading }: ComfortMetricsCardProps) {
  const apparent = reading?.apparentTemp ?? null;
  const dewPoint = reading?.dewPoint ?? null;
  const thi = reading?.thi ?? null;

  // 溫露點差 (T - Td) 小於 2°C 代表空氣極接近飽和起霧/降雨
  const spread =
    reading?.temperature !== null &&
    reading?.temperature !== undefined &&
    dewPoint !== null
      ? Math.round((reading.temperature - dewPoint) * 10) / 10
      : null;

  return (
    <section
      aria-label="氣象衍生舒適度指標"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
    >
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-xs font-bold tracking-wider text-[#0B57A4] uppercase">
          氣象署衍生環境指標（自動演算）
        </h3>
        <span className="text-[11px] font-medium text-slate-500">依據即時溫濕度推算</span>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
            <ThermometerSun className="h-3.5 w-3.5 text-orange-500" />
            <span>體感溫度</span>
          </div>
          <div className="mt-1 font-mono text-lg font-extrabold text-slate-900">
            {apparent !== null ? `${apparent.toFixed(1)}°C` : '--'}
          </div>
          <div className="mt-0.5 text-[11px] font-medium text-slate-600">
            考量水氣蒸散效應
          </div>
        </div>

        <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
            <CloudRain className="h-3.5 w-3.5 text-sky-500" />
            <span>露點溫度</span>
          </div>
          <div className="mt-1 font-mono text-lg font-extrabold text-slate-900">
            {dewPoint !== null ? `${dewPoint.toFixed(1)}°C` : '--'}
          </div>
          <div
            className={`mt-0.5 text-[11px] font-medium ${
              spread !== null && spread <= 2 ? 'text-sky-700' : 'text-slate-600'
            }`}
          >
            {spread !== null
              ? spread <= 2
                ? '極易結露/起霧'
                : `溫露差 ${spread}°C`
              : '凝結臨界溫度'}
          </div>
        </div>

        <div className="rounded-xl bg-white p-3 ring-1 ring-slate-200">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
            <Gauge className="h-3.5 w-3.5 text-emerald-500" />
            <span>舒適度 THI</span>
          </div>
          <div className="mt-1 font-mono text-lg font-extrabold text-slate-900">
            {thi !== null ? thi.toFixed(1) : '--'}
          </div>
          <div className="mt-0.5 text-[11px] font-semibold text-emerald-700">
            {getTHIDescription(thi)}
          </div>
        </div>
      </div>
    </section>
  );
}
