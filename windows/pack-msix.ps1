#Requires -Version 7.0
<#
.SYNOPSIS
    Builds, signs and packages the JACXI Shipping Windows Admin app as an MSIX
    together with a matching App Installer feed.

.DESCRIPTION
    Produces:
      JacxiShipping-Admin-<version>-x64.msix
      JacxiShipping-Admin-<version>-x64.msix.sha256
      JacxiShipping.appinstaller

    The .appinstaller file is what the in-app updater checks. Publish the three
    files to the feed base URL (default: the latest GitHub release assets).

.PARAMETER GenerateDevCertificate
    Creates (or reuses) a self-signed code-signing certificate for local testing.
    Use -TrustDevCertificate to also trust it for the current user, which is
    required before Windows will install the dev-signed MSIX.

.EXAMPLE
    ./pack-msix.ps1 -GenerateDevCertificate -TrustDevCertificate

.EXAMPLE
    ./pack-msix.ps1 -CertificatePath ./secrets/jacxi-codesign.pfx -CertificatePassword $env:JACXI_PFX_PASSWORD
#>
[CmdletBinding()]
param(
    [ValidateSet('Debug', 'Release')]
    [string]$Configuration = 'Release',

    [string]$FeedBaseUrl = 'https://github.com/jacxishipping/jacxishipping/releases/latest/download',

    [string]$CertificatePath,

    [string]$CertificatePassword,

    [string]$CertificateThumbprint,

    [switch]$GenerateDevCertificate,

    [switch]$TrustDevCertificate,

    [switch]$SkipSigning,

    [string]$TimestampUrl = 'http://timestamp.digicert.com',

    [string]$OutputDir
)

$ErrorActionPreference = 'Stop'
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$repoRoot = Split-Path -Parent $scriptDir
$projectPath = Join-Path $scriptDir 'JacxiShipping.WindowsApp\JacxiShipping.WindowsApp.csproj'
$manifestPath = Join-Path $scriptDir 'JacxiShipping.WindowsApp\Package.appxmanifest'
$packageDir = Join-Path $repoRoot 'dist\msix'

if ([string]::IsNullOrWhiteSpace($OutputDir)) {
    $OutputDir = Join-Path $repoRoot 'dist\release'
}

if (-not (Test-Path -LiteralPath $projectPath)) { throw "Project not found: $projectPath" }
if (-not (Test-Path -LiteralPath $manifestPath)) { throw "Package manifest not found: $manifestPath" }

New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
New-Item -ItemType Directory -Path $packageDir -Force | Out-Null

# The package manifest is the single source of truth for identity and version.
[xml]$manifest = Get-Content -LiteralPath $manifestPath -Raw
$identity = $manifest.Package.Identity
$packageName = [string]$identity.Name
$publisher = [string]$identity.Publisher
$packageVersion = [string]$identity.Version
$displayVersion = $packageVersion -replace '\.0$', ''
$msixName = "JacxiShipping-Admin-$displayVersion-x64.msix"

Write-Host '=========================================================='
Write-Host '  JACXI SHIPPING - MSIX / APP INSTALLER PACKAGER'
Write-Host "  Version: $packageVersion   Publisher: $publisher"
Write-Host '=========================================================='

Write-Host '>> Publishing MSIX package (Windows App SDK self-contained)...'
$packageDirArg = $packageDir.TrimEnd('\') + '\'
& dotnet publish $projectPath `
    -c $Configuration `
    -p:WindowsPackageType=MSIX `
    -p:GenerateAppxPackageOnBuild=true `
    -p:AppxPackageSigningEnabled=false `
    "-p:AppxPackageDir=$packageDirArg" `
    --nologo
if ($LASTEXITCODE -ne 0) { throw "dotnet publish failed with exit code $LASTEXITCODE." }

$builtMsix = Get-ChildItem -LiteralPath $packageDir -Recurse -Filter '*.msix' -File |
    Sort-Object LastWriteTimeUtc -Descending |
    Select-Object -First 1
if (-not $builtMsix) { throw "No .msix was produced under $packageDir." }

$finalMsix = Join-Path $OutputDir $msixName
Copy-Item -LiteralPath $builtMsix.FullName -Destination $finalMsix -Force
Write-Host ">> Packaged: $finalMsix"

function Resolve-SignTool {
    $command = Get-Command 'signtool.exe' -ErrorAction SilentlyContinue
    if ($command) { return $command.Source }

    $kitsBin = Join-Path ${env:ProgramFiles(x86)} 'Windows Kits\10\bin'
    if (Test-Path -LiteralPath $kitsBin) {
        $candidate = Get-ChildItem -LiteralPath $kitsBin -Directory |
            Where-Object { $_.Name -match '^\d+(\.\d+)+$' } |
            Sort-Object { [version]$_.Name } -Descending |
            ForEach-Object { Join-Path $_.FullName 'x64\signtool.exe' } |
            Where-Object { Test-Path -LiteralPath $_ } |
            Select-Object -First 1
        if ($candidate) { return $candidate }
    }
    return $null
}

if ($SkipSigning) {
    Write-Warning 'Skipping signing. Windows and App Installer will reject an unsigned MSIX.'
}
else {
    if ($GenerateDevCertificate) {
        $cert = Get-ChildItem Cert:\CurrentUser\My -CodeSigningCert |
            Where-Object { $_.Subject -eq 'CN=JACXI Shipping LLC' -and $_.NotAfter -gt (Get-Date).AddDays(30) } |
            Sort-Object NotAfter -Descending |
            Select-Object -First 1
        if (-not $cert) {
            Write-Host '>> Creating self-signed code-signing certificate...'
            $cert = New-SelfSignedCertificate `
                -Type CodeSigningCert `
                -Subject 'CN=JACXI Shipping LLC' `
                -KeyAlgorithm RSA `
                -KeyLength 3072 `
                -HashAlgorithm SHA256 `
                -CertStoreLocation 'Cert:\CurrentUser\My' `
                -NotAfter (Get-Date).AddYears(3)
        }
        $CertificateThumbprint = $cert.Thumbprint
        $cerPath = Join-Path $OutputDir 'JacxiShipping-Dev.cer'
        Export-Certificate -Cert $cert -FilePath $cerPath -Type CERT | Out-Null
        Write-Host ">> Dev certificate exported: $cerPath"

        if ($TrustDevCertificate) {
            # signtool chain verification uses the current-user root store.
            Import-Certificate -FilePath $cerPath -CertStoreLocation 'Cert:\CurrentUser\Root' | Out-Null
            # AppX deployment runs as a service and validates machine-level trust.
            try {
                Import-Certificate -FilePath $cerPath -CertStoreLocation 'Cert:\LocalMachine\TrustedPeople' | Out-Null
            }
            catch {
                throw "Could not trust the dev certificate machine-wide. Re-run from an elevated shell, or import '$cerPath' into LocalMachine\TrustedPeople manually. $($_.Exception.Message)"
            }
            Write-Host '>> Dev certificate trusted (CurrentUser Root + LocalMachine TrustedPeople).'
            Write-Warning 'Certificate trust is for development machines only. Remove it before shipping this machine.'
        }
        else {
            Write-Host '   Trust it before installing (elevated shell for the machine store):'
            Write-Host "   Import-Certificate -FilePath '$cerPath' -CertStoreLocation Cert:\LocalMachine\TrustedPeople"
            Write-Host "   Import-Certificate -FilePath '$cerPath' -CertStoreLocation Cert:\CurrentUser\Root   # signtool verification"
        }
    }

    if (-not $CertificatePath -and -not $CertificateThumbprint) {
        throw 'Provide -GenerateDevCertificate, -CertificateThumbprint or -CertificatePath (or use -SkipSigning).'
    }

    $signTool = Resolve-SignTool
    if (-not $signTool) { throw 'signtool.exe was not found. Install the Windows SDK or add it to PATH.' }

    $signArgs = @('sign', '/fd', 'SHA256')
    if (-not [string]::IsNullOrWhiteSpace($TimestampUrl)) {
        $signArgs += @('/td', 'SHA256', '/tr', $TimestampUrl)
    }
    if ($CertificatePath) {
        $resolvedPfx = (Resolve-Path -LiteralPath $CertificatePath).Path
        $signArgs += @('/f', $resolvedPfx)
        if ($CertificatePassword) { $signArgs += @('/p', $CertificatePassword) }
    }
    else {
        $signArgs += @('/sha1', $CertificateThumbprint)
    }
    $signArgs += $finalMsix

    Write-Host '>> Signing MSIX...'
    & $signTool @signArgs
    if ($LASTEXITCODE -ne 0) { throw "signtool sign failed with exit code $LASTEXITCODE." }

    Write-Host '>> Verifying signature...'
    & $signTool verify /pa $finalMsix
    if ($LASTEXITCODE -ne 0) {
        throw "signtool verify failed with exit code $LASTEXITCODE. If this is a dev certificate, trust it first (-TrustDevCertificate)."
    }
}

$hash = (Get-FileHash -LiteralPath $finalMsix -Algorithm SHA256).Hash.ToLowerInvariant()
$checksumPath = "$finalMsix.sha256"
[System.IO.File]::WriteAllText($checksumPath, "$hash  $msixName`n", [System.Text.UTF8Encoding]::new($false))
Write-Host ">> SHA-256: $hash"

$feedBase = $FeedBaseUrl.Trim().TrimEnd('/')
if ([string]::IsNullOrWhiteSpace($feedBase)) { throw 'FeedBaseUrl must not be empty.' }
$feedUrl = "$feedBase/JacxiShipping.appinstaller"
$packageUrl = "$feedBase/$msixName"
$appInstallerPath = Join-Path $OutputDir 'JacxiShipping.appinstaller'

$escapedFeedUrl = [System.Security.SecurityElement]::Escape($feedUrl)
$escapedPackageUrl = [System.Security.SecurityElement]::Escape($packageUrl)
$escapedPackageName = [System.Security.SecurityElement]::Escape($packageName)
$escapedPublisher = [System.Security.SecurityElement]::Escape($publisher)
$escapedVersion = [System.Security.SecurityElement]::Escape($packageVersion)

$appInstallerXml = @"
<?xml version="1.0" encoding="utf-8"?>
<AppInstaller xmlns="http://schemas.microsoft.com/appx/appinstaller/2018"
              Uri="$escapedFeedUrl"
              Version="$escapedVersion">
  <MainPackage Name="$escapedPackageName"
               Version="$escapedVersion"
               Publisher="$escapedPublisher"
               ProcessorArchitecture="x64"
               Uri="$escapedPackageUrl" />
  <UpdateSettings>
    <OnLaunch HoursBetweenUpdateChecks="8" ShowPrompt="true" UpdateBlocksActivation="false" />
    <AutomaticBackgroundTask />
  </UpdateSettings>
</AppInstaller>
"@
[System.IO.File]::WriteAllText($appInstallerPath, $appInstallerXml, [System.Text.UTF8Encoding]::new($false))
[void][xml](Get-Content -LiteralPath $appInstallerPath -Raw)
Write-Host ">> App Installer feed: $appInstallerPath"

Write-Host '=========================================================='
Write-Host '  RELEASE ARTIFACTS'
Write-Host "  MSIX:         $finalMsix"
Write-Host "  CHECKSUM:     $checksumPath"
Write-Host "  APPINSTALLER: $appInstallerPath"
Write-Host "  Feed URL:     $feedUrl"
Write-Host '=========================================================='