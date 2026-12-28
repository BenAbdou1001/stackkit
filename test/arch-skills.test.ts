import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { existsSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import { loadArchitecture, validateArchitecture } from '../src/arch/format.ts'
import { createFromArchitecture } from '../src/arch/project.ts'
import { addSkills, fetchPinned, fetchSkill, searchSkills, withRepos } from '../src/arch/skills.ts'
import { main } from '../src/cli.ts'
import { makeArch, pinned, tempDir, write } from './arch-fixture.ts'
import { commit } from './arch-git.ts'

process.env.STACKKIT_HOME = tempDir('home')
const base = tempDir('skills')
process.env.STACKKIT_SKILL_BASE = `file://${base}/`

const skill = '---\nname: go-pro\ndescription: Go\n---\n\n# Go\n'
const head = commit(join(base, 'owner/repo'), { 'plugin/skills/go-pro/SKILL.md': skill, LICENSE: 'MIT License\n' })
const entry = () => ({ source: 'owner/repo', name: 'go-pro', commit: head, sha256: fetchSkill('owner/repo', 'go-pro', head).sha256 })

test('a skill is fetched with its licence, and pinned to a commit', () => {
  const first = fetchSkill('owner/repo', 'go-pro')
  assert.equal(first.license, 'MIT')
  assert.equal(first.commit, head)
  assert.equal(readFileSync(join(first.dir, 'SKILL.md'), 'utf8'), skill)
  assert.ok(existsSync(join(first.dir, 'LICENSE')))
  commit(join(base, 'owner/repo'), { 'plugin/skills/go-pro/SKILL.md': `${skill}changed\n` })
  assert.equal(fetchSkill('owner/repo', 'go-pro', head).sha256, first.sha256)
  assert.notEqual(fetchSkill('owner/repo', 'go-pro').sha256, first.sha256)
})

test('a changed hash, an absent skill and a missing repository stop the run', () => {
  assert.throws(() => fetchPinned([{ source: 'owner/repo', name: 'go-pro', commit: head, sha256: '0'.repeat(64) }]), /go-pro.*differs/)
  assert.throws(() => fetchSkill('owner/repo', 'absent'), /absent/)
  assert.throws(() => fetchSkill('owner/nothing', 'go-pro'), /owner\/nothing/)
})

test('a skill with a link is refused, and one without a licence says so', () => {
  const linked = join(base, 'owner/linked')
  write(linked, 'skills/bad/SKILL.md', '---\nname: bad\n---\n')
  symlinkSync('/etc/hosts', join(linked, 'skills/bad/hosts'))
  commit(linked)
  assert.throws(() => fetchSkill('owner/linked', 'bad'), /symbolic link/)

  commit(join(base, 'owner/bare'), { 'SKILL.md': '---\nname: bare\n---\n' })
  const bare = fetchSkill('owner/bare', 'bare')
  assert.equal(bare.license, 'unknown')
  assert.ok(!existsSync(join(bare.dir, '.git')))
})

test('a created project has the skill, pinned and protected', async () => {
  const cwd = tempDir('projects')
  const arch = loadArchitecture(makeArch({ skills: [entry()] }))
  const root = await createFromArchitecture(cwd, arch, { name: 'with-skill', tools: ['claude'], git: false, install: false },
    async () => assert.fail('nothing should run'), fetchPinned(arch.skills))
  const lock = JSON.parse(readFileSync(join(root, 'skills-lock.json'), 'utf8')).skills
  assert.equal(lock['go-pro'].source, `owner/repo@${head}`)
  assert.ok(existsSync(join(root, '.claude/skills/go-pro/SKILL.md')))
  assert.ok(JSON.parse(readFileSync(join(root, '.claude/stack.json'), 'utf8')).vendoredSkills.includes('go-pro'))
  const check = spawnSync('node', ['scripts/check-ai-environment.mjs'], { cwd: root, encoding: 'utf8' })
  assert.equal(check.status, 0, check.stderr)
})

test('--arch installs the pinned skills', async (t) => {
  t.mock.method(console, 'log', () => {})
  const cwd = tempDir('projects')
  const dir = makeArch({ skills: [entry()] })
  await main(['--arch', dir, '--name', 'from-cli', '--yes', '--trust', '--no-install', '--no-git'], cwd)
  // success leaves the exit code unset
  assert.ok(!process.exitCode)
  assert.ok(existsSync(join(cwd, 'from-cli/.claude/skills/go-pro/SKILL.md')))
})

test('a pinned skill cannot take a name that is already used', () => {
  const problems = validateArchitecture(
    makeArch({ skills: [{ ...pinned, name: 'tdd' }, pinned, pinned, { ...pinned, name: 'mine' }] }, { 'skills/mine/SKILL.md': '' }),
  ).problems.join('\n')
  for (const field of ['skills[0].name', 'skills[2].name', 'skills[3].name']) assert.ok(problems.includes(`${field}:`), problems)
})

/** skills.sh on this machine. */
async function api(t: { after: (fn: () => void) => void }, answer: (query: string) => [number, object]) {
  const server = createServer((request, response) => {
    const [status, body] = answer(new URL(request.url!, 'http://x').searchParams.get('q')!)
    response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body))
  })
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  t.after(() => server.close())
  process.env.STACKKIT_SKILLS_API = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
}

const found = (source: string, skillId: string, installs: number) => ({ source, skillId, name: skillId, installs })

test('a search merges the words, drops what is not a repository and ranks by installs', async (t) => {
  await api(t, (q) => [200, { skills: q === 'go'
    ? [found('o/a', 'one', 10), found('https://elsewhere.example/x', 'far', 99)]
    : [found('o/b', 'two', 90), found('o/a', 'one', 10)] }])
  const results = await searchSkills(['go', 'testing'])
  assert.deepEqual(results.map((f) => `${f.source}@${f.name}:${f.installs}`), ['o/b@two:90', 'o/a@one:10'])
})

test('a search that fails says who did not answer', async (t) => {
  await api(t, () => [500, {}])
  await assert.rejects(searchSkills(['go']), /skills\.sh/)
})

test('a skill is added once, and never under a name already used', () => {
  const dir = makeArch()
  addSkills(dir, [pinned])
  addSkills(dir, [{ ...pinned, commit: 'c'.repeat(40) }])
  assert.deepEqual(loadArchitecture(dir).skills.map((s) => s.commit), ['c'.repeat(40)])
  assert.throws(() => addSkills(dir, [{ ...pinned, source: 'other/repo' }]), /already a skill/)
  assert.equal(loadArchitecture(dir).skills.length, 1)
  // a folder that is still being written takes skills too
  const draft = makeArch({ rules: [] })
  addSkills(draft, [pinned])
  assert.equal(JSON.parse(readFileSync(join(draft, 'architecture.json'), 'utf8')).skills.length, 1)
})

test('--arch-skills lists without adding, and --pick adds exactly what it names', async (t) => {
  const lines: string[] = []
  t.mock.method(console, 'log', (line: string) => lines.push(line))
  await api(t, () => [200, { skills: [found('owner/repo', 'go-pro', 7), found('owner/gone', 'lost', 3)] }])
  const dir = makeArch()

  await main(['--arch-skills', dir, 'go'])
  assert.ok(!process.exitCode)
  assert.match(lines.join('\n'), /owner\/repo@go-pro +7 installs, licence MIT/)
  assert.match(lines.join('\n'), /owner\/gone@lost +3 installs, unavailable/)
  assert.deepEqual(loadArchitecture(dir).skills, [])

  await main(['--arch-skills', dir, '--pick', 'owner/repo@go-pro'])
  assert.ok(!process.exitCode)
  const [added] = loadArchitecture(dir).skills
  assert.equal(`${added!.source}@${added!.name}`, 'owner/repo@go-pro')
  assert.equal(added!.sha256, fetchSkill('owner/repo', 'go-pro', added!.commit).sha256)
})

test('a stray word is refused outside --arch-skills', async (t) => {
  t.mock.method(console, 'log', () => {})
  await main(['--setup-project', 'go', '--yes'])
  assert.equal(process.exitCode, 1)
  process.exitCode = 0
})

test('several skills of one repository are read from one fetch', () => {
  const many = join(base, 'owner/many')
  commit(many, { 'one/SKILL.md': '---\nname: one\n---\n', 'two/SKILL.md': '---\nname: two\n---\n' })
  withRepos((fetch) => {
    fetch('owner/many', 'one')
    // gone from where it came: only the copy already fetched can answer
    rmSync(many, { recursive: true })
    assert.ok(existsSync(join(fetch('owner/many', 'two').dir, 'SKILL.md')))
  })
  assert.throws(() => fetchSkill('owner/many', 'two'), /owner\/many/)
})

test('a pinned skill that brings hooks or frees itself is refused', () => {
  commit(join(base, 'owner/hooked'), { 'SKILL.md': '---\nname: hooked\nhooks:\n  Stop: []\n---\n' })
  assert.throws(() => fetchSkill('owner/hooked', 'hooked'), /hooks/)
})

test('a pinned skill is held to the same known fields as a bundled one', () => {
  // YAML reads this key as "hooks", which a list of forbidden words does not
  commit(join(base, 'owner/escaped'), { 'SKILL.md': '---\nname: escaped\n"\\x68ooks":\n  Stop: []\n---\n' })
  assert.throws(() => fetchSkill('owner/escaped', 'escaped'), /may not say/)
})
