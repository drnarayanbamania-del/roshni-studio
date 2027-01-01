param(
  [Parameter(Mandatory = $true)]
  [string]$BackendUrl
)

$ErrorActionPreference = 'Stop'

if ($BackendUrl -notmatch '^https://') {
  throw 'BackendUrl must be the public HTTPS URL assigned by Render (for example: https://your-service.onrender.com).'
}

Write-Host 'Installing project dependencies...'
npm install
if ($LASTEXITCODE -ne 0) { throw 'npm install failed.' }

$env:VITE_API_BASE_URL = $BackendUrl.TrimEnd('/')
Write-Host "Building Roshni Studio frontend for backend: $env:VITE_API_BASE_URL"
npm run build
if ($LASTEXITCODE -ne 0) { throw 'Vite production build failed.' }

if (-not (Test-Path '.\android')) {
  npx cap add android
  if ($LASTEXITCODE -ne 0) { throw 'Capacitor Android platform creation failed.' }
}

npx cap sync android
if ($LASTEXITCODE -ne 0) { throw 'Capacitor Android sync failed.' }

if (-not (Test-Path '.\android\gradlew.bat')) {
  throw 'Gradle wrapper is missing. Open the android folder in Android Studio and let it complete initial project setup.'
}

Push-Location '.\android'
try {
  .\gradlew.bat assembleDebug
  if ($LASTEXITCODE -ne 0) { throw 'Android debug APK build failed. Check Android Studio SDK/Gradle setup.' }
} finally {
  Pop-Location
}

$apk = Join-Path (Get-Location) 'android\app\build\outputs\apk\debug\app-debug.apk'
if (Test-Path $apk) {
  Write-Host "APK created: $apk" -ForegroundColor Green
} else {
  throw 'Gradle reported success, but the expected APK file was not found.'
}
