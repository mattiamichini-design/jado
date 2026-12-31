import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { setTimeout as pause } from 'node:timers/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { print, resolve } from '../../.agents/skills/jado-flow/scripts/resolve.mjs';
import { readRuns, printRuns } from './runs.mjs';

// Invented sessions around the resolver's real output, so a change to its format fails here.
const resolved = async options => print(await resolve(options));
const ship = await resolved({ route: 'R07', stage: 'ship' });
const explore = await resolved({ route: 'R07', stage: 'explore', budget: 'lean' });
const skill = name => `---\nname: ${name}\ndescription: Invented.\n---\n\n# Body\n`;
const numbered = text => text.split('\n').map((line, i) => `${i + 1}\t${line}`).join('\n');
const wrapped = output => JSON.stringify({ chunk_id: 'a1', exit_code: 0, output });
const entry = '# Use JADO\n\n## Choose the root\n';
const summary = (route, stage) => `Done.\n\nJADO run · ${route} · ${stage} · checkpoints · normal · delegations 0/4 · success`;
const time = second => `2026-03-02T10:00:${String(second).padStart(2, '0')}.000Z`;

let calls = 0;
const claude = {
  returned: (second, text, { turn = 't1', call = `call-${++calls}`, error = false } = {}) => ({ type: 'user', timestamp: time(second), cwd: '/work/harbor', promptId: turn, message: { content: [{ type: 'tool_result', tool_use_id: call, is_error: error, content: [{ type: 'text', text }] }] } }),
  loaded: (second, name) => ({ type: 'user', timestamp: time(second), promptId: 't1', message: { content: [{ type: 'text', text: `Base directory for this skill: /home/.claude/skills/${name}\n\n# Body` }] } }),
  called: (second, name, input) => ({ type: 'assistant', timestamp: time(second), message: { content: [{ type: 'tool_use', name, input }] } }),
  said: (second, text) => ({ type: 'assistant', timestamp: time(second), message: { content: [{ type: 'text', text }] } }),
};
const codex = {
  meta: (second, id, more = {}) => ({ type: 'session_meta', timestamp: time(second), payload: { id, cwd: '/work/harbor', ...more } }),
  returned: (second, text, { turn = 't1', call = `call-${++calls}` } = {}) => ({ type: 'response_item', timestamp: time(second), payload: { type: 'custom_tool_call_output', call_id: call, output: [{ type: 'input_text', text }], internal_chat_message_metadata_passthrough: { turn_id: turn } } }),
  said: (second, text) => ({ type: 'response_item', timestamp: time(second), payload: { type: 'message', role: 'assistant', content: [{ type: 'output_text', text }] } }),
};
const uuid = digit => `${digit}0000000-0000-7000-8000-000000000000`;
const spawn = (parent, profile) => ({ source: { subagent: { thread_spawn: { parent_thread_id: uuid(parent), agent_role: profile } } } });
const claudeFile = name => `.claude/projects/harbor/${name}.jsonl`;
const codexFile = digit => `.codex/sessions/2026/03/02/rollout-2026-03-02T10-00-00-${uuid(digit)}.jsonl`;

async function report(t, files, since = '2026-03-01T00:00:00.000Z') {
  const userRoot = await mkdtemp(path.join(tmpdir(), 'jado-runs-'));
  t.after(() => rm(userRoot, { recursive: true, force: true }));
  for (const [name, content] of Object.entries(files)) {
    const file = path.join(userRoot, name);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, Array.isArray(content) ? content.map(l => typeof l === 'string' ? l : JSON.stringify(l)).join('\n') : JSON.stringify(content));
    await pause(10); // Linux gives files written together the same creation time.
  }
  return readRuns({ since, userRoot });
}
const opened = run => run.procedures.filter(p => p.opened).map(p => p.skill).sort();
const missed = run => run.procedures.filter(p => p.guarded && !p.opened).map(p => p.skill).sort();

test('a procedure is opened when its text comes back, not when it is named', async t => {
  const { runs, procedures } = await report(t, {
    [claudeFile('s1')]: [
      claude.returned(0, numbered(ship)),
      claude.called(1, 'Bash', { command: 'cat .agents/skills/jado-path-diff/SKILL.md' }),
      claude.called(1, 'Skill', { skill: 'jado-path-diff' }),
      claude.returned(1, 'Unknown skill: jado-path-diff', { error: true }),
      claude.returned(2, '3:name: jado-path-diff\n---\nname: jado-path-diff\ndescription: Head only.\n---\nname: jado-ui-builder\ndescription: Head only.\n'),
      claude.returned(2, numbered(skill('jado-path-diff')).split('\n').slice(0, 5).join('\n')),
      claude.returned(2, ['a', 'b'].map(file => `${file}/SKILL.md\n${skill('jado-ui-builder').split('\n').slice(0, 5).join('\n')}`).join('\n')),
      claude.returned(3, numbered(skill('jado-ux-architect'))),
      claude.returned(3, numbered(skill('jado-researcher')).replaceAll('\t', '→')),
      claude.returned(4, `{"cut": tru${skill('jado-visual-designer')}${skill('jado-evidence-contract')}`),
      claude.loaded(5, 'jado-content-designer'),
    ],
    [codexFile(1)]: [codex.meta(0, uuid(1)), codex.returned(1, wrapped(ship)), codex.returned(2, wrapped(skill('jado-path-diff')))],
  });
  const [inClaude, inCodex] = ['claude', 'codex'].map(tool => runs.find(r => r.tool === tool));
  assert.deepEqual({ ...inClaude, procedures: 0 }, { date: time(0), tool: 'claude', project: 'harbor', session: 's1', route: 'R07', stage: 'ship', involvement: 'checkpoints', budget: 'normal', summary: false, procedures: 0 });
  assert.deepEqual(opened(inClaude), ['jado-content-designer', 'jado-evidence-contract', 'jado-researcher', 'jado-ux-architect', 'jado-visual-designer']);
  assert.deepEqual(missed(inClaude), ['jado-path-diff', 'jado-visual-reviewer']);
  assert.deepEqual(opened(inCodex), ['jado-path-diff']);
  assert.deepEqual(procedures.find(p => p.skill === 'jado-path-diff'), { skill: 'jado-path-diff', runs: 2, opened: 1, guardedRuns: 2, guardedOpened: 1 });
});

test('a route and a procedure returned by one command keep their order', async t => {
  const lines = tool => [tool.returned(1, explore), tool.returned(2, `${ship}\n${skill('jado-path-diff')}`, { turn: 't2' }), tool.returned(3, `${skill('jado-ui-builder')}\n${explore}`, { turn: 't3' })];
  const { runs } = await report(t, { [claudeFile('s1')]: lines(claude), [codexFile(1)]: [codex.meta(0, uuid(1)), ...lines(codex)] });
  for (const tool of ['claude', 'codex']) assert.deepEqual(runs.filter(r => r.tool === tool).map(opened), [[], ['jado-path-diff', 'jado-ui-builder'], ['jado-path-diff', 'jado-ui-builder']]);
});

test('an upstream procedure counts under the name its route uses', async t => {
  const research = await resolved({ route: 'visual-research', stage: 'explore' });
  const { runs } = await report(t, {
    [codexFile(1)]: [codex.meta(0, uuid(1)), codex.returned(1, research), codex.returned(2, skill('search'))],
    [claudeFile('s1')]: [claude.returned(0, research), claude.loaded(1, 'search')],
  });
  assert.deepEqual(runs.map(opened), [['mobbin-search'], ['mobbin-search']]);
});

test('a run ends at its summary line or when a later message resolves a route', async t => {
  const { runs } = await report(t, {
    [claudeFile('s1')]: [
      claude.returned(0, explore), claude.returned(1, explore), claude.said(2, summary('R07', 'explore')), claude.returned(3, skill('jado-ux-architect')),
      claude.returned(4, ship, { turn: 't2' }), claude.said(5, `The reviewer ends with ${summary('R07', 'ship').split('\n').at(-1)}`), claude.said(5, summary('R07', 'ship').replace('JADO run', '> JADO run')), claude.said(5, 'JADO run · R07 · ship · checkpoints · normal · example only'), claude.said(5, summary('R07', 'ship').replace('success', '<success|partial|blocked|failed>')), claude.returned(6, summary('R07', 'ship')),
      claude.returned(7, ship, { turn: 't3' }), claude.returned(8, skill('jado-path-diff'), { turn: 't3' }),
    ],
  });
  assert.deepEqual(runs.map(r => [r.date, r.stage, r.summary, opened(r)]), [
    [time(0), 'explore', true, []],
    [time(4), 'ship', false, ['jado-ux-architect']],
    [time(7), 'ship', false, ['jado-path-diff', 'jado-ux-architect']],
  ]);
});

test('delegates read for the run that is open at that moment, unless they resolve their own route', async t => {
  const agent = (id, lines, agentType) => ({ [claudeFile(`s1/subagents/agent-${id}`)]: lines, [`.claude/projects/harbor/s1/subagents/agent-${id}.meta.json`]: { agentType } });
  const { runs } = await report(t, {
    [claudeFile('s1')]: [claude.returned(0, ship), claude.said(9, summary('R07', 'ship')), claude.returned(10, ship, { turn: 't2' })],
    ...agent('a', [claude.returned(1, 'Reviewed.')], 'jado-agent-visual-reviewer'),
    ...agent('b', [claude.returned(2, explore), claude.returned(3, skill('jado-path-diff'))], 'general-purpose'),
    ...agent('d', [claude.returned(1, 'Started on jado work.'), claude.returned(12, skill('jado-content-designer'))], 'general-purpose'),
    ...agent('c', [claude.returned(11, skill('jado-ui-builder'))], 'jado-agent-frontend'),
    [codexFile(1)]: [codex.meta(20, uuid(1)), codex.returned(21, ship)],
    [codexFile(2)]: [codex.meta(22, uuid(2), spawn(1, 'explorer')), codex.returned(23, 'Looked around.')],
    [codexFile(3)]: [codex.meta(24, uuid(3), spawn(2, 'jado-agent-visual-reviewer'))],
  });
  assert.deepEqual(runs.map(r => [r.session.slice(-36), r.stage, opened(r)]), [
    ['s1', 'ship', ['jado-visual-reviewer']],
    ['agent-b', 'explore', ['jado-path-diff']],
    ['s1', 'ship', ['jado-content-designer', 'jado-ui-builder']],
    [uuid(1), 'ship', ['jado-visual-reviewer']],
  ]);
});

test('copied history is counted once and a fork keeps its own runs', async t => {
  const copied = [claude.returned(0, entry), claude.returned(1, explore)];
  const { runs, entryWithoutRoute } = await report(t, {
    [claudeFile('z-origin')]: [...copied, claude.said(2, summary('R07', 'explore'))],
    [claudeFile('a-fork')]: [...copied, claude.returned(3, skill('jado-path-diff'))],
    [claudeFile('b-fork')]: [...copied, claude.returned(5, ship, { turn: 't2' })],
    [claudeFile('s3')]: [claude.returned(1, explore)],
    [codexFile(1)]: [codex.meta(10, uuid(1)), codex.returned(11, ship)],
    // The origin of this fork is older than the report and was not read.
    [codexFile(2)]: [codex.meta(20, uuid(2), { forked_from_id: uuid(3) }), codex.returned(20, entry), codex.returned(20, ship), codex.returned(25, explore, { turn: 't2' }), codex.returned(26, skill('jado-path-diff'), { turn: 't2' })],
  });
  assert.deepEqual(runs.map(r => `${r.session.slice(-8)} ${r.stage} ${r.date}`).sort(), [`00000000 explore ${time(25)}`, `00000000 ship ${time(11)}`, `b-fork ship ${time(5)}`, `s3 explore ${time(1)}`, `z-origin explore ${time(1)}`]);
  assert.deepEqual(runs.filter(r => r.session === 'z-origin').map(r => [r.summary, opened(r)]), [[true, []]]);
  assert.equal(entryWithoutRoute.sessions, 0);
  assert.deepEqual(runs.filter(r => r.tool === 'codex').map(missed), [['jado-path-diff', 'jado-visual-reviewer'], []]);
});

test('sessions that read an entry and resolved nothing are counted apart', async t => {
  const { runs, entryWithoutRoute } = await report(t, {
    [codexFile(1)]: [codex.meta(0, uuid(1)), codex.returned(1, entry)],
    [codexFile(2)]: [codex.meta(0, uuid(2)), codex.returned(1, entry + skill('jado-path-diff'))],
    [codexFile(3)]: [codex.meta(0, uuid(3)), codex.returned(1, 'A calculation fix, no design work.')],
    [claudeFile('s1')]: [claude.returned(1, numbered('# Use JADO in this project\n\nRead the method.'))],
  });
  assert.deepEqual([runs.length, entryWithoutRoute], [0, { sessions: 3, openedDirectSkill: 1 }]);
});

test('an incomplete list of steps is unknown, never skipped', async t => {
  const at = ship.indexOf('    {"id":"flow"'), end = ship.indexOf('\n', at);
  assert.ok(at > 0);
  const result = await report(t, {
    [codexFile(1)]: [codex.meta(0, uuid(1)), codex.returned(1, ship.slice(0, at))],
    [codexFile(2)]: [codex.meta(0, uuid(2)), codex.returned(1, `${ship.slice(0, at)}… tokens truncated …${ship.slice(end)}`)],
    [codexFile(3)]: [codex.meta(0, uuid(3)), codex.returned(1, ship), codex.returned(2, ship.slice(0, at))],
    [codexFile(4)]: [codex.meta(0, uuid(4)), codex.returned(1, ship.replace('.agents/skills/jado-path-diff/SKILL.md', 'a/private client notes/x'))],
  });
  assert.deepEqual(result.runs.map(r => r.procedures === null).sort(), [false, true, true, true]);
  assert.doesNotMatch(JSON.stringify(result), /private/);
  assert.equal(result.procedures[0].runs, 1);
  assert.match(printRuns(result), /R07 ship +checkpoints normal +unknown/);
});

test('the report holds nothing else from a transcript', async t => {
  const secret = 'private client notes';
  const result = await report(t, { [claudeFile('s1')]: [claude.returned(0, `${secret}\n${ship}\n    {"id":42,"read":"a/${secret}/x"}\n`), claude.returned(1, `{\n  "announce": "JADO · ${secret} explore · autopilot · lean"\n}`), claude.said(2, `${secret} about jado`)] });
  assert.equal(result.runs.length, 1);
  assert.doesNotMatch(JSON.stringify(result) + printRuns(result), new RegExp(secret));
});

test('long lines, broken lines and older runs do not hide the others', async t => {
  const old = { ...claude.returned(0, explore), timestamp: '2026-02-01T10:00:00.000Z' };
  const { runs } = await report(t, { [claudeFile('s1')]: [old, claude.returned(1, 'x'.repeat(9 << 20)), '{"type":"user","jado', claude.returned(2, `${'y'.repeat(5 << 20)}\n${ship}`, { turn: 't2' }), claude.returned(3, skill('jado-path-diff'))] });
  assert.deepEqual(runs.map(r => [r.stage, opened(r)]), [['ship', ['jado-path-diff']]]);
});

test('a transcript folder that cannot be read stops the report', async t => {
  await assert.rejects(report(t, { '.claude/projects': 'a file' }), { code: 'ENOTDIR' });
});
