import { spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { identifiers, planParts } from './answers.ts'
import type { Answers, Part } from './answers.ts'
import { checkCommand, writeAi } from './ai.ts'
import { copyTree, fill, put } from './files.ts'
import type { Log } from './files.ts'
import { keptLibs, loadPreset, presetLayers, ROOT, templateValues } from './presets.ts'
import type { Run } from './run.ts'
import { SetupError } from './run.ts'

export { SetupError }

const PNPM = '12.30.1'
const TURBO = '2.9.6'

/** Dependencies allowed to run an install script; anything else with one stops the install until the owner decides. */
const ALLOW_BUILDS = `allowBuilds:
  '@parcel/watcher': false
  '@scarf/scarf': false
  '@swc/core': true
  core-js: false
  esbuild: true
  lightningcss: true
  msw: false
  unrs-resolver: true
`

const works = (command: string, args: string[]) => spawnSync(command, args, { stdio: 'ignore' }).status === 0

/** Everything that would stop the setup, found before anything is created. */
export function preflight(cwd: string, answers: Answers): string[] {
  const parts = planParts(answers)
  const problems = toolProblems(parts, answers.monorepo)
  // without the C++ tools the files can still be written, only not built
  if (answers.install !== false && parts.some((p) => loadPreset(p.preset).language === 'cpp')) {
    if (!works('cmake', ['--version'])) problems.push('CMake is not installed: install it, or use --no-install.')
    if (!process.env.VCPKG_ROOT) problems.push('VCPKG_ROOT is not set: install vcpkg, or use --no-install.')
  }
  for (const repo of new Set(parts.map((p) => p.repo))) {
    const path = join(cwd, repo)
    if (existsSync(path) && readdirSync(path).length) problems.push(`${path} exists and is not empty.`)
  }
  return problems
}

export function toolProblems(parts: Part[], monorepo: boolean): string[] {
  const problems: string[] = []
  if (Number(process.versions.node.split('.')[0]) < 24) problems.push('Node 24 or newer is required.')
  const node = monorepo || parts.some((p) => loadPreset(p.preset).language === 'typescript')
  for (const tool of node ? ['git', 'pnpm'] : ['git']) if (!works(tool, ['--version'])) problems.push(`${tool} is not installed.`)
  if (parts.some((p) => loadPreset(p.preset).language === 'php') && !works('docker', ['info'])) {
    problems.push('Docker must be installed and running: PHP commands run in a container.')
  }
  return problems
}

const readJson = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
const writeJson = (path: string, value: unknown) => writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`)
const sorted = (deps: Record<string, string>) =>
  Object.fromEntries(Object.entries(deps).sort(([a], [b]) => a.localeCompare(b)))

/** Replaces the dependency lists whole: ranges and "latest" tags from a generator or a tool never survive. */
function pinDependencies(dir: string, part: Part, answers: Answers) {
  const preset = loadPreset(part.preset)
  const manifest = join(dir, 'package.json')
  const dependencies = {
    ...preset.dependencies,
    ...Object.assign({}, ...keptLibs(preset, answers.libs).map(([, lib]) => lib.dependencies)),
    ...(answers.auth ? preset.authDependencies : {}),
  }
  if (answers.monorepo && preset.language === 'typescript') dependencies[`@${answers.name}/contracts`] = 'workspace:*'
  writeJson(manifest, {
    ...readJson(manifest),
    dependencies: sorted(dependencies),
    devDependencies: sorted(preset.devDependencies),
  })
}

// `test -e` keeps a project made without git from changing the hooks of a repository around it
const PREPARE = 'test -e .git && git config core.hooksPath .githooks || true'

/** Runs the official generator, then lays the preset over it. */
export async function createPart(
  root: string,
  part: Part,
  answers: Answers,
  repoParts: Part[],
  run: Run,
  allParts = planParts(answers),
) {
  const preset = loadPreset(part.preset)
  const dir = join(root, part.dir)
  const parent = join(dir, '..')
  mkdirSync(parent, { recursive: true })
  const folder = part.dir === '.' ? part.repo : part.kind
  // C++ has no official generator: the preset's files are the whole project
  if (preset.generator.length) {
    await run(
      `Generate ${part.kind} with the official ${part.preset} generator`,
      preset.generator.map((a) =>
        a.replace('{name}', folder).replace('{cwd}', parent).replace('{user}', `${process.getuid?.()}:${process.getgid?.()}`),
      ),
      parent,
    )
  }

  for (const path of preset.remove) rmSync(join(dir, path), { recursive: true, force: true })
  const log: Log = { written: [], skipped: [] }
  const shared = answers.monorepo && preset.language === 'typescript'
  const values = {
    name: answers.name,
    ...identifiers(answers.name),
    contracts: shared ? `@${answers.name}/contracts` : (preset.contract?.import ?? ''),
    ...templateValues(allParts, answers),
  }
  const layers = ['files', ...(answers.monorepo ? ['files-monorepo'] : []), ...(answers.auth ? ['auth/files'] : [])]
  for (const source of presetLayers(part.preset)) {
    for (const layer of layers) copyTree(join(source, layer), dir, '.', values, log, true)
  }

  if (answers.auth && preset.contract && !shared) {
    put(dir, preset.contract.file, readFileSync(join(ROOT, 'presets/_contracts/auth.ts'), 'utf8'), log, true)
  }

  const manifest = join(dir, 'package.json')
  const scripts = JSON.parse(fill(JSON.stringify(preset.scripts), values))
  if (preset.language === 'php') {
    const composer = join(dir, 'composer.json')
    writeJson(composer, {
      ...readJson(composer),
      name: `app/${part.repo}`,
      description: fill(preset.summary, values),
      require: { ...preset.dependencies, ...(answers.auth ? preset.authDependencies : {}) },
      'require-dev': preset.devDependencies,
      scripts: Object.fromEntries(
        Object.entries(readJson(composer).scripts).filter(([name]) => name === 'post-autoload-dump'),
      ),
    })
    // in a monorepo a package.json puts the app into the turbo tasks
    if (answers.monorepo) {
      writeJson(manifest, { name: `@${answers.name}/${part.kind}`, version: '0.0.1', private: true, scripts })
    }
  } else if (existsSync(manifest)) {
    const current = readJson(manifest)
    writeJson(manifest, {
      name: answers.monorepo ? `@${answers.name}/${part.kind}` : part.repo,
      version: '0.0.1',
      private: true,
      type: current.type,
      ...(current.main ? { main: current.main } : {}),
      ...(current.imports ? { imports: current.imports } : {}),
      ...JSON.parse(fill(JSON.stringify(preset.manifest ?? {}), values)),
      scripts,
    })
    pinDependencies(dir, part, answers)
  }
  if (repoParts.length === 1 && part.dir === '.' && preset.language === 'typescript') {
    const own = readJson(manifest)
    own.packageManager = `pnpm@${PNPM}`
    own.engines = { node: '>=24' }
    Object.assign(own.scripts, {
      prepare: PREPARE,
      'check:ai': 'node scripts/check-ai-environment.mjs',
      check: ['check:ai', 'format:check', 'lint', 'typecheck', 'test', ...('build' in own.scripts ? ['build'] : [])]
        .map((script) => `pnpm ${script}`)
        .join(' && '),
    })
    writeJson(manifest, own)
    writeFileSync(join(dir, 'pnpm-workspace.yaml'), ALLOW_BUILDS)
  }
}

/** Root of a pnpm + Turborepo monorepo, with the shared contracts package. */
function createWorkspace(root: string, answers: Answers, parts: Part[]) {
  const log: Log = { written: [], skipped: [] }
  const values = { name: answers.name }
  const hasTypescript = parts.some((p) => loadPreset(p.preset).language === 'typescript')
  writeJson(join(root, 'package.json'), {
    name: answers.name,
    private: true,
    packageManager: `pnpm@${PNPM}`,
    engines: { node: '>=24' },
    scripts: {
      prepare: PREPARE,
      dev: 'turbo run dev',
      build: 'turbo run build',
      lint: 'turbo run lint',
      typecheck: 'turbo run typecheck',
      test: 'turbo run test',
      'test:int': 'turbo run test:int',
      format: 'turbo run format',
      'check:ai': 'node scripts/check-ai-environment.mjs',
      'check:arch': 'turbo run check:arch',
      check: 'pnpm check:ai && turbo run format:check lint typecheck test build',
    },
    devDependencies: { turbo: TURBO },
  })
  put(root, '.gitignore', '.turbo/\ndist/\n.output/\ncoverage/\n*.tsbuildinfo\n', log)
  put(root, 'pnpm-workspace.yaml', `packages:\n  - apps/*\n  - packages/*\n${ALLOW_BUILDS}`, log)
  const needsBuild = { dependsOn: ['^build'] }
  writeJson(join(root, 'turbo.json'), {
    $schema: 'https://turborepo.dev/schema.json',
    envMode: 'loose',
    tasks: {
      build: { ...needsBuild, outputs: ['dist/**', '.output/**'] },
      dev: { ...needsBuild, cache: false, persistent: true },
      lint: needsBuild,
      typecheck: needsBuild,
      test: needsBuild,
      'test:int': { ...needsBuild, cache: false },
      format: { cache: false },
      'format:check': {},
      'check:arch': {},
    },
  })
  if (hasTypescript) writeContracts(root, answers)
}

/** The shared wire types. An existing package keeps its files and only gains what authentication needs. */
export function writeContracts(root: string, answers: Answers) {
  const log: Log = { written: [], skipped: [] }
  const values = { name: answers.name }
  const source = join(ROOT, 'presets/_contracts')
  const exportAuth = "\nexport * from './auth.js'\n"
  const index = fill(readFileSync(join(source, 'index.ts'), 'utf8'), values)
  put(root, 'packages/contracts/src/index.ts', answers.auth ? index + exportAuth : index, log)
  if (answers.auth) {
    put(root, 'packages/contracts/src/auth.ts', readFileSync(join(source, 'auth.ts'), 'utf8'), log)
    const path = join(root, 'packages/contracts/src/index.ts')
    if (!readFileSync(path, 'utf8').includes("'./auth.js'")) appendFileSync(path, exportAuth)
  }
  for (const file of ['package.json', 'tsconfig.json']) {
    put(root, `packages/contracts/${file}`, fill(readFileSync(join(source, file), 'utf8'), values), log)
  }
}

/**
 * Creates every repository of the answers under `cwd`. With packages installed, each one is left passing its check.
 * Returns the repositories created.
 */
export async function createProject(cwd: string, answers: Answers, run: Run): Promise<string[]> {
  const problems = preflight(cwd, answers)
  if (problems.length) throw new SetupError(problems.join('\n'))

  const { git = true, commit = false, install = true } = answers
  const parts = planParts(answers)
  const repos = [...new Set(parts.map((p) => p.repo))]
  for (const repo of repos) {
    const root = join(cwd, repo)
    const repoParts = parts.filter((p) => p.repo === repo)
    const typescript = repoParts.some((p) => loadPreset(p.preset).language === 'typescript')
    mkdirSync(root, { recursive: true })
    if (answers.monorepo) createWorkspace(root, answers, repoParts)
    for (const part of repoParts) await createPart(root, part, answers, repoParts, run)
    writeAi(root, repoParts, answers)
    const node = typescript || answers.monorepo
    if (git) await run('Start a git repository', ['git', 'init', '-q'], root)
    // pnpm repositories turn their hooks on when they install; the others have nothing that does
    if (git && !node) await run('Turn on the git hooks', ['git', 'config', 'core.hooksPath', '.githooks'], root)
    if (install) {
      if (node) await run('Install packages', ['pnpm', 'install'], root)
      await setUp(root, repoParts, answers, typescript, run)
      if (node) await run('Format', ['pnpm', 'run', 'format'], root)
      await run(`Check ${repo}`, checkCommand(repoParts, answers.monorepo).split(' '), root)
    }
    if (git && commit) {
      await run('Commit', ['git', 'add', '-A'], root)
      await run('First commit', ['git', 'commit', '-q', '-m', 'chore: initial commit'], root)
    }
  }
  return repos.map((repo) => join(cwd, repo))
}

/** The commands a part still needs once its packages are there: UI kit, route tree, chosen components. */
export function setupCommands(part: Part, answers: Answers): string[][] {
  const { postInstall = [], authPostInstall = [], components = [], componentsCommand } = loadPreset(part.preset)
  const chosen = components.filter((c) => answers.components?.includes(c))
  return [
    ...postInstall,
    ...(componentsCommand && chosen.length ? [[...componentsCommand, ...chosen]] : []),
    ...(answers.auth ? authPostInstall : []),
  ]
}

export async function setUp(root: string, repoParts: Part[], answers: Answers, typescript: boolean, run: Run) {
  const late = repoParts.filter((p) => setupCommands(p, answers).length)
  // the apps import the contracts package by its built output
  if (late.length && answers.monorepo && typescript) {
    await run('Build the contracts package', ['pnpm', '--filter', `@${answers.name}/contracts`, 'build'], root)
  }
  for (const part of late) {
    for (const argv of setupCommands(part, answers)) {
      await run(`Set up ${part.kind}: ${argv.slice(0, 4).join(' ')}`, argv, join(root, part.dir))
    }
    // tools such as shadcn add their own version ranges
    if (loadPreset(part.preset).language === 'typescript') pinDependencies(join(root, part.dir), part, answers)
  }
  if (late.some((p) => loadPreset(p.preset).language === 'typescript')) {
    await run('Install pinned versions', ['pnpm', 'install', '--no-frozen-lockfile'], root)
  }
}
