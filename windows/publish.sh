#!/usr/bin/env bash
set -e

echo "=========================================================="
echo "  JACXI SHIPPING - WINDOWS ADMIN RELEASE PACKAGER         "
echo "=========================================================="

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
DIST_DIR="$REPO_ROOT/dist/win-x64"
ZIP_FILE="$REPO_ROOT/dist/JacxiShipping-Admin-Windows-x64-v3.1.0.zip"

rm -rf "$DIST_DIR"
mkdir -p "$DIST_DIR"

echo ">> Publishing Windows (x64) Admin release (WinUI 3, Windows App SDK self-contained)..."
dotnet publish JacxiShipping.WindowsApp/JacxiShipping.WindowsApp.csproj \
  -c Release \
  -r win-x64 \
  --self-contained false \
  -o "$DIST_DIR"

echo ">> Creating distribution zip archive..."
cd "$REPO_ROOT/dist"
rm -f "$ZIP_FILE"
zip -r "$ZIP_FILE" win-x64

echo "=========================================================="
echo "  RELEASE READY: $DIST_DIR/JacxiShipping.exe"
echo "  ZIP ARCHIVE:  $ZIP_FILE"
echo "=========================================================="

