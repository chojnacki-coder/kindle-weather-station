# Builds the KWebBrew package from the canonical sources in the repository root.
# -Check only verifies that the package folder and ZIP are up to date.
param(
  [switch]$Check,
  [string]$ZipPath
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$root = Split-Path -Parent $PSScriptRoot
$appEntry = 'apps/pl.kindle.weather'
$appDir = Join-Path $root 'kwebbrew-package\apps\pl.kindle.weather'
if (-not $ZipPath) { $ZipPath = Join-Path $root 'kwebbrew-package\kwebbrew-weather-app.zip' }
$ZipPath = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($ZipPath)

# Latin-1 maps every byte to one character, so UTF-8 content passes through unchanged.
$bytes = [Text.Encoding]::GetEncoding(28591)

function Read-Lf([string]$path) {
  return $bytes.GetString([IO.File]::ReadAllBytes($path)).Replace("`r`n", "`n")
}

function New-LocalConfig([string]$json) {
  $indented = $json.TrimEnd().Replace("`n", "`n  ")
  return "(function (root) {`n  `"use strict`";`n`n  root.KWS_LOCAL_CONFIG = " +
    $indented + ";`n}(this));`n"
}

# The order of this list is the order of the ZIP entries.
$config = Read-Lf (Join-Path $root 'config.json')
$package = [ordered]@{}
$package['config.json'] = $config
# Generated from config.json only: a developer's private config.local.js must never be packaged.
$package['config.local.js'] = New-LocalConfig $config
$package['icon.svg'] = Read-Lf (Join-Path $appDir 'icon.svg')
$package['index.html'] = Read-Lf (Join-Path $root 'index.html')
$package['manifest.json'] = Read-Lf (Join-Path $appDir 'manifest.json')
$package['css/style.css'] = Read-Lf (Join-Path $root 'css\style.kwebbrew.css')
$scripts = [string[]]@(Get-ChildItem (Join-Path $root 'js') -Filter *.js | ForEach-Object { $_.Name })
[Array]::Sort($scripts, [StringComparer]::Ordinal)
foreach ($name in $scripts) {
  $package["js/$name"] = Read-Lf (Join-Path $root "js\$name")
}

$errors = New-Object System.Collections.Generic.List[string]

foreach ($match in [regex]::Matches($package['index.html'], '(?:src|href)="([^"#:]+)"')) {
  $reference = $match.Groups[1].Value
  if (-not $package.Contains($reference)) {
    $errors.Add("index.html references a file missing from the package: $reference")
  }
}
if ($errors.Count) { throw ($errors -join "`n") }

function Test-Zip([string]$path) {
  if (-not (Test-Path -LiteralPath $path)) { $errors.Add("ZIP is missing: $path"); return }
  $zip = [IO.Compression.ZipFile]::OpenRead($path)
  try {
    $expected = @($package.Keys | ForEach-Object { "$appEntry/$_" })
    $actual = @($zip.Entries | ForEach-Object { $_.FullName })
    if (($expected -join "`n") -cne ($actual -join "`n")) {
      $errors.Add('ZIP entry list differs from the package')
      return
    }
    foreach ($entry in $zip.Entries) {
      $buffer = New-Object IO.MemoryStream
      $stream = $entry.Open()
      $stream.CopyTo($buffer)
      $stream.Dispose()
      $name = $entry.FullName.Substring($appEntry.Length + 1)
      if ($bytes.GetString($buffer.ToArray()) -cne $package[$name]) {
        $errors.Add("ZIP content differs: $name")
      }
    }
  } finally {
    $zip.Dispose()
  }
}

if (-not $Check) {
  foreach ($name in $package.Keys) {
    $target = Join-Path $appDir $name
    $null = New-Item -ItemType Directory -Force -Path (Split-Path -Parent $target)
    [IO.File]::WriteAllBytes($target, $bytes.GetBytes($package[$name]))
  }
}

foreach ($file in Get-ChildItem $appDir -Recurse -File) {
  $name = $file.FullName.Substring($appDir.Length + 1).Replace('\', '/')
  if (-not $package.Contains($name)) {
    $errors.Add("Unexpected file in the package folder: $name")
  }
}
foreach ($name in $package.Keys) {
  $target = Join-Path $appDir $name
  if (-not (Test-Path -LiteralPath $target)) {
    $errors.Add("Package file is missing: $name")
  } elseif ((Read-Lf $target) -cne $package[$name]) {
    $errors.Add("Package file differs from source: $name")
  }
}

if ($Check) {
  Test-Zip $ZipPath
} elseif (-not $errors.Count) {
  # The existing ZIP is replaced only after the new one has been verified.
  $temporary = Join-Path ([IO.Path]::GetTempPath()) ([Guid]::NewGuid().ToString() + '.zip')
  $timestamp = New-Object DateTimeOffset(2027, 1, 1, 0, 0, 0, [TimeSpan]::Zero)
  $zip = [IO.Compression.ZipFile]::Open($temporary, 'Create')
  try {
    foreach ($name in $package.Keys) {
      $entry = $zip.CreateEntry("$appEntry/$name")
      $entry.LastWriteTime = $timestamp
      $stream = $entry.Open()
      $content = $bytes.GetBytes($package[$name])
      $stream.Write($content, 0, $content.Length)
      $stream.Dispose()
    }
  } finally {
    $zip.Dispose()
  }
  Test-Zip $temporary
  if ($errors.Count) {
    Remove-Item -LiteralPath $temporary
  } else {
    Move-Item -LiteralPath $temporary -Destination $ZipPath -Force
  }
}

if ($errors.Count) {
  $errors | ForEach-Object { Write-Host "ERROR: $_" }
  exit 1
}
Write-Host "OK: $($package.Count) package files match the canonical sources."
