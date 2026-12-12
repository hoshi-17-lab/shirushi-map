#!/bin/sh
# 公開する前に実行：版の番号を新しくして、スマホが古い版を使い続けないようにする
cd "$(dirname "$0")/.." || exit 1
V=$(date +%Y%m%d%H%M)
sed -i '' -E "s/\.js\?v=[0-9]+/.js?v=$V/g; s/APP_VER='[0-9]+'/APP_VER='$V'/" index.html
printf '{"v":"%s"}\n' "$V" > version.json
echo "$V"
