param(
  [int]$Port = 8765
)

$ErrorActionPreference = 'Stop'
$Root = Join-Path $PSScriptRoot 'app'
if (-not (Test-Path $Root)) {
  $Root = $PSScriptRoot
}

$Prefix = "http://localhost:$Port/"
$Listener = New-Object System.Net.HttpListener
$Listener.Prefixes.Add($Prefix)

try {
  $Listener.Start()
} catch {
  Write-Host "Port $Port is busy. Trying port 8766..." -ForegroundColor Yellow
  $Port = 8766
  $Prefix = "http://localhost:$Port/"
  $Listener = New-Object System.Net.HttpListener
  $Listener.Prefixes.Add($Prefix)
  $Listener.Start()
}

$MimeTypes = @{
  '.html'        = 'text/html; charset=utf-8'
  '.css'         = 'text/css; charset=utf-8'
  '.js'          = 'application/javascript; charset=utf-8'
  '.json'        = 'application/json; charset=utf-8'
  '.webmanifest' = 'application/manifest+json; charset=utf-8'
  '.png'         = 'image/png'
  '.jpg'         = 'image/jpeg'
  '.svg'         = 'image/svg+xml'
  '.ico'         = 'image/x-icon'
}

Write-Host ""
Write-Host "  SubRadar is running at $Prefix" -ForegroundColor Cyan
Write-Host "  Keep this window open while using SubRadar. Press Ctrl+C to stop." -ForegroundColor Gray
Write-Host ""

Start-Process $Prefix

try {
  while ($Listener.IsListening) {
    $Context = $Listener.GetContext()
    $Request = $Context.Request
    $Response = $Context.Response

    $RelPath = [System.Uri]::UnescapeDataString($Request.Url.AbsolutePath.TrimStart('/'))
    if ([string]::IsNullOrWhiteSpace($RelPath)) {
      $RelPath = 'index.html'
    }
    $RelPath = $RelPath.Replace('/', '\')
    $FullPath = [System.IO.Path]::GetFullPath((Join-Path $Root $RelPath))

    if (-not $FullPath.StartsWith([System.IO.Path]::GetFullPath($Root), [System.StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path $FullPath -PathType Leaf)) {
      $Response.StatusCode = 404
      $NotFound = [System.Text.Encoding]::UTF8.GetBytes('Not Found')
      $Response.OutputStream.Write($NotFound, 0, $NotFound.Length)
      $Response.Close()
      continue
    }

    $Ext = [System.IO.Path]::GetExtension($FullPath).ToLowerInvariant()
    $Response.ContentType = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { 'application/octet-stream' }
    $Bytes = [System.IO.File]::ReadAllBytes($FullPath)
    $Response.ContentLength64 = $Bytes.Length
    $Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
    $Response.Close()
  }
} finally {
  $Listener.Stop()
  $Listener.Close()
}
