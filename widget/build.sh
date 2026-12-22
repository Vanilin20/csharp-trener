#!/usr/bin/env bash
# Збирає віджет для Android у web/sharpyk.apk. Потрібні Android SDK (ANDROID_SDK) і Java (JAVA_HOME); Gradle не потрібен.
# Ключ підпису живе поза репозиторієм: KEYSTORE, а пароль до нього у файлі KEYSTORE.pass. Втратиш ключ, і оновити встановлений віджет не вийде, лише поставити наново.
set -euo pipefail; cd "$(dirname "$0")"
: "${ANDROID_SDK:?}" "${JAVA_HOME:?}" "${KEYSTORE:?}"; VERSION=${VERSION:-1}
T=$(ls -d "$ANDROID_SDK"/build-tools/* | tail -1); JAR="$ANDROID_SDK/platforms/android-36/android.jar"; O=build; rm -rf $O; mkdir -p $O/{gen,cls,assets,dex}
export PATH="$JAVA_HOME/bin:$T:$T/lib:$PATH"; X=""; [ -f "$T/aapt2.exe" ] && X=.exe
node -e "import('../web/remind.js').then(({TEXTS:t})=>process.stdout.write(JSON.stringify(Object.fromEntries(Object.entries(t).map(([k,l])=>[k,l.map(x=>x[0])])))))" > $O/assets/words.json
"$T/aapt2$X" compile --dir res -o $O/res.zip
"$T/aapt2$X" link -o $O/a.apk -I "$JAR" --manifest AndroidManifest.xml -A $O/assets --java $O/gen --min-sdk-version 26 --target-sdk-version 36 --version-code "$VERSION" --version-name "1.$VERSION" $O/res.zip
javac -Xlint:-options -encoding UTF-8 --release 11 -cp "$JAR" -d $O/cls $(find java $O/gen -name '*.java')
java -cp "$T/lib/d8.jar" com.android.tools.r8.D8 --release --min-api 26 --lib "$JAR" --output $O/dex $(find $O/cls -name '*.class')
(cd $O/dex && jar uf ../a.apk classes.dex)
"$T/zipalign$X" -f -p 4 $O/a.apk $O/b.apk
java -jar "$T/lib/apksigner.jar" sign --ks "$KEYSTORE" --ks-pass "file:$KEYSTORE.pass" --out ../web/sharpyk.apk $O/b.apk
java -jar "$T/lib/apksigner.jar" verify --print-certs ../web/sharpyk.apk | head -2; rm -f ../web/sharpyk.apk.idsig; ls -l ../web/sharpyk.apk
