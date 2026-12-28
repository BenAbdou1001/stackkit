#!/bin/sh
# The one gate. Run: sh scripts/check.sh
set -e
cd "$(dirname "$0")/.."
node scripts/check-ai-environment.mjs
node scripts/check-architecture.mjs

if command -v clang-format >/dev/null; then
  find libs apps tests \( -name '*.cpp' -o -name '*.hpp' \) 2>/dev/null | xargs clang-format --dry-run -Werror
else
  echo "check: clang-format is not installed, so formatting was NOT checked." >&2
fi

case "$(uname -s)" in
  Darwin) os=mac ;;
  Linux) os=linux ;;
  *) os=win ;;
esac
cmake --preset "$os-debug"
cmake --build --preset "$os-debug"
ctest --preset "$os-debug"
