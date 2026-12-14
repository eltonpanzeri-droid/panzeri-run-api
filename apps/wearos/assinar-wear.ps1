# Gera o .aab ASSINADO do relogio (Wear OS). As senhas sao digitadas por Elton, ficam so na memoria e sao apagadas no fim.
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
function Read-Secret($text) {
  $secure = Read-Host $text -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}
$key = "$env:USERPROFILE\chaves\@eltonpanzeri__panzeri-run.jks"
if (-not (Test-Path -LiteralPath $key)) { Write-Host "Chave nao encontrada em $key"; exit 1 }
$env:JAVA_HOME = 'C:\Users\elton\AppData\Local\Programs\Microsoft\jdk-17.0.10.7-hotspot'
try {
  $env:WEAR_KEYSTORE = $key
  $env:WEAR_KEYSTORE_PASSWORD = Read-Secret 'Senha do arquivo da chave (Keystore password)'
  $env:WEAR_KEY_ALIAS = Read-Host 'Nome da chave (Key alias)'
  $env:WEAR_KEY_PASSWORD = Read-Secret 'Senha da chave (Key password)'
  & .\gradlew.bat bundleRelease --no-daemon --console=plain -q
  if ($LASTEXITCODE -ne 0) { Write-Host 'A compilacao falhou. Confira as senhas e rode de novo.'; exit 1 }
  $line = Select-String -Path 'app\build.gradle.kts' -Pattern 'versionCode = (\d+)'
  $code = $line.Matches[0].Groups[1].Value
  $name = (Select-String -Path 'app\build.gradle.kts' -Pattern 'versionName = "([^"]+)"').Matches[0].Groups[1].Value
  $dest = Join-Path $PSScriptRoot "..\..\..\arquivos .aab\PanzeriRun_WearOS_${name}_versionCode-${code}_Google-Play.aab"
  Copy-Item 'app\build\outputs\bundle\release\app-release.aab' $dest -Force
  Write-Host "Pronto: $((Resolve-Path -LiteralPath $dest).Path)"
}
finally {
  Remove-Item Env:WEAR_KEYSTORE, Env:WEAR_KEYSTORE_PASSWORD, Env:WEAR_KEY_ALIAS, Env:WEAR_KEY_PASSWORD -ErrorAction SilentlyContinue
}
