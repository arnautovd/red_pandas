#!/usr/bin/env bash
# One-off, idempotent download of vendored libraries and Wikimedia Commons photos.
# Run from anywhere: it changes to the project root first. Existing files are skipped.
set -euo pipefail
cd "$(dirname "$0")/.."

UA="red-pandas-site/1.0 (educational)"
JSD="https://cdn.jsdelivr.net/npm"

fetch() { # fetch <url> <dest>
  local url="$1" dest="$2"
  if [ -s "$dest" ]; then echo "skip  $dest"; return 0; fi
  mkdir -p "$(dirname "$dest")"
  echo "fetch $dest"
  local tries=0
  until curl -fsSL -A "$UA" -o "$dest.tmp" "$url"; do
    tries=$((tries+1))
    if [ "$tries" -ge 4 ]; then rm -f "$dest.tmp"; echo "FAILED $url" >&2; return 1; fi
    sleep $((tries*3))
  done
  mv "$dest.tmp" "$dest"
}

fetch "$JSD/bootstrap@5.3.9/dist/css/bootstrap.min.css" assets/vendor/bootstrap/css/bootstrap.min.css
fetch "$JSD/bootstrap@5.3.9/dist/js/bootstrap.bundle.min.js" assets/vendor/bootstrap/js/bootstrap.bundle.min.js
fetch "$JSD/bootstrap-icons@1.13.2/font/bootstrap-icons.min.css" assets/vendor/bootstrap-icons/bootstrap-icons.min.css
fetch "$JSD/bootstrap-icons@1.13.2/font/fonts/bootstrap-icons.woff2" assets/vendor/bootstrap-icons/fonts/bootstrap-icons.woff2
fetch "$JSD/bootstrap-icons@1.13.2/font/fonts/bootstrap-icons.woff" assets/vendor/bootstrap-icons/fonts/bootstrap-icons.woff

BASE="https://upload.wikimedia.org/wikipedia/commons/thumb"
PHOTOS=(
"01|f/fd/Red_Panda%2C_Gentle_Tree-Dweller_of_the_Himalayas.jpg"
"02|8/80/Two_Red_Panda_Cubs_in_the_Tree_01.jpg"
"03|e/e0/Ailurus_fulgens_-_Karlsruhe_Zoo_01.jpg"
"04|0/06/Ailurus_fulgens_-_Karlsruhe_Zoo_02.jpg"
"05|7/74/Ailurus_fulgens_Cerza.JPG"
"06|4/42/Ailurus_fulgens_In_the_Beauval_Zoo.jpg"
"07|d/da/Ailurus_fulgens%2C_Krefeld_%28DE%29_--_2023_--_0306.jpg"
"08|2/23/MC_KleinerPanda.jpg"
"09|7/74/Panda_roux_DSCF1202.jpg"
"10|c/ce/Panda_roux_DSCF1293.jpg"
)
for entry in "${PHOTOS[@]}"; do
  nn="${entry%%|*}"; path="${entry#*|}"; file="${path#*/*/}"
  fetch "$BASE/$path/1280px-$file" "assets/img/full/$nn.jpg"
  sleep 1
  fetch "$BASE/$path/500px-$file" "assets/img/thumb/$nn.jpg"
  sleep 1
done
echo "done"
