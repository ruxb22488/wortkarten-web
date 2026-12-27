$ErrorActionPreference = "Stop"
$root = "C:\Users\Administrator\Documents\deepseek-harness\default-workspace"
$bt = Join-Path $root "_build\sdk\build-tools\34.0.0"
$jar = Join-Path $root "_build\sdk\platforms\android-34\android.jar"
$src = Join-Path $root "_build\apk"
$out = Join-Path $root "_build\out"
$env:JAVA_HOME = "C:\Program Files\Java\jdk-21.0.10"
$env:PATH = "$env:JAVA_HOME\bin;$env:PATH"

Remove-Item $out -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force -Path $out, "$out\gen", "$out\classes", "$out\dex" | Out-Null

Copy-Item (Join-Path $root "deutsch-a1-b2.html") (Join-Path $src "assets\index.html") -Force
Write-Host "[1/7] assets copied"

& "$bt\aapt2.exe" compile --dir "$src\res" -o "$out\res.zip"
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed" }
Write-Host "[2/7] resources compiled"

& "$bt\aapt2.exe" link -o "$out\base.apk" --manifest "$src\AndroidManifest.xml" -I $jar -R "$out\res.zip" -A "$src\assets" --java "$out\gen" --min-sdk-version 23 --target-sdk-version 34 --version-code 7 --version-name 3.3 --auto-add-overlay
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }
Write-Host "[3/7] resources linked"

$javaFiles = @(Get-ChildItem "$out\gen" -Recurse -Filter *.java | ForEach-Object { $_.FullName })
$javaFiles += (Join-Path $src "java\com\dsh\deutscha1b2\MainActivity.java")
& javac -encoding UTF-8 --release 8 -parameters -classpath $jar -d "$out\classes" $javaFiles
if ($LASTEXITCODE -ne 0) { throw "javac failed" }
Write-Host "[4/7] java compiled"

$classes = @(Get-ChildItem "$out\classes" -Recurse -Filter *.class | ForEach-Object { $_.FullName })
& "$bt\d8.bat" --release --min-api 23 --lib $jar --output "$out\dex" $classes
if ($LASTEXITCODE -ne 0) { throw "d8 failed" }
Write-Host "[5/7] dex generated"

& "C:\Users\Administrator\.dsh\dsh-runtimes\dsh-next-primary-runtime\dependencies\python\python.exe" (Join-Path $root "_build\add_dex.py")
if ($LASTEXITCODE -ne 0) { throw "dex packaging failed" }

& "$bt\zipalign.exe" -f -p 4 "$out\unsigned.apk" "$out\aligned.apk"
if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }
Write-Host "[6/7] aligned"

$ks = Join-Path $root "_build\release.keystore"
if (-not (Test-Path $ks)) {
    & keytool -genkeypair -v -keystore $ks -alias deutsch -keyalg RSA -keysize 2048 -validity 10000 -storepass deutsch2026 -keypass deutsch2026 -dname "CN=Deutsch A1-B2, OU=App, O=DSH, L=Shanghai, ST=Shanghai, C=CN" -noprompt | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "keytool failed" }
}

$apk = Join-Path $root "Deutsch-A1-B2.apk"
$aligned = "$out\aligned.apk"
& "$bt\apksigner.bat" sign --ks $ks --ks-pass pass:deutsch2026 --key-pass pass:deutsch2026 --ks-key-alias deutsch --out $apk $aligned
if ($LASTEXITCODE -ne 0) { throw "apksigner failed" }
Write-Host "[7/7] signed"

& "$bt\apksigner.bat" verify --print-certs $apk
& "$bt\aapt2.exe" dump badging $apk | Select-Object -First 12
Get-Item $apk | Select-Object FullName, Length, LastWriteTime
