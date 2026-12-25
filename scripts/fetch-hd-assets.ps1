# Windows: download, optimise and import the HD assets (PowerShell 5+ or 7).
#   powershell -ExecutionPolicy Bypass -File scripts\fetch-hd-assets.ps1            # dry run: list sources and licences
#   powershell -ExecutionPolicy Bypass -File scripts\fetch-hd-assets.ps1 -Go        # download and import
#   powershell -ExecutionPolicy Bypass -File scripts\fetch-hd-assets.ps1 -Go -Only galerie-parquet
param([switch]$Go, [string]$Only = '')
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')

if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Write-Error 'Node.js 20 or newer is needed: https://nodejs.org (LTS installer).' }
if (-not (Test-Path node_modules)) { npm ci }
# sharp converts images to WebP; installed without changing package.json.
node -e "import('sharp').then(()=>process.exit(0),()=>process.exit(1))" 2>$null
if ($LASTEXITCODE -ne 0) { npm install --no-save sharp }
if (-not (Get-Command toktx -ErrorAction SilentlyContinue)) { Write-Host 'toktx not found: KTX2 copies are skipped, WebP is used (fine). Free download: https://github.com/KhronosGroup/KTX-Software/releases' }

$nodeArgs = @('scripts/fetch-hd-assets.mjs')
if ($Go) { $nodeArgs += '--go' }
if ($Only) { $nodeArgs += @('--only', $Only) }
node @nodeArgs
if ($LASTEXITCODE -ne 0) { Write-Host 'Some items need attention (see above).' -ForegroundColor Yellow }
Write-Host "`nNext: npm run build; npx playwright test tests/e2e/grande-galerie.spec.ts tests/e2e/restore.spec.ts --workers=1"
