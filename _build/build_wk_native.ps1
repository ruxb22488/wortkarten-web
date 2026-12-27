$ErrorActionPreference = "Stop"
# Wortkarten 原生安卓版（Java 原生控件，无 WebView）打包脚本
# aapt2 → javac → d8 → 塞 dex → zipalign → apksigner
# 用法: powershell -ExecutionPolicy Bypass -File _build\build_wk_native.ps1

$root = "C:\Users\Administrator\Documents\deepseek-harness\default-workspace"
$proj = Join-Path $root "_build\wk_native"
$out  = Join-Path $root "_build\out_wk_native"
$bt   = Join-Path $root "_build\sdk\build-tools\34.0.0"
$jar  = Join-Path $root "_build\sdk\platforms\android-34\android.jar"
$py   = "C:\Users\Administrator\.dsh\dsh-runtimes\dsh-next-primary-runtime\dependencies\python\python.exe"
$ks   = Join-Path $root "_build\release.keystore"
$env:JAVA_HOME = "C:\Program Files\Java\jdk-21.0.10"
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"

if (-not (Test-Path $bt))  { throw "缺少 build-tools: $bt" }
if (-not (Test-Path $jar)) { throw "缺少 android.jar: $jar" }
if (-not (Test-Path $ks))  { throw "缺少签名文件: $ks" }

if (-not (Test-Path "$proj\assets\wk.json")) { & $py (Join-Path $root "_cards\build_native_data.py") }
if (-not (Test-Path "$proj\assets\img"))     { throw "缺少 assets\img（看图数据）" }
if (-not (Test-Path "$proj\assets\audio"))   { throw "缺少 assets\audio（离线语音）" }

Remove-Item $out -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force -Path $out, "$out\gen", "$out\classes", "$out\dex" | Out-Null

& "$bt\aapt2.exe" compile --dir "$proj\res" -o "$out\res.zip"
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed" }
Write-Host "[1/6] resources compiled"

& "$bt\aapt2.exe" link -o "$out\base.apk" --manifest "$proj\AndroidManifest.xml" -I $jar -R "$out\res.zip" -A "$proj\assets" --java "$out\gen" --min-sdk-version 23 --target-sdk-version 34 --version-code 8 --version-name 1.6.0 --auto-add-overlay
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }
Write-Host "[2/6] resources linked"

$javaFiles = @(Get-ChildItem "$out\gen" -Recurse -Filter *.java | ForEach-Object { $_.FullName })
$javaFiles += @(Get-ChildItem "$proj\java" -Recurse -Filter *.java | ForEach-Object { $_.FullName })
& javac -encoding UTF-8 --release 8 -nowarn -classpath $jar -d "$out\classes" $javaFiles
if ($LASTEXITCODE -ne 0) { throw "javac failed" }
Write-Host ("[3/6] java compiled ({0} files)" -f $javaFiles.Count)

# 这台机器的 d8（R8 8.2.2-dev）遇到非静态内部类 / 实例里的匿名类会 NPE：
# 合成参数（this$0 / val$）在 MethodParameters 里 name_index=0。删掉该元数据属性再交给 d8。
& $py (Join-Path $root "_build\strip_enclosing.py") "$out\classes" *> "$out\strip.log"
Get-Content "$out\strip.log" | ForEach-Object { Write-Host $_ }
Write-Host "strip exit=$LASTEXITCODE"
if ($LASTEXITCODE -ne 0) { throw "strip MethodParameters failed" }

$classes = @(Get-ChildItem "$out\classes" -Recurse -Filter *.class | ForEach-Object { $_.FullName })
# 类多了命令行会超长（The command line is too long）→ 先打成一个 jar 再交给 d8
& jar cf "$out\classes.jar" -C "$out\classes" .
if ($LASTEXITCODE -ne 0) { throw "jar failed" }
& "$bt\d8.bat" --release --min-api 23 --lib $jar --output "$out\dex" "$out\classes.jar"
if ($LASTEXITCODE -ne 0) { throw "d8 failed" }
Write-Host "[4/6] dex generated"

& $py (Join-Path $root "_build\add_dex.py") "$out\base.apk" "$out\dex\classes.dex" "$out\unsigned.apk"
if ($LASTEXITCODE -ne 0) { throw "dex packaging failed" }

& "$bt\zipalign.exe" -f -p 4 "$out\unsigned.apk" "$out\aligned.apk"
if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }
Write-Host "[5/6] aligned"

$apk = Join-Path $root "Wortkarten-1.6.0.apk"
& "$bt\apksigner.bat" sign --ks $ks --ks-pass pass:deutsch2026 --key-pass pass:deutsch2026 `
    --ks-key-alias deutsch --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true `
    --out $apk "$out\aligned.apk"
if ($LASTEXITCODE -ne 0) { throw "apksigner failed" }
& "$bt\apksigner.bat" verify --print-certs $apk | Select-Object -First 4
Write-Host ("[6/6] signed  →  {0}  ({1:N0} KB)" -f $apk, ((Get-Item $apk).Length / 1KB))
