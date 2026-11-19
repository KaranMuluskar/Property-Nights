$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$output = Join-Path $root 'Property Nights.exe'
$compiler = Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
if (!(Test-Path -LiteralPath $compiler)) {
    throw 'The Windows .NET Framework compiler is required.'
}
$bin = Join-Path $PSScriptRoot 'bin'
New-Item -Path $bin -ItemType Directory -Force | Out-Null
$runtime = (Get-Command node.exe -ErrorAction Stop).Source
$bundled = Join-Path $bin 'node.exe'
$alreadyBundled = (Test-Path -LiteralPath $bundled) -and
    (Get-FileHash -LiteralPath $runtime).Hash -eq (Get-FileHash -LiteralPath $bundled).Hash
if (!$alreadyBundled) {
    Copy-Item -LiteralPath $runtime -Destination $bundled -Force
}
& $compiler /nologo /target:winexe /codepage:65001 "/out:$output" /reference:System.Windows.Forms.dll /reference:System.Drawing.dll /reference:System.Web.Extensions.dll (Join-Path $PSScriptRoot 'Launcher.cs')
if ($LASTEXITCODE -ne 0) { throw 'The Property Nights launcher did not compile.' }
$desktop = [Environment]::GetFolderPath('DesktopDirectory')
if ($desktop) {
    $shell = New-Object -ComObject WScript.Shell
    $shortcut = $shell.CreateShortcut((Join-Path $desktop 'Property Nights.lnk'))
    $shortcut.TargetPath = $output
    $shortcut.WorkingDirectory = $root
    $shortcut.Description = 'Host Property Nights from this computer'
    $shortcut.Save()
}
Write-Output $output
