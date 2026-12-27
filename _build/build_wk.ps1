$ErrorActionPreference = "Stop"
# Wortkarten 词卡 · Android 打包脚本（aapt2 → javac → d8 → zipalign → apksigner）
# 用法: powershell -ExecutionPolicy Bypass -File build_wk.ps1

$root = "C:\Users\Administrator\Documents\deepseek-harness\default-workspace"
$proj = Join-Path $root "_build\wk"
$out  = Join-Path $root "_build\out_wk"
$bt   = Join-Path $root "_build\sdk\build-tools\34.0.0"
$jar  = Join-Path $root "_build\sdk\platforms\android-34\android.jar"
$py   = "C:\Users\Administrator\.dsh\dsh-runtimes\dsh-next-primary-runtime\dependencies\python\python.exe"
$ks   = Join-Path $root "_build\release.keystore"
$env:JAVA_HOME = "C:\Program Files\Java\jdk-21.0.10"
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"

if (-not (Test-Path $bt))      { throw "缺少 build-tools: $bt" }
if (-not (Test-Path $jar))     { throw "缺少 android.jar: $jar" }
if (-not (Test-Path $ks))      { throw "缺少签名文件: $ks" }

Remove-Item $out -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force -Path $out, "$out\gen", "$out\classes", "$out\dex" | Out-Null

$srcHtml = Join-Path $root "deutsch-wortkarten.html"
if (-not (Test-Path $srcHtml)) { throw "缺少页面: $srcHtml" }
$dstHtml = Join-Path $proj "assets\index.html"
Copy-Item $srcHtml $dstHtml -Force
# 内置离线语音：把生成好的 opus 放进 assets/audio，并在页面里注入资源前缀
$audioSrc = Join-Path $root "_build\tts\audio"
$audioDst = Join-Path $proj "assets\audio"
Remove-Item $audioDst -Recurse -Force -ErrorAction SilentlyContinue
$audioCount = 0
if (Test-Path $audioSrc) {
  Copy-Item $audioSrc $audioDst -Recurse -Force
  $audioCount = @(Get-ChildItem $audioDst -Recurse -Filter *.opus).Count
  $html = [IO.File]::ReadAllText($dstHtml)
  $tag = '<script>window.__WK_AUDIO_BASE__="audio/";</script>'
  if ($html.IndexOf($tag) -lt 0) {
    if ($html.IndexOf('</head>') -lt 0) { throw "index.html 里没有 </head>，无法注入音频前缀" }
    $html = $html.Replace('</head>', $tag + '</head>')
    [IO.File]::WriteAllText($dstHtml, $html, [Text.UTF8Encoding]::new($false))
  }
  if ([IO.File]::ReadAllText($dstHtml).IndexOf($tag) -lt 0) { throw "注入 __WK_AUDIO_BASE__ 失败" }
} else {
  Write-Host "  (no _build\tts\audio — APK will use system TTS only)"
}
Write-Host ("[1/7] assets  {0:N0} KB, audio {1} clips" -f ((Get-Item $dstHtml).Length / 1KB), $audioCount)

& "$bt\aapt2.exe" compile --dir "$proj\res" -o "$out\res.zip"
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed" }
Write-Host "[2/7] resources compiled"

& "$bt\aapt2.exe" link -o "$out\base.apk" --manifest "$proj\AndroidManifest.xml" -I $jar -R "$out\res.zip" -A "$proj\assets" --java "$out\gen" --min-sdk-version 23 --target-sdk-version 34 --version-code 2 --version-name 5.0 --auto-add-overlay
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }
Write-Host "[3/7] resources linked"

$javaFiles = @(Get-ChildItem "$out\gen" -Recurse -Filter *.java | ForEach-Object { $_.FullName })
$javaFiles += (Join-Path $proj "java\com\dsh\wortkarten\MainActivity.java")
& javac -encoding UTF-8 --release 8 -nowarn -classpath $jar -d "$out\classes" $javaFiles
if ($LASTEXITCODE -ne 0) { throw "javac failed" }
Write-Host "[4/7] java compiled"

$classes = @(Get-ChildItem "$out\classes" -Recurse -Filter *.class | ForEach-Object { $_.FullName })
& "$bt\d8.bat" --release --min-api 23 --lib $jar --output "$out\dex" $classes
if ($LASTEXITCODE -ne 0) { throw "d8 failed" }
Write-Host "[5/7] dex generated"

& $py (Join-Path $root "_build\add_dex.py") "$out\base.apk" "$out\dex\classes.dex" "$out\unsigned.apk"
if ($LASTEXITCODE -ne 0) { throw "dex packaging failed" }

& "$bt\zipalign.exe" -f -p 4 "$out\unsigned.apk" "$out\aligned.apk"
if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }
Write-Host "[6/7] aligned"

$apk = Join-Path $root "Wortkarten-5.0.apk"
& "$bt\apksigner.bat" sign --ks $ks --ks-pass pass:deutsch2026 --key-pass pass:deutsch2026 `
    --ks-key-alias deutsch --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true `
    --out $apk "$out\aligned.apk"
if ($LASTEXITCODE -ne 0) { throw "apksigner failed" }
& "$bt\apksigner.bat" verify --print-certs $apk | Select-Object -First 4
Write-Host ("[7/7] signed  →  {0}  ({1:N0} KB)" -f $apk, ((Get-Item $apk).Length / 1KB))
