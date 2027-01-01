param(
  [Parameter(Mandatory = $true)]
  [string]$BackendUrl,
  [Parameter(Mandatory = $true)]
  [string]$KeystorePath,
  [Parameter(Mandatory = $true)]
  [string]$KeyAlias
)

$ErrorActionPreference = 'Stop'

if ($BackendUrl -notmatch '^https://') {
  throw 'BackendUrl must be the public HTTPS URL of your deployed Render service.'
}

$healthUrl = $BackendUrl.TrimEnd('/') + '/api/health'
Write-Host "Checking backend health at $healthUrl"
try {
  $health = Invoke-RestMethod -Uri $healthUrl -Method Get -TimeoutSec 20 -ErrorAction Stop
} catch {
  throw "Backend health check failed at ${healthUrl}: $($_.Exception.Message). Use the real public URL of your deployed service, not a placeholder."
}
if ($null -eq $health -or $health.status -ne 'ok') {
  throw "Backend health check failed at ${healthUrl}: expected status 'ok'. Use the real public URL of your deployed service, not a placeholder."
}
Write-Host 'Backend health check passed.'

if (-not (Test-Path $KeystorePath)) {
  throw "Keystore not found: $KeystorePath. Create one first using keytool; see README.md."
}
foreach ($name in @('ROSHNI_KEYSTORE_PASSWORD', 'ROSHNI_KEY_PASSWORD')) {
  if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable($name))) {
    throw "Set $name in this PowerShell session before building. Do not put passwords in this script or commit them."
  }
}

Write-Host 'Installing project dependencies...'
npm install
if ($LASTEXITCODE -ne 0) { throw 'npm install failed.' }

$env:VITE_API_BASE_URL = $BackendUrl.TrimEnd('/')
Write-Host "Building frontend for $env:VITE_API_BASE_URL"
npm run build
if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed.' }

if (-not (Test-Path '.\android')) {
  npx cap add android
  if ($LASTEXITCODE -ne 0) { throw 'Capacitor Android platform creation failed.' }
}
npx cap sync android
if ($LASTEXITCODE -ne 0) { throw 'Capacitor Android sync failed.' }

$gradleFile = '.\android\app\build.gradle'
if (-not (Test-Path $gradleFile)) {
  throw 'Expected android/app/build.gradle was not found. Open the Android project in Android Studio and let Gradle sync finish.'
}
$gradleText = Get-Content $gradleFile -Raw
if ($gradleText -notmatch 'signingConfigs\s*\{') {
  $signingBlock = @'

    signingConfigs {
        release {
            storeFile file(System.getenv("ROSHNI_KEYSTORE_PATH"))
            storePassword System.getenv("ROSHNI_KEYSTORE_PASSWORD")
            keyAlias System.getenv("ROSHNI_KEY_ALIAS")
            keyPassword System.getenv("ROSHNI_KEY_PASSWORD")
        }
    }
'@
  $gradleText = [regex]::Replace($gradleText, '(android\s*\{)', ('$1' + $signingBlock), 1)
}
if ($gradleText -notmatch 'signingConfig\s+signingConfigs\.release') {
  $gradleText = [regex]::Replace(
    $gradleText,
    '(buildTypes\s*\{\s*release\s*\{)',
    ('$1' + "`r`n            signingConfig signingConfigs.release"),
    1
  )
}
if ($gradleText -notmatch 'signingConfig\s+signingConfigs\.release') {
  throw 'Could not configure release signing in android/app/build.gradle. Open the Android project in Android Studio, sync Gradle, and inspect the buildTypes.release block.'
}
[System.IO.File]::WriteAllText($gradleFile, $gradleText, (New-Object System.Text.UTF8Encoding($false)))

$env:ROSHNI_KEYSTORE_PATH = (Resolve-Path $KeystorePath).Path
$env:ROSHNI_KEY_ALIAS = $KeyAlias

Push-Location '.\android'
try {
  .\gradlew.bat assembleRelease
  if ($LASTEXITCODE -ne 0) { throw 'Signed release APK build failed. Check Android Studio SDK, Gradle sync, and signing environment variables.' }
  .\gradlew.bat bundleRelease
  if ($LASTEXITCODE -ne 0) { throw 'Signed release AAB build failed. Check Android Studio SDK, Gradle sync, and signing environment variables.' }
} finally {
  Pop-Location
}

$apk = Join-Path (Get-Location) 'android\app\build\outputs\apk\release\app-release.apk'
if (Test-Path $apk) {
  Write-Host "Signed release APK created: $apk" -ForegroundColor Green
} else {
  throw 'Gradle completed but the expected release APK was not found.'
}

$aab = Join-Path (Get-Location) 'android\app\build\outputs\bundle\release\app-release.aab'
if (Test-Path $aab) {
  Write-Host "Signed release AAB created: $aab" -ForegroundColor Green
} else {
  throw 'Gradle completed but the expected release AAB was not found.'
}
