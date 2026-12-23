#!/usr/bin/env bash
set -euo pipefail

# Generate an Android Upload Keystore for Google Play App Signing (run LOCALLY; never commit keys to Git).
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ANDROID_DIR="$(cd "${SCRIPT_DIR}/../android" && pwd)"
KEYSTORE_PATH="${1:-${HOME}/whati-upload-key.jks}"
KEY_ALIAS="${2:-whati-upload}"

if ! command -v keytool >/dev/null 2>&1; then
  echo "找不到 keytool，請先安裝 Java JDK 17 或 21。" >&2
  exit 1
fi

if [[ -f "${KEYSTORE_PATH}" ]]; then
  echo "錯誤：檔案已存在：${KEYSTORE_PATH}（為避免覆蓋既有金鑰，已中止）。" >&2
  exit 1
fi

echo "即將產生 Google Play Upload Keystore：${KEYSTORE_PATH}"
read -rsp "請設定 Keystore 密碼（至少 8 碼）: " STORE_PASS
echo
read -rsp "請再次輸入 Keystore 密碼: " STORE_PASS_2
echo
if [[ "${STORE_PASS}" != "${STORE_PASS_2}" || ${#STORE_PASS} -lt 8 ]]; then
  echo "密碼不一致或長度不足 8 碼。" >&2
  exit 1
fi

keytool -genkeypair -v \
  -keystore "${KEYSTORE_PATH}" \
  -alias "${KEY_ALIAS}" \
  -keyalg RSA \
  -keysize 2048 \
  -validity 10000 \
  -storepass "${STORE_PASS}" \
  -keypass "${STORE_PASS}" \
  -dname "CN=Tom Chen, O=WhatI, L=Taipei, C=TW"

cat > "${ANDROID_DIR}/keystore.properties" <<EOF
storeFile=${KEYSTORE_PATH}
storePassword=${STORE_PASS}
keyAlias=${KEY_ALIAS}
keyPassword=${STORE_PASS}
EOF
chmod 600 "${ANDROID_DIR}/keystore.properties"

echo
echo "✅ 已產生："
echo "   Keystore：${KEYSTORE_PATH}"
echo "   設定檔：  ${ANDROID_DIR}/keystore.properties（已列入 .gitignore，不會被推送至 Git）"
echo
echo "📌 憑證指紋（請妥善備份）："
keytool -list -v -keystore "${KEYSTORE_PATH}" -alias "${KEY_ALIAS}" -storepass "${STORE_PASS}" | grep -E "SHA1:|SHA256:"
echo
echo "💡 若要搭配 GitHub Actions (.github/workflows/release-mobile.yml) 自動打包："
echo "   ANDROID_KEYSTORE_BASE64：base64 -w 0 \"${KEYSTORE_PATH}\"（macOS 使用 base64 -i \"${KEYSTORE_PATH}\" | tr -d '\\n'）"
echo "   ANDROID_KEYSTORE_PASSWORD：你剛才設定的密碼"
echo "   ANDROID_KEY_ALIAS：${KEY_ALIAS}"
echo "   ANDROID_KEY_PASSWORD：你剛才設定的密碼"
