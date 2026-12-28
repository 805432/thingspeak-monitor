#!/usr/bin/env python3
"""
ThingSpeak 溫溼度測站資料檢測、離線備援快照生成、PWA 圖示產生與 CSV 匯出工具
零第三方套件依賴（僅使用 Python 標準函式庫），可直接於任何 Python 3.9+ 環境執行。

用法:
  python scripts/thingspeak_tool.py check               # 檢測預設三站連線與台灣當地時間摘要
  python scripts/thingspeak_tool.py sync --results 200  # 抓取最新資料並寫入 public/fallback/*.json 供離線備援
  python scripts/thingspeak_tool.py export --results 500# 批次匯出三站歷史資料至 exports/*.csv (UTF-8 BOM)
  python scripts/thingspeak_tool.py icons               # 產生 PWA 多尺寸 PNG 圖示 (192x192, 512x512, 180x180)
"""

from __future__ import annotations

import argparse
import csv
import json
import math
import struct
import sys
import urllib.error
import urllib.parse
import urllib.request
import zipfile
import zlib
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

TAIPEI_TZ = timezone(timedelta(hours=8), name="Asia/Taipei")
WEEKDAYS_ZH = ["星期一", "星期二", "星期三", "星期四", "星期五", "星期六", "星期日"]

DEFAULT_CHANNELS = [
    {"id": "726135", "alias": "宜蘭", "temp_field": "field1", "hum_field": "field2"},
    {"id": "1079893", "alias": "三星", "temp_field": "field1", "hum_field": "field2"},
    {"id": "1248765", "alias": "南澳", "temp_field": "field1", "hum_field": "field2"},
]

ROOT_DIR = Path(__file__).resolve().parent.parent
FALLBACK_DIR = ROOT_DIR / "public" / "fallback"
ICONS_DIR = ROOT_DIR / "public" / "icons"
EXPORTS_DIR = ROOT_DIR / "exports"


def utc_to_taipei_str(iso_str: str | None) -> str:
    if not iso_str:
        return "無時間資料"
    try:
        dt_utc = datetime.fromisoformat(iso_str.replace("Z", "+00:00"))
        dt_tw = dt_utc.astimezone(TAIPEI_TZ)
        weekday = WEEKDAYS_ZH[dt_tw.weekday()]
        return f"{dt_tw:%Y/%m/%d} ({weekday}) {dt_tw:%H:%M:%S}"
    except ValueError:
        return iso_str


def safe_float(val: Any) -> float | None:
    if val is None:
        return None
    try:
        num = float(str(val).strip())
        return num if math.isfinite(num) else None
    except (ValueError, TypeError):
        return None


def fetch_channel(channel_id: str, results: int = 120) -> dict[str, Any]:
    params = urllib.parse.urlencode({"results": results})
    url = f"https://api.thingspeak.com/channels/{channel_id}/feeds.json?{params}"
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "CWA-ThingSpeak-Monitor/1.0 (Python Tool)"},
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        raw = resp.read().decode("utf-8")
        return json.loads(raw)


def summarize_channel(meta: dict[str, str], payload: dict[str, Any]) -> dict[str, Any]:
    ch = payload.get("channel", {})
    feeds = payload.get("feeds", [])
    tf = meta["temp_field"]
    hf = meta["hum_field"]

    temps = [v for f in feeds if (v := safe_float(f.get(tf))) is not None and -40 <= v <= 85]
    hums = [v for f in feeds if (v := safe_float(f.get(hf))) is not None and 0 <= v <= 100]
    latest = feeds[-1] if feeds else {}

    return {
        "id": meta["id"],
        "alias": meta["alias"],
        "remote_name": ch.get("name", ""),
        "field1_label": ch.get("field1", ""),
        "field2_label": ch.get("field2", ""),
        "latitude": ch.get("latitude"),
        "longitude": ch.get("longitude"),
        "feed_count": len(feeds),
        "latest_utc": latest.get("created_at"),
        "latest_taipei": utc_to_taipei_str(latest.get("created_at")),
        "latest_temp": safe_float(latest.get(tf)),
        "latest_hum": safe_float(latest.get(hf)),
        "temp_min": round(min(temps), 2) if temps else None,
        "temp_max": round(max(temps), 2) if temps else None,
        "temp_avg": round(sum(temps) / len(temps), 2) if temps else None,
        "hum_min": round(min(hums), 2) if hums else None,
        "hum_max": round(max(hums), 2) if hums else None,
        "hum_avg": round(sum(hums) / len(hums), 2) if hums else None,
    }


def cmd_check(results: int) -> int:
    print(f"=== ThingSpeak 測站連線檢測 (每站取最新 {results} 筆) ===")
    exit_code = 0
    for ch in DEFAULT_CHANNELS:
        try:
            data = fetch_channel(ch["id"], results=results)
            s = summarize_channel(ch, data)
            print(
                f"\n[{s['alias']} | ID: {s['id']}] 遠端名稱: {s['remote_name']} "
                f"({s['field1_label']} / {s['field2_label']})"
            )
            print(f"  最新時間 (UTC)     : {s['latest_utc']}")
            print(f"  最新時間 (台灣時間): {s['latest_taipei']}")
            print(f"  最新讀值           : 溫度={s['latest_temp']}°C, 濕度={s['latest_hum']}%")
            print(
                f"  區間統計 ({s['feed_count']} 筆)  : "
                f"溫度 {s['temp_min']}~{s['temp_max']}°C (均 {s['temp_avg']}°C) | "
                f"濕度 {s['hum_min']}~{s['hum_max']}% (均 {s['hum_avg']}%)"
            )
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
            print(f"\n[{ch['alias']} | ID: {ch['id']}] 連線失敗: {exc}", file=sys.stderr)
            exit_code = 1
    return exit_code


def cmd_sync(results: int) -> int:
    FALLBACK_DIR.mkdir(parents=True, exist_ok=True)
    manifest: dict[str, Any] = {
        "synced_at_utc": datetime.now(timezone.utc).isoformat(),
        "synced_at_taipei": datetime.now(TAIPEI_TZ).strftime("%Y/%m/%d %H:%M:%S"),
        "channels": {},
    }
    for ch in DEFAULT_CHANNELS:
        try:
            data = fetch_channel(ch["id"], results=results)
            out_file = FALLBACK_DIR / f"channel-{ch['id']}.json"
            out_file.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
            summary = summarize_channel(ch, data)
            manifest["channels"][ch["id"]] = summary
            print(f"[OK] 已寫入備援快照: {out_file.relative_to(ROOT_DIR)} ({summary['feed_count']} 筆)")
        except Exception as exc:
            print(f"[WARN] 測站 {ch['alias']} ({ch['id']}) 同步失敗: {exc}", file=sys.stderr)

    index_file = FALLBACK_DIR / "index.json"
    index_file.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[OK] 快照索引已更新: {index_file.relative_to(ROOT_DIR)}")
    return 0


def cmd_export(results: int) -> int:
    EXPORTS_DIR.mkdir(parents=True, exist_ok=True)
    for ch in DEFAULT_CHANNELS:
        data = fetch_channel(ch["id"], results=results)
        feeds = data.get("feeds", [])
        out_csv = EXPORTS_DIR / f"{ch['alias']}_{ch['id']}.csv"
        with out_csv.open("w", encoding="utf-8-sig", newline="") as fp:
            writer = csv.writer(fp)
            writer.writerow(["entry_id", "UTC時間", "台灣時間", "溫度(°C)", "濕度(%)"])
            for row in feeds:
                writer.writerow(
                    [
                        row.get("entry_id", ""),
                        row.get("created_at", ""),
                        utc_to_taipei_str(row.get("created_at")),
                        row.get(ch["temp_field"], ""),
                        row.get(ch["hum_field"], ""),
                    ]
                )
        print(f"[OK] 已匯出 CSV: {out_csv.relative_to(ROOT_DIR)} ({len(feeds)} 筆)")
    return 0


def _write_png_icon(path: Path, size: int) -> None:
    """使用純標準庫繪製中央氣象署深海藍漸層圓角溫濕度圖示 PNG。"""
    rows = []
    cx, cy = size / 2.0, size / 2.0
    radius = size * 0.44

    for y in range(size):
        row = bytearray([0])  # PNG filter type 0
        ny = y / max(size - 1, 1)
        # Deep CWA blue vertical gradient (#094786 -> #1575C8)
        bg_r = int(9 + (21 - 9) * ny)
        bg_g = int(71 + (117 - 71) * ny)
        bg_b = int(134 + (200 - 134) * ny)

        for x in range(size):
            # Rounded square mask
            corner = size * 0.22
            dx = max(abs(x - cx) - (size / 2.0 - corner), 0.0)
            dy = max(abs(y - cy) - (size / 2.0 - corner), 0.0)
            dist_edge = math.hypot(dx, dy) - corner

            if dist_edge > 1.0:
                row.extend((0, 0, 0, 0))
                continue

            alpha = 255 if dist_edge < 0 else int(255 * (1.0 - dist_edge))
            r, g, b = bg_r, bg_g, bg_b

            # Subtle white outer ring
            d_center = math.hypot(x - cx, y - cy)
            ring_w = size * 0.028
            if abs(d_center - radius * 0.78) < ring_w:
                t = 1.0 - abs(d_center - radius * 0.78) / ring_w
                r = int(r * (1 - 0.35 * t) + 255 * 0.35 * t)
                g = int(g * (1 - 0.35 * t) + 255 * 0.35 * t)
                b = int(b * (1 - 0.35 * t) + 255 * 0.35 * t)

            # Left thermometer motif (coral-warm white)
            tx = cx - size * 0.11
            bulb_y = cy + size * 0.15
            bulb_r = size * 0.085
            stem_w = size * 0.038
            in_bulb = math.hypot(x - tx, y - bulb_y) <= bulb_r
            in_stem = abs(x - tx) <= stem_w and (cy - size * 0.20) <= y <= bulb_y
            in_cap = math.hypot(x - tx, y - (cy - size * 0.20)) <= stem_w
            if in_bulb or in_stem or in_cap:
                r, g, b = 255, 255, 255
                inner_bulb = math.hypot(x - tx, y - bulb_y) <= bulb_r * 0.58
                inner_stem = abs(x - tx) <= stem_w * 0.45 and (cy - size * 0.05) <= y <= bulb_y
                if inner_bulb or inner_stem:
                    r, g, b = 249, 115, 22  # Warm orange-red mercury

            # Right droplet motif (sky-cyan)
            wx = cx + size * 0.13
            wy_top = cy - size * 0.14
            wy_bot = cy + size * 0.13
            drop_r = size * 0.095
            in_drop_base = math.hypot(x - wx, y - wy_bot) <= drop_r
            in_drop_cone = False
            if wy_top <= y <= wy_bot:
                cone_half = drop_r * ((y - wy_top) / max(wy_bot - wy_top, 1))
                in_drop_cone = abs(x - wx) <= cone_half * 0.96
            if in_drop_base or in_drop_cone:
                r, g, b = 125, 211, 252

            row.extend((r, g, b, alpha))
        rows.append(bytes(row))

    raw_data = b"".join(rows)

    def chunk(tag: bytes, data: bytes) -> bytes:
        return (
            struct.pack("!I", len(data))
            + tag
            + data
            + struct.pack("!I", zlib.crc32(tag + data) & 0xFFFFFFFF)
        )

    ihdr = struct.pack("!IIBBBBB", size, size, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(raw_data, 9)) + chunk(b"IEND", b"")
    path.write_bytes(png)


def cmd_icons() -> int:
    ICONS_DIR.mkdir(parents=True, exist_ok=True)
    for filename, sz in [
        ("icon-192.png", 192),
        ("icon-512.png", 512),
        ("apple-touch-icon.png", 180),
    ]:
        target = ICONS_DIR / filename
        _write_png_icon(target, sz)
        print(f"[OK] 已生成 PWA 圖示: {target.relative_to(ROOT_DIR)} ({sz}x{sz})")
    return 0


def cmd_pack() -> int:
    """打包乾淨的作業繳交 ZIP（含完整原始碼 + 已編譯 dist/ + 點我本地開啟網頁.bat，排除 node_modules 與私人檔案）。"""
    dist_index = ROOT_DIR / "dist" / "index.html"
    if not dist_index.exists():
        print("[ERROR] 找不到 dist/index.html，請先執行 npm run build 後再打包。", file=sys.stderr)
        return 1

    # 確保 local_preview.ps1 具備 UTF-8 BOM，避免 Windows PowerShell 5.1 中文亂碼
    ps1_path = ROOT_DIR / "scripts" / "local_preview.ps1"
    if ps1_path.exists():
        raw_ps1 = ps1_path.read_bytes()
        if not raw_ps1.startswith(b"\xef\xbb\xbf"):
            ps1_path.write_bytes(b"\xef\xbb\xbf" + raw_ps1)

    out_zip = ROOT_DIR / "溫溼度資訊監測平台_作業繳交包.zip"
    excluded_dirs = {"node_modules", ".git", "rules", "exports", "android", "ios", "dist-ssr"}
    excluded_files = {"desktop.ini", "Thumbs.db", ".DS_Store"}

    added_count = 0
    with zipfile.ZipFile(out_zip, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for item in sorted(ROOT_DIR.rglob("*")):
            if item.is_dir():
                continue
            rel = item.relative_to(ROOT_DIR)
            parts = set(rel.parts)
            if parts & excluded_dirs:
                continue
            if item.name in excluded_files:
                continue
            if item.suffix.lower() == ".zip":
                continue
            if item.name.startswith("reference_") and item.suffix.lower() == ".png":
                continue

            arcname = f"thingspeak-monitor/{rel.as_posix()}"
            zf.write(item, arcname=arcname)
            added_count += 1

    size_kb = out_zip.stat().st_size / 1024.0
    print(f"[OK] 作業繳交包已產生: {out_zip.name} (共 {added_count} 個檔案, {size_kb:.1f} KB)")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="ThingSpeak 溫溼度監測輔助 CLI 工具")
    parser.add_argument(
        "action",
        choices=["check", "sync", "export", "icons", "pack"],
        help="執行動作: check(檢測), sync(同步離線快照), export(匯出CSV), icons(產生PWA圖示), pack(打包作業ZIP)",
    )
    parser.add_argument("--results", type=int, default=120, help="每個測站讀取筆數 (預設 120)")
    args = parser.parse_args()

    if args.action == "check":
        return cmd_check(args.results)
    if args.action == "sync":
        return cmd_sync(args.results)
    if args.action == "export":
        return cmd_export(args.results)
    if args.action == "icons":
        return cmd_icons()
    if args.action == "pack":
        return cmd_pack()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
