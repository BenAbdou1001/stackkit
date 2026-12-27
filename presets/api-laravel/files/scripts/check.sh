#!/bin/sh
# The one gate. Run: sh scripts/check.sh
set -e
cd "$(dirname "$0")/.."
node scripts/check-ai-environment.mjs
node scripts/check-architecture.mjs
sh scripts/php.sh vendor/bin/pint --test
sh scripts/php.sh vendor/bin/phpstan analyse --no-progress --memory-limit=1G
sh scripts/php.sh php artisan test
