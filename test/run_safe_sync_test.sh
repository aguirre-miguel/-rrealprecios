#!/bin/sh
# Corre las pruebas. En macOS puede usar JavaScriptCore; en Linux usa Node.
cd "$(dirname "$0")/.." || exit 1
if command -v node >/dev/null 2>&1; then
  node test/run_tests.js
  exit $?
fi
JSC=/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc
OUT=$("$JSC" test/safe_sync_test.js 2>&1); echo "$OUT"
echo "$OUT" | grep -q 'RESULTADO: .* 0 fallas' || exit 1
