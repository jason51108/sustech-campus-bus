param([string]$Key="$HOME\.android\debug.keystore")
$s=$env:ANDROID_HOME
New-Item -ItemType Directory -Force classes,dex,outputs | Out-Null
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
$b="$s\build-tools\35.0.0"
$j="$s\platforms\android-35\android.jar"

$env:Path="$env:JAVA_HOME\bin;$b;$env:Path"
javac -encoding UTF-8 --release 8 -classpath $j -d classes Main.java RideAlert.java
jar cf code.jar -C classes .
d8.bat --min-api 26 --lib $j --output dex code.jar
Copy-Item $j android.jar -Force
aapt.exe package -f -M AndroidManifest.xml -I android.jar -S res -A assets -F raw.apk
jar uf raw.apk -C dex classes.dex
zipalign.exe -f 4 raw.apk aligned.apk
apksigner.bat sign --ks $Key --ks-pass pass:android --out outputs/Bus.apk aligned.apk




