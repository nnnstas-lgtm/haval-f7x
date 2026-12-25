#!/bin/bash
# Собирает приложение: build.sh iphoneos|iphonesimulator. Нужен Xcode.
set -euo pipefail
cd "$(dirname "$0")"
sdk=$1; app=build/$sdk/CarCheck.app; target=arm64-apple-ios14.0
[ "$sdk" = iphonesimulator ] && target+=-simulator
rm -rf "build/$sdk"; mkdir -p "$app"
xcrun -sdk "$sdk" swiftc -O -target "$target" main.swift -o "$app/CarCheck"
cp Info.plist ../iphone/index.html ../data/LICENSE-dtc-database.txt "$app/"
cp icon.png "$app/Icon60x60@2x.png"; sips -z 120 120 "$app/Icon60x60@2x.png" >/dev/null
cp icon.png "$app/Icon60x60@3x.png"; sips -z 180 180 "$app/Icon60x60@3x.png" >/dev/null
[ "$sdk" = iphoneos ] && kind=iPhoneOS || kind=iPhoneSimulator
plutil -insert CFBundleSupportedPlatforms -json "[\"$kind\"]" "$app/Info.plist"
plutil -convert binary1 "$app/Info.plist"
if [ "$sdk" = iphoneos ]; then
  mkdir -p "build/$sdk/Payload"; cp -R "$app" "build/$sdk/Payload/"
  (cd "build/$sdk" && zip -qry ../CarCheck.ipa Payload)
else codesign -s - --force "$app"; fi
