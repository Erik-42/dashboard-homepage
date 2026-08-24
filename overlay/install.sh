#!/usr/bin/env bash
# Installe l’overlay Vitrine dans un dossier config Homepage (official image ou fork).
# Usage:
#   bash overlay/install.sh /path/to/homepage/config
#   bash overlay/install.sh /opt/basille/data/homepage
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
TARGET="${1:-}"
if [[ -z "$TARGET" ]]; then
  echo "Usage: $0 <homepage-config-dir>" >&2
  exit 1
fi
mkdir -p "$TARGET/components"
cp -a "$ROOT/config/custom.css" "$TARGET/"
cp -a "$ROOT/config/custom.js" "$TARGET/"
cp -a "$ROOT/config/vitrine-dashboard-theme.css" "$TARGET/"
if [[ -d "$ROOT/config/components" ]]; then
  cp -a "$ROOT/config/components/." "$TARGET/components/"
fi
echo "[OK] Overlay Vitrine installé dans $TARGET"
echo "    Relancer / revalidate Homepage pour appliquer custom.css + custom.js"
