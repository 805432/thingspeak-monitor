#Requires -Version 5.1
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$RootDir = Split-Path -Parent $PSScriptRoot
$DistDir = Join-Path $RootDir 'dist'
$IndexFile = Join-Path $DistDir 'index.html'

if (-not (Test-Path $IndexFile)) {
    Write-Host '[錯誤] 找不到 dist\index.html，請先執行 npm run build。' -ForegroundColor Red
    exit 1
}

# 自動尋找可用 Port (從 4180 開始測試，避免重複點擊衝突)
$Port = 4180
for ($p = 4180; $p -le 4195; $p++) {
    try {
        $probe = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $p)
        $probe.Start()
        $probe.Stop()
        $Port = $p
        break
    } catch {
        continue
    }
}

$Url = "http://localhost:$Port/"
Write-Host '========================================================' -ForegroundColor Cyan
Write-Host '  溫溼度資訊監測平台 — 本地免安裝快速預覽伺服器' -ForegroundColor White
Write-Host "  預覽網址 : $Url" -ForegroundColor Green
Write-Host '  關閉方式 : 直接關閉此視窗，或按 Ctrl + C 即可停止' -ForegroundColor Yellow
Write-Host '========================================================' -ForegroundColor Cyan

# 偵測真實安裝的 Python（排除 WindowsApps 商店捷徑假執行檔）
$RealPython = Get-Command python -ErrorAction SilentlyContinue |
    Where-Object { $_.Source -and ($_.Source -notlike '*WindowsApps*') -and (Test-Path $_.Source) } |
    Select-Object -First 1

Start-Process $Url | Out-Null

if ($RealPython) {
    Write-Host "[啟動引擎] 使用 Python 內建 HTTP Server ($($RealPython.Source))" -ForegroundColor Gray
    & $RealPython.Source -m http.server $Port --bind 127.0.0.1 --directory $DistDir
    exit 0
}

# 備援引擎：若電腦連 Python 與 Node.js 都沒安裝，使用 Windows 內建 .NET HttpListener
Write-Host '[啟動引擎] 使用 Windows 內建 .NET 靜態網頁伺服器（免安裝 Python / Node.js）' -ForegroundColor Gray

$MimeMap = @{
    '.html'        = 'text/html; charset=utf-8'
    '.js'          = 'text/javascript; charset=utf-8'
    '.mjs'         = 'text/javascript; charset=utf-8'
    '.css'         = 'text/css; charset=utf-8'
    '.json'        = 'application/json; charset=utf-8'
    '.webmanifest' = 'application/manifest+json; charset=utf-8'
    '.svg'         = 'image/svg+xml'
    '.png'         = 'image/png'
    '.jpg'         = 'image/jpeg'
    '.ico'         = 'image/x-icon'
}

$Listener = New-Object System.Net.HttpListener
$Listener.Prefixes.Add($Url)
$Listener.Start()

try {
    while ($Listener.IsListening) {
        $Ctx = $Listener.GetContext()
        $ReqPath = [System.Uri]::UnescapeDataString($Ctx.Request.Url.AbsolutePath.TrimStart('/'))
        if ([string]::IsNullOrWhiteSpace($ReqPath)) {
            $ReqPath = 'index.html'
        }

        $Candidate = [System.IO.Path]::GetFullPath((Join-Path $DistDir $ReqPath))
        $DistFull = [System.IO.Path]::GetFullPath($DistDir)

        if (-not $Candidate.StartsWith($DistFull, [System.StringComparison]::OrdinalIgnoreCase) -or
            -not (Test-Path $Candidate -PathType Leaf)) {
            # SPA Fallback
            $Candidate = $IndexFile
        }

        $Ext = [System.IO.Path]::GetExtension($Candidate).ToLowerInvariant()
        $Ctx.Response.ContentType = if ($MimeMap.ContainsKey($Ext)) { $MimeMap[$Ext] } else { 'application/octet-stream' }
        $Bytes = [System.IO.File]::ReadAllBytes($Candidate)
        $Ctx.Response.ContentLength64 = $Bytes.Length
        $Ctx.Response.StatusCode = 200
        $Ctx.Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
        $Ctx.Response.OutputStream.Close()
    }
} finally {
    $Listener.Stop()
}
