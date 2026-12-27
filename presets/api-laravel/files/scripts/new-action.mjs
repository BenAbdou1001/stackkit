// Scaffolds an Action and its Pest test. Run: node scripts/new-action.mjs <Module> <ActionName>
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const [module, name] = process.argv.slice(2)
if (!/^[A-Z][A-Za-z0-9]*$/.test(module ?? '') || !/^[A-Z][a-z0-9]+([A-Z][A-Za-z0-9]*)+$/.test(name ?? '')) {
  console.error(`Usage: node scripts/new-action.mjs <Module> <VerbPhrase>   e.g. Orders PlaceOrder`)
  process.exit(1)
}
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const action = join(root, 'app/Domain', module, 'Actions', `${name}.php`)
const test = join(root, 'tests/Feature', module, `${name}Test.php`)
for (const f of [action, test]) if (existsSync(f)) { console.error(`${f} already exists`); process.exit(1) }
const title = name.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase()

mkdirSync(dirname(action), { recursive: true })
mkdirSync(dirname(test), { recursive: true })
writeFileSync(action, `<?php

declare(strict_types=1);

namespace App\\Domain\\${module}\\Actions;

final class ${name}
{
    public function handle(): void
    {
        // Rules in the order the issue states them; first failure throws a domain exception.
        // Writes that depend on a read run in DB::transaction with row locks.
    }
}
`)
writeFileSync(test, `<?php

it('${title}: covers an acceptance criterion')->todo();
`)
console.log(`Created app/Domain/${module}/Actions/${name}.php and tests/Feature/${module}/${name}Test.php. Replace the placeholders, then run the check.`)
