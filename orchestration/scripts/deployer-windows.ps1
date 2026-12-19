# Déploie le dépôt sur Railway depuis Windows (le réseau de WSL monte à ~100 Ko/s, Windows à ~3 Mo/s).
# Usage : powershell -File orchestration/scripts/deployer-windows.ps1 [message]
param([string]$Message = "deploiement")
$ErrorActionPreference = "Stop"
$depot = "\\wsl.localhost\Ubuntu\home\wass\Kaoly-hackahton-"
$exe = Get-ChildItem "$env:APPDATA\npm\node_modules\@railway\cli\bin" -Filter "railway*.exe" -Recurse | Select-Object -First 1
if (-not $exe) { throw "CLI railway absente : npm install -g --allow-scripts=@railway/cli @railway/cli" }
# Le jeton est lu dans ~/.radar.env (WSL), jamais affiché.
$ligne = wsl.exe -d Ubuntu -e bash -lc "grep '^RAILWAY_API_TOKEN=' ~/.radar.env"
$env:RAILWAY_API_TOKEN = ($ligne -replace '^RAILWAY_API_TOKEN=', '').Trim()
# Copie locale propre (sans .git, .venv, node_modules, var) : railway up lit mal les chemins UNC.
$tmp = Join-Path $env:TEMP "radar-deploi"
if (Test-Path $tmp) { Remove-Item -Recurse -Force $tmp }
New-Item -ItemType Directory $tmp | Out-Null
wsl.exe -d Ubuntu --cd /home/wass/Kaoly-hackahton- -e bash -lc "git ls-files -z --cached --others --exclude-standard | tar --null -T - -cf - | (cd /mnt/c/Users/wassi/AppData/Local/Temp/radar-deploi && tar xf -)"
Set-Location $tmp
$t0 = Get-Date
& $exe.FullName up --ci --project da9f7b21-d7ce-42fa-8f60-e2cc5a5d0e33 --environment 87ad78dd-3f59-4ad2-ac32-b22d534da05e --service radar --message $Message 2>&1 |
  Where-Object { $_ -notmatch "deprecat|config migrate" } | Select-Object -Last 25
Write-Output ("railway up : code {0} en {1:N0} s" -f $LASTEXITCODE, ((Get-Date) - $t0).TotalSeconds)
$url = "https://radar-production-6553515a.up.railway.app/api/sante"
try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 30 $url; Write-Output "sante : HTTP $($r.StatusCode)" } catch { Write-Output "sante : $($_.Exception.Message)" }
