// Fails when app/, routes/, database/ or tests/ break the architecture in guides/backend/. Run: node scripts/check-architecture.mjs
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const quiet = process.argv.includes('--quiet')
const errors = []
const fail = (file, msg) => errors.push(`${file}: ${msg}`)

const DOMAIN_FOLDERS = ['Actions', 'Data', 'Enums', 'Events', 'Exceptions', 'Jobs', 'Listeners', 'Models', 'Policies']
const FORBIDDEN_PACKAGES = [
  'inertiajs/inertia-laravel', 'laravel/breeze', 'laravel/fortify', 'laravel/jetstream', 'laravel/passport',
  'livewire/livewire', 'spatie/laravel-permission', 'tymon/jwt-auth',
]
// any PascalCase module; the folders inside it are fixed
const MODULE_NAME = /^[A-Z][A-Za-z0-9]*$/

const posix = (p) => p.split(sep).join('/')
function walk(dir) {
  const abs = join(root, dir)
  if (!existsSync(abs)) return []
  return readdirSync(abs).flatMap((name) => {
    const rel = posix(join(dir, name))
    return statSync(join(root, rel)).isDirectory() ? walk(rel) : [rel]
  })
}
const php = (dir) => walk(dir).filter((f) => f.endsWith('.php'))
const read = (p) => readFileSync(join(root, p), 'utf8')
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1').replace(/^\s*#.*$/gm, '')

const DEBUG = /\b(dd|dump|var_dump|print_r|ray|die|exit)\s*\(/
const appFiles = [...php('app'), ...php('routes'), ...php('database')]

for (const file of appFiles) {
  const text = stripComments(read(file))
  if (DEBUG.test(text)) fail(file, 'debug leftover (dd/dump/var_dump/print_r/ray/die/exit)')
  if (file.startsWith('app/') && /\babort(_if|_unless)?\s*\(/.test(text)) fail(file, 'abort(); throw a domain exception rendered in the standard error body (guides/backend/errors-and-contract.md)')
  if (file.startsWith('app/') && /response\(\)->json\(\s*\[\s*['"]error['"]/.test(text)) fail(file, 'hand-built error JSON; throw a domain exception (guides/backend/errors-and-contract.md)')
}
for (const file of php('app').concat(php('routes'), php('database')))
  if (/\benv\(/.test(stripComments(read(file)))) fail(file, 'env() outside config/; use config() (guides/backend/architecture.md)')

// domain modules
for (const file of php('app/Domain')) {
  const parts = file.split('/') // app Domain <Module> <Folder> ... file.php
  const [, , module, folder] = parts
  if (parts.length < 5) { fail(file, 'domain files live in app/Domain/<Module>/<Folder>/'); continue }
  if (!MODULE_NAME.test(module)) fail(file, `module "${module}" must be PascalCase`)
  if (!DOMAIN_FOLDERS.includes(folder)) fail(file, `unknown folder "${folder}" (allowed: ${DOMAIN_FOLDERS.join(', ')})`)
  const text = stripComments(read(file))
  const ns = text.match(/^\s*namespace\s+([^;]+);/m)?.[1]
  const expected = ['App', ...parts.slice(1, -1)].join('\\')
  if (ns !== expected) fail(file, `namespace must be ${expected}${ns ? ` (found ${ns})` : ''}`)
  if (/^\s*use\s+(App\\Http\\|Illuminate\\Http\\)/m.test(text)) fail(file, 'domain code must not import App\\Http or Illuminate\\Http (guides/backend/architecture.md)')
  if (folder === 'Actions') {
    if (!/function\s+handle\s*\(/.test(text)) fail(file, 'an Action has a public handle() (guides/backend/actions-and-domain.md)')
    if (!/^[A-Z][a-z0-9]+([A-Z][A-Za-z0-9]*)+\.php$/.test(parts.at(-1))) fail(file, 'Action names are verb phrases in PascalCase (TakeTicket)')
  }
  if (folder === 'Exceptions' && !parts.at(-1).endsWith('Exception.php')) fail(file, 'exception classes end in Exception')
  if (folder === 'Policies' && !parts.at(-1).endsWith('Policy.php')) fail(file, 'policy classes end in Policy')
}
// controllers, requests, resources
for (const file of php('app/Http/Controllers')) {
  if (file === 'app/Http/Controllers/Controller.php') continue
  const text = stripComments(read(file))
  if (!file.startsWith('app/Http/Controllers/Api/V1/')) fail(file, 'controllers live in app/Http/Controllers/Api/V1/')
  if (!file.endsWith('Controller.php')) fail(file, 'controller names end in Controller')
  if (/\bDB::|lockForUpdate|::query\(|::where\(|::create\(|->save\(|Validator::make|->validate\(/.test(text))
    fail(file, 'controllers are thin: no queries, transactions or inline validation; call one Action and use a FormRequest (guides/backend/http-api.md)')
}
for (const file of php('app/Http/Requests')) {
  if (!file.startsWith('app/Http/Requests/Api/V1/')) fail(file, 'requests live in app/Http/Requests/Api/V1/')
  if (!file.endsWith('Request.php')) fail(file, 'request names end in Request')
}
for (const file of php('app/Http/Resources')) {
  if (!file.startsWith('app/Http/Resources/V1/')) fail(file, 'resources live in app/Http/Resources/V1/')
  if (!/(Resource|Collection)\.php$/.test(file)) fail(file, 'resource names end in Resource or Collection')
  const text = stripComments(read(file))
  // the auth contract is shared with the web and mobile clients, which speak camelCase
  if (file.startsWith('app/Http/Resources/V1/Auth/')) continue
  for (const m of text.matchAll(/['"]([a-z]+[A-Z][A-Za-z]*)['"]\s*=>/g)) fail(file, `resource key "${m[1]}" is camelCase; API fields are snake_case`)
}

// security (guides/backend/security.md)
const RAW_SQL = /(?:DB::(?:raw|select|selectOne|statement|unprepared|insert|update|delete)|->(?:whereRaw|orWhereRaw|havingRaw|orderByRaw|selectRaw|groupByRaw|fromRaw))\(\s*(?:"[^"]*\$|'[^']*'\s*\.\s*\$|\$\w+\s*\.)/
for (const file of appFiles) {
  if (/@phpstan-ignore-(?:line|next-line)\b/.test(read(file)))
    fail(file, '@phpstan-ignore-line/-next-line; fix the type, or `@phpstan-ignore <identifier> (<reason>)` (guides/backend/php.md)')
  const text = stripComments(read(file))
  if (/\$guarded\s*=\s*\[\s*\]/.test(text)) fail(file, '$guarded = []; declare an explicit $fillable (guides/backend/security.md)')
  if (/->(?:create|fill|update|forceFill|forceCreate|updateOrCreate|firstOrCreate|insert)\(\s*\$request->(?:all|input|post|json)\(\s*\)\s*\)/.test(text))
    fail(file, 'mass assignment from the raw request; pass $request->validated() or typed values (guides/backend/security.md)')
  if (RAW_SQL.test(text)) fail(file, 'raw SQL built with PHP variables; use bindings (?) or the query builder (guides/backend/security.md)')
}

const composer = JSON.parse(read('composer.json'))

// default deny, once the API authenticates: every route in routes/api.php is inside a guarded group or names its guard; a public route says why with `// public: <issue>`
if (composer.require?.['laravel/sanctum']) {
  const GUARD = /['"](?:auth(?::[\w,]+)?|[\w.-]*device[\w.-]*|[\w.-]*follow[\w.-]*|signed)['"]|(?:Device|Follow)\w*::class/
  const text = existsSync(join(root, 'routes/api.php')) ? read('routes/api.php') : ''
  const statementEnd = (from) => {
    let depth = 0
    for (let i = from; i < text.length; i++) {
      const c = text[i]
      if (c === '(' || c === '{' || c === '[') depth++
      else if (c === ')' || c === '}' || c === ']') depth--
      else if (c === ';' && depth <= 0) return i
    }
    return text.length
  }
  const lineEnd = (i) => (text.indexOf('\n', i) < 0 ? text.length : text.indexOf('\n', i))
  const statements = [...text.matchAll(/Route::/g)].map((m) => {
    const end = statementEnd(m.index)
    return { start: m.index, end, body: text.slice(m.index, lineEnd(end)) }
  })
  const groups = statements.filter((st) => /->group\(/.test(st.body))
  const guardedByGroup = (st) => groups.some((g) => g !== st && g.start < st.start && st.end <= g.end && GUARD.test(g.body.slice(0, g.body.indexOf('->group('))))
  const publicByGroup = (st) => groups.some((g) => g !== st && g.start < st.start && st.end <= g.end && /\/\/\s*public:/.test(g.body.split('\n')[0]))
  for (const st of statements) {
    if (groups.includes(st) || !/^Route::(?:get|post|put|patch|delete|options|any|match|resource|apiResource)\(/.test(st.body)) continue
    const own = st.body.slice(st.body.lastIndexOf('->middleware('))
    const guarded = (st.body.includes('->middleware(') && GUARD.test(own)) || guardedByGroup(st)
    if (!guarded && !/\/\/\s*public:/.test(st.body) && !publicByGroup(st))
      fail('routes/api.php', `route without a guard: ${st.body.split('\n')[0].trim()} (add auth:sanctum / device / follow middleware, or "// public: <issue>" when the issue says it is public; guides/backend/http-api.md)`)
  }
}

// tests: Pest only, mirrored by module
for (const file of php('tests')) {
  const parts = file.split('/')
  if (['tests/Pest.php', 'tests/TestCase.php'].includes(file)) continue
  if (!file.endsWith('Test.php')) fail(file, 'test files end in Test.php')
  if (/\bclass\s+\w+\s+extends\s+\w*TestCase/.test(read(file))) fail(file, 'Pest syntax only (it/test/expect), no PHPUnit classes')
  if (['Feature', 'Unit'].includes(parts[1]) && parts.length > 3 && !MODULE_NAME.test(parts[2]))
    fail(file, `tests mirror the modules: tests/${parts[1]}/<Module>/`)
}

// migrations
for (const file of walk('database/migrations'))
  if (!/^database\/migrations\/\d{4}_\d{2}_\d{2}_\d{6}_[a-z0-9_]+\.php$/.test(file) && !/^database\/migrations\/0001_01_01_\d{6}_[a-z0-9_]+\.php$/.test(file))
    fail(file, 'migration names are <timestamp>_<snake_case>.php')

// composer
for (const dep of Object.keys({ ...composer.require, ...composer['require-dev'] }))
  if (FORBIDDEN_PACKAGES.includes(dep)) fail('composer.json', `"${dep}" is outside the chosen stack (guides/backend/architecture.md)`)

if (errors.length) {
  console.error(`Architecture check failed (${errors.length}):\n- ${errors.join('\n- ')}\nRules: guides/backend/`)
  process.exit(1)
}
if (!quiet) console.log('Architecture check passed')
