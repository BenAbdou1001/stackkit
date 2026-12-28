// The rules of guides/cpp/architecture.md that a compiler does not check. Run: node scripts/check-architecture.mjs
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const errors = []
const walk = (dir) =>
  existsSync(dir)
    ? readdirSync(dir).flatMap((name) => {
        const path = `${dir}/${name}`
        return statSync(path).isDirectory() ? walk(path) : [path]
      })
    : []
const modules = ['libs', 'apps'].flatMap((root) =>
  existsSync(root)
    ? readdirSync(root)
        .filter((name) => statSync(join(root, name)).isDirectory())
        .map((name) => ({ root, name, dir: `${root}/${name}` }))
    : [],
)

// cmake/ModuleDependencies.cmake is the one list of arrows; configure and this checker both read it
const list = 'cmake/ModuleDependencies.cmake'
const allowed = new Map()
let project = ''
if (existsSync(list)) {
  for (const [, prefix, args] of readFileSync(list, 'utf8').matchAll(/^\s*(\w+)_allow\(([^)$]+)\)/gm)) {
    project = prefix
    const [target, ...deps] = args.trim().split(/\s+/).map((t) => t.slice(prefix.length + 1))
    allowed.set(target, deps)
  }
} else if (modules.length) {
  errors.push(`${list}: missing, so nothing says which library may use which`)
}

for (const module of modules) {
  if (!existsSync(`${module.dir}/CMakeLists.txt`)) errors.push(`${module.dir}: no CMakeLists.txt`)
  if (project && !allowed.has(module.name)) errors.push(`${list}: ${project}_${module.name} is not listed`)

  for (const file of walk(module.dir)) {
    if (file.endsWith('CMakeLists.txt') && /file\s*\(\s*GLOB/i.test(readFileSync(file, 'utf8'))) {
      errors.push(`${file}: list source files, do not glob`)
    }
    if (!/\.(cpp|hpp|mm)$/.test(file)) continue
    if (!/^[a-z0-9_.]+$/.test(file.split('/').at(-1))) errors.push(`${file}: file names are snake_case`)
    const code = readFileSync(file, 'utf8')
    const test = file.startsWith(`${module.dir}/tests/`)

    for (const [, open, header] of code.matchAll(/^\s*#\s*include\s*([<"])([^>"]+)[>"]/gm)) {
      if (header.includes('../')) errors.push(`${file}: "${header}" reaches into another folder; include the public header`)
      const [prefix, used] = header.split('/')
      if (project && prefix === project && used && used !== module.name && !allowed.get(module.name)?.includes(used)) {
        errors.push(`${file}: ${module.name} may not use ${used} (${list})`)
      }
      // the domain library stays portable and testable: standard headers have no folder and no extension
      if (module.dir === 'libs/core' && !test && open === '<' && prefix !== project && /[/.]/.test(header)) {
        errors.push(`${file}: core uses the standard library only, not <${header}>`)
      }
    }
    if (module.dir !== 'libs/platform' && /^\s*#\s*(if|ifdef|ifndef|elif)\b.*\b(_WIN32|_WIN64|__APPLE__|__linux__)\b/m.test(code)) {
      errors.push(`${file}: operating system code belongs in libs/platform`)
    }
    if (file.endsWith('.hpp') && /^\s*using\s+namespace\s/m.test(code)) {
      errors.push(`${file}: no "using namespace" in a header`)
    }
    if (file.endsWith('.hpp') && !/^\s*#\s*pragma\s+once/m.test(code)) errors.push(`${file}: missing #pragma once`)
  }
}

if (errors.length) {
  console.error(`architecture check failed:\n- ${errors.join('\n- ')}`)
  process.exit(1)
}
if (!process.argv.includes('--quiet')) console.log('architecture check passed')
