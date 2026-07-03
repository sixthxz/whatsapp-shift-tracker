param(
  [string]$TokenFile = "",
  [string]$ApiUrl = "",
  [switch]$NonInteractive
)

$ErrorActionPreference = "Stop"

function Read-Default {
  param(
    [string]$Prompt,
    [string]$Default = ""
  )

  if ($Default) {
    $value = Read-Host "$Prompt [$Default]"
    if ([string]::IsNullOrWhiteSpace($value)) { return $Default }
    return $value.Trim()
  }

  return (Read-Host $Prompt).Trim()
}

function Normalize-Token {
  param([string]$Value)

  if ([string]::IsNullOrWhiteSpace($Value)) { return "" }

  $text = $Value.Replace([string][char]0xFEFF, "").Trim()
  $token = ""

  foreach ($line in ($text -split "`r?`n")) {
    if ($line -match '^\s*BOT_INSTANCE_TOKEN\s*[:=]\s*(.+?)\s*$') {
      $token = $matches[1]
      break
    }
  }

  if ([string]::IsNullOrWhiteSpace($token)) {
    $token = $text
  }

  $token = $token.Trim()

  if ($token.Length -ge 2) {
    $first = $token.Substring(0, 1)
    $last = $token.Substring($token.Length - 1, 1)
    if (($first -eq '"' -and $last -eq '"') -or ($first -eq "'" -and $last -eq "'")) {
      $token = $token.Substring(1, $token.Length - 2).Trim()
    }
  }

  return ($token -replace '\s+', '')
}

function Read-ClipboardToken {
  try {
    $clipboard = Get-Clipboard -Raw -ErrorAction Stop
    return Normalize-Token $clipboard
  } catch {
    return ""
  }
}

function Read-TokenFile {
  param([string]$Path)

  if ([string]::IsNullOrWhiteSpace($Path) -or !(Test-Path $Path)) {
    return ""
  }

  try {
    return Normalize-Token (Get-Content -Raw -Path $Path)
  } finally {
    Remove-Item -LiteralPath $Path -Force -ErrorAction SilentlyContinue
  }
}

function Read-HiddenToken {
  $secure = Read-Host "Key" -AsSecureString
  $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try {
    return Normalize-Token ([Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr))
  } finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  }
}

function Read-SecretToken {
  param(
    [string]$ExistingToken = ""
  )

  if ($ExistingToken) {
    Write-Host "Key [Ready]"
    $keep = Read-Host "Press Enter to keep existing token, or type N to replace"
    if ([string]::IsNullOrWhiteSpace($keep)) { return $ExistingToken }
    if ($keep -notin @('n', 'N')) { return $ExistingToken }
  }

  Write-Host "Copy the key to clipboard. The key will not be printed."
  $choice = Read-Host "Press Enter to read clipboard, or type M for hidden manual input"

  if ([string]::IsNullOrWhiteSpace($choice)) {
    $clipboardToken = Read-ClipboardToken
    if ($clipboardToken) {
      Write-Host "Key [Ready]"
      return $clipboardToken
    }

    Write-Host "Clipboard did not contain a key." -ForegroundColor Yellow
  }

  $manualToken = Read-HiddenToken
  if ($manualToken) {
    Write-Host "Key [Ready]"
  }
  return $manualToken
}

function Get-EnvFileValues {
  param([string]$Path)

  $values = @{}
  if (!(Test-Path $Path)) { return $values }

  Get-Content $Path | ForEach-Object {
    if ($_ -match '^\s*([^#][^=]+)=(.*)$') {
      $values[$matches[1].Trim()] = $matches[2].Trim()
    }
  }

  return $values
}

function Get-Value {
  param(
    [hashtable]$Primary,
    [hashtable]$Fallback,
    [string]$Key,
    [string]$Default = ""
  )

  if ($Primary.ContainsKey($Key) -and -not [string]::IsNullOrWhiteSpace($Primary[$Key])) { return $Primary[$Key] }
  if ($Fallback.ContainsKey($Key) -and -not [string]::IsNullOrWhiteSpace($Fallback[$Key])) { return $Fallback[$Key] }
  return $Default
}

function Resolve-ApiUrl {
  param(
    [string]$Override,
    [hashtable]$Existing,
    [hashtable]$Defaults
  )

  $value = $Override
  if ([string]::IsNullOrWhiteSpace($value)) {
    $value = Get-Value $Existing $Defaults "API_URL" "https://wsp-dashboard-five.vercel.app"
  }

  $value = $value.Trim()

  if ([string]::IsNullOrWhiteSpace($value) -or $value -eq "NEXT_BACKEND_URL") {
    $value = "https://wsp-dashboard-five.vercel.app"
  }

  return $value.TrimEnd('/')
}

function New-RandomKey {
  $bytes = New-Object byte[] 24
  $rng = [Security.Cryptography.RNGCryptoServiceProvider]::Create()
  try {
    $rng.GetBytes($bytes)
  } finally {
    $rng.Dispose()
  }
  return [Convert]::ToBase64String($bytes).Replace('+', '-').Replace('/', '_').TrimEnd('=')
}

function Get-OrCreateDeviceId {
  param([string]$Path)

  if (Test-Path $Path) {
    $existing = (Get-Content -Raw -Path $Path).Trim()
    if ($existing) { return $existing }
  }

  $deviceId = "device_$(New-RandomKey)"
  Set-Content -Path $Path -Value $deviceId -Encoding ASCII
  return $deviceId
}

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

Write-Host ""
Write-Host "lurnelly setup"
Write-Host "============="
Write-Host ""

$envPath = Join-Path $root ".env"
$examplePath = Join-Path $root ".env.example"
$existing = Get-EnvFileValues $envPath
$defaults = Get-EnvFileValues $examplePath

$apiUrl = Resolve-ApiUrl $ApiUrl $existing $defaults
# BOT_VERSION prefiere el .env.example que trae el build nuevo, no el .env
# existente, para que un upgrade reporte la version real del codigo instalado.
$botVersion = Get-Value $defaults $existing "BOT_VERSION" "1.1.0"
$clientId = Get-Value $existing $defaults "BOT_CLIENT_ID" "lurnelly"
$botPort = Get-Value $existing $defaults "BOT_PORT" "3001"
$botHost = Get-Value $existing $defaults "BOT_HOST" "127.0.0.1"
$versionPoll = Get-Value $existing $defaults "VERSION_POLL_MS" "1800000"
$adminKey = Get-Value $existing $defaults "BOT_ADMIN_KEY" ""

$existingToken = Normalize-Token (Get-Value $existing $defaults "BOT_INSTANCE_TOKEN" "")

$token = ""
$tokenFromFile = Read-TokenFile $TokenFile

if ($tokenFromFile) {
  $token = $tokenFromFile
  Write-Host "Key [Ready]"
} elseif ($NonInteractive) {
  $token = $existingToken
  if ($token) {
    Write-Host "Key [Ready]"
  } else {
    Write-Host "Key is required." -ForegroundColor Red
    exit 1
  }
} else {
  $token = Read-SecretToken $existingToken
  while ([string]::IsNullOrWhiteSpace($token)) {
    Write-Host "Key is required." -ForegroundColor Yellow
    $token = Read-SecretToken ""
  }
}

$deviceFile = Join-Path $root ".bot_device_id"
$deviceId = Get-OrCreateDeviceId $deviceFile
$deviceLabel = "$env:COMPUTERNAME-installer"

Write-Host ""
Write-Host "Validating key..."

$headers = @{
  "x-bot-token" = $token
  "x-bot-version" = $botVersion
  "x-bot-device-id" = $deviceId
  "x-bot-device-label" = $deviceLabel
}

try {
  $response = Invoke-RestMethod -Uri "$apiUrl/api/bot/version" -Headers $headers -Method Get -TimeoutSec 20
  Write-Host "Key valid. Version status: $($response.status)" -ForegroundColor Green
} catch {
  Write-Host "Key validation failed." -ForegroundColor Red
  if ($_.Exception.Response) {
    Write-Host "HTTP status: $([int]$_.Exception.Response.StatusCode)"
  }
  Write-Host $_.Exception.Message
  Write-Host ""
  if ($NonInteractive) {
    exit 1
  }

  $continue = Read-Default "Continue anyway? y/N" "N"
  if ($continue -notin @('y', 'Y', 'yes', 'YES')) {
    exit 1
  }
}

@"
API_URL=$apiUrl
BOT_INSTANCE_TOKEN=$token

BOT_VERSION=$botVersion
BOT_CLIENT_ID=$clientId
BOT_PORT=$botPort
BOT_HOST=$botHost

VERSION_POLL_MS=$versionPoll

BOT_ADMIN_KEY=$adminKey
"@ | Set-Content -Path $envPath -Encoding ASCII

Write-Host ""
Write-Host ".env written."
Write-Host "Local control panel will be: http://localhost:$botPort"




