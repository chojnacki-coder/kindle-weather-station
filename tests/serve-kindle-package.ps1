param(
  [ValidateRange(1, 65535)]
  [int]$Port = 8767,
  [switch]$AllowPublicProfile
)

$ErrorActionPreference = "Stop"
$root = [System.IO.Path]::GetFullPath(
  (Join-Path $PSScriptRoot "..\kindle-paperwhite-test-package")
)

if (-not (Test-Path -LiteralPath $root -PathType Container)) {
  throw "Deployment package directory was not found: $root"
}

$wifiAdapters = @(
  Get-NetAdapter -Physical | Where-Object {
    $_.Status -eq "Up" -and
      ($_.Name -match "Wi-Fi|WiFi|WLAN" -or
       $_.InterfaceDescription -match "Wireless|Wi-Fi|802\.11")
  }
)
if ($wifiAdapters.Count -ne 1) {
  throw "Expected one active physical Wi-Fi adapter; found $($wifiAdapters.Count)."
}

$profiles = @(Get-NetConnectionProfile -InterfaceIndex $wifiAdapters[0].ifIndex)
if ($profiles.Count -ne 1) {
  throw "Could not identify one active network profile for the Wi-Fi adapter."
}
if ($profiles[0].NetworkCategory -ne "Private" -and -not $AllowPublicProfile) {
  throw "Refusing to start on the $($profiles[0].NetworkCategory) Wi-Fi profile without -AllowPublicProfile. No firewall or network settings were changed."
}
if ($profiles[0].NetworkCategory -eq "Public") {
  Write-Warning "Windows marks this Wi-Fi as Public. The listener binds only to $($wifiAdapters[0].Name)'s private IPv4 address; no firewall rule is added. Existing firewall rules still control remote access."
}

$addresses = @(
  Get-NetIPAddress -InterfaceIndex $wifiAdapters[0].ifIndex `
    -AddressFamily IPv4 -AddressState Preferred |
    Where-Object { $_.IPAddress -notmatch "^(127\.|169\.254\.)" }
)
if ($addresses.Count -ne 1) {
  throw "Expected one usable IPv4 address on the active Wi-Fi adapter; found $($addresses.Count)."
}

$ipAddress = $addresses[0].IPAddress
$addressBytes = [System.Net.IPAddress]::Parse($ipAddress).GetAddressBytes()
$isPrivateAddress = $addressBytes[0] -eq 10 -or
  ($addressBytes[0] -eq 192 -and $addressBytes[1] -eq 168) -or
  ($addressBytes[0] -eq 172 -and $addressBytes[1] -ge 16 -and $addressBytes[1] -le 31)
if (-not $isPrivateAddress) {
  throw "Refusing to bind to non-private Wi-Fi IPv4 address $ipAddress."
}

$listeners = @(Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)
if ($listeners.Count -gt 0) {
  throw "Port $Port is already listening on this computer."
}

$rootPrefix = $root.TrimEnd([System.IO.Path]::DirectorySeparatorChar) +
  [System.IO.Path]::DirectorySeparatorChar
$allowedFiles = @(
  "index.html",
  "config.json",
  "css/style.css",
  "js/config.js",
  "js/time.js",
  "js/location.js",
  "js/weather.js",
  "js/air-quality.js",
  "js/geocoding.js",
  "js/cache.js",
  "js/app.js"
)
$contentTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
}
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://${ipAddress}:$Port/")
$started = $false

try {
  try {
    $listener.Start()
  } catch {
    throw "HttpListener could not start on http://${ipAddress}:$Port/: $($_.Exception.Message) No URL ACL or firewall settings were changed."
  }
  $started = $true
  Write-Host "Serving only the Kindle package at http://${ipAddress}:$Port/"

  while ($listener.IsListening) {
    $context = $listener.GetContext()
    $response = $context.Response
    $relative = $null
    try {
      $relative = [Uri]::UnescapeDataString(
        $context.Request.Url.AbsolutePath.TrimStart("/")
      ).Replace("\", "/")
    } catch [System.UriFormatException] {
      $relative = $null
    }

    if ([string]::IsNullOrWhiteSpace($relative)) {
      $relative = "index.html"
    }

    if ($context.Request.HttpMethod -ne "GET" -and
        $context.Request.HttpMethod -ne "HEAD") {
      $response.StatusCode = 405
      $response.Headers["Allow"] = "GET, HEAD"
      $bytes = [System.Text.Encoding]::UTF8.GetBytes("Method not allowed")
    } elseif ($allowedFiles -notcontains $relative) {
      $response.StatusCode = 404
      $bytes = [System.Text.Encoding]::UTF8.GetBytes("Not found")
    } else {
      $file = [System.IO.Path]::GetFullPath(
        (Join-Path $root ($relative.Replace("/", [System.IO.Path]::DirectorySeparatorChar)))
      )
      if (-not $file.StartsWith(
          $rootPrefix, [System.StringComparison]::OrdinalIgnoreCase
        ) -or -not (Test-Path -LiteralPath $file -PathType Leaf)) {
        $response.StatusCode = 404
        $bytes = [System.Text.Encoding]::UTF8.GetBytes("Not found")
      } else {
        $response.ContentType = $contentTypes[[System.IO.Path]::GetExtension($file).ToLowerInvariant()]
        $bytes = [System.IO.File]::ReadAllBytes($file)
      }
    }

    $response.ContentLength64 = $bytes.Length
    if ($context.Request.HttpMethod -ne "HEAD") {
      $response.OutputStream.Write($bytes, 0, $bytes.Length)
    }
    $response.Close()
  }
} finally {
  if ($started) {
    $listener.Stop()
  }
  $listener.Close()
}
