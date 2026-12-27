#!/bin/bash
# Fonts used only by the height sweep, from google/fonts at a fixed commit.
set -e; cd "$(dirname "$0")"; mkdir -p extra
B=https://raw.githubusercontent.com/google/fonts/d50d12f162efc7bde4ce60f64b03949c56c9f317/ofl
g(){ curl -fsSL --retry 3 "$B/$1" -o "extra/$2.ttf"; }
g 'roboto/Roboto%5Bwdth,wght%5D.ttf' Roboto
g 'notosans/NotoSans%5Bwdth,wght%5D.ttf' NotoSans
g 'opensans/OpenSans%5Bwdth,wght%5D.ttf' OpenSans
g 'lora/Lora%5Bwght%5D.ttf' Lora
g 'ebgaramond/EBGaramond%5Bwght%5D.ttf' EBGaramond
g 'firacode/FiraCode%5Bwght%5D.ttf' FiraCode
g 'dmsans/DMSans%5Bopsz,wght%5D.ttf' DMSans
g 'montserrat/Montserrat%5Bwght%5D.ttf' Montserrat
curl -fsSL --retry 3 https://raw.githubusercontent.com/vercel/geist-font/d07fbc10040381664adb11ca590ba9402ee1914c/fonts/Geist/otf/Geist-Regular.otf -o extra/GeistOTF.ttf
