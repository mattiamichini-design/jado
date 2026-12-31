// Report past runs from the transcripts Claude Code and Codex already keep. Read-only: agents log nothing, so a run cannot forget to.
import { createReadStream } from 'node:fs';
import { readFile, readdir, stat } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import path from 'node:path';
import { sourceRoot } from './install.mjs';
import { locations } from './setup.mjs';

const usage = `Usage: npm run jado -- runs [--since YYYY-MM-DD] [--json] [--user-root DIR]

Read the Claude Code and Codex transcripts on this computer and list the JADO routes resolved in them, by default in the last 14 days.
The report names project folders: keep it out of public places.`;

const texts = value => typeof value === 'string' ? [value] : Array.isArray(value) ? value.flatMap(v => texts(v?.text)) : [];

// Each adapter turns one transcript line into { turn, call, returned, said }: what a tool returned and what the agent told its reader.
const adapters = {
  claude: {
    folder: at => path.join(at['claude-code'], 'projects'),
    // The parent is the folder name; the profile sits in a file beside the transcript.
    async delegate(file) {
      const parent = file.match(/([^/\\]+)[/\\]subagents[/\\][^/\\]+$/)?.[1];
      if (!parent) return {};
      const meta = await readFile(file.replace(/\.jsonl$/, '.meta.json'), 'utf8').then(JSON.parse).catch(() => ({}));
      return { parent, profile: meta.agentType };
    },
    read({ type, promptId, cwd, message }) {
      const blocks = [message?.content].flat().filter(b => b && typeof b === 'object');
      const results = type === 'user' ? blocks.filter(b => b.type === 'tool_result') : [];
      return {
        cwd, turn: promptId, call: results[0]?.tool_use_id,
        // A loaded skill arrives as a message of its own, after the call that asked for it.
        returned: [...results.flatMap(b => texts(b.content)), ...(type === 'user' ? blocks.flatMap(b => texts(b.text)).filter(t => t.startsWith(loadedSkill)) : [])],
        said: type === 'assistant' ? blocks.flatMap(b => [...texts(b.text), ...(b.name === 'SubagentHandback' ? texts(b.input?.message) : [])]) : [],
      };
    },
  },
  codex: {
    folder: at => path.join(at.codex, 'sessions'),
    delegate: async () => ({}),
    read({ type, payload = {} }) {
      const item = type === 'response_item', { parent_thread_id: parent, agent_role: profile } = type === 'session_meta' && payload.source?.subagent?.thread_spawn || {};
      return {
        cwd: payload.cwd, parent, profile, forked: Boolean(payload.forked_from_id), turn: payload.internal_chat_message_metadata_passthrough?.turn_id, call: payload.call_id,
        returned: item && /_output$/.test(payload.type) ? texts(payload.output).map(unwrapped) : [],
        said: item && payload.role === 'assistant' ? texts(payload.content) : [],
      };
    },
  },
};
const loadedSkill = 'Base directory for this skill: ';
// Codex can return a command's result as one line of JSON, with the text in its output.
const unwrapped = text => text.replace(/^\{"chunk_id":.*\}$/gm, line => { try { return JSON.parse(line).output; } catch { return line; } });

// Transcripts hold screenshots, so lines can be huge: only the first one and those that can carry evidence are parsed.
const evidence = ['jado', 'JADO', 'description: ', loadedSkill];
async function* lines(file) {
  let rest = [], first = true;
  const parse = pieces => {
    const line = Buffer.concat(pieces);
    if (!first && !evidence.some(e => line.includes(e))) return [];
    first = false;
    try { return [JSON.parse(line.toString('utf8'))]; } catch { return []; }
  };
  for await (const chunk of createReadStream(file, { highWaterMark: 1 << 22 })) {
    let from = 0;
    for (let to; (to = chunk.indexOf(10, from)) >= 0; from = to + 1) { yield* parse([...rest, chunk.subarray(from, to)]); rest = []; }
    rest.push(chunk.subarray(from));
  }
  yield* parse(rest);
}

// The resolver prints one JSON object. When part of it is missing, or it predates the list of steps, the procedures are unknown.
function resolutions(text) {
  return [...text.matchAll(/^\{\n {2}"announce": "JADO · ([\w-]+) (explore|refine|ship) · (autopilot|checkpoints|pair) · (lean|normal|deep)"/gm)].map(({ index, 1: route, 2: stage, 3: involvement, 4: budget }) => {
    let procedures = {};
    try {
      for (const { read, requiredBefore } of JSON.parse(text.slice(index, text.indexOf('\n}', index) + 2)).steps) if (read) procedures[read.match(/\/([\w-]+)\/SKILL\.md$/)[1]] ||= Boolean(requiredBefore);
    } catch { procedures = {}; }
    return { kind: 'run', index, route, stage, involvement, budget, procedures: Object.keys(procedures).length ? procedures : null };
  });
}

// A skill counts as read when its frontmatter came back with the body's heading after it. A search that prints only names does not. The first dashes can follow the cut end of another file.
const frontmatter = /---[ \t]*\n(?:(?!---).*\n)*?name: ([\w-]+)[ \t]*\n(?:(?!---).*\n)*---[ \t]*\n(?:[ \t]*\n)*#/g;
const entry = /^# Use JADO(?: in this project)?[ \t]*$/m;
const summary = /^[*_`]*JADO run · ([\w-]+) · (explore|refine|ship) · (?:autopilot|checkpoints|pair) · (?:lean|normal|deep) · .*· (?:success|partial|blocked|failed)\W*$/gm;
const withoutLineNumbers = text => text.replace(/\r/g, '').replace(/^[ \t]*\d+[\t→]/gm, '');

async function readSession(tool, file, canonical) {
  const session = { tool, id: path.basename(file, '.jsonl'), start: '', project: '', events: [], ...await adapters[tool].delegate(file) };
  for await (const line of lines(file)) {
    const { cwd, parent, profile, forked, turn, call, returned, said } = adapters[tool].read(line);
    session.start ||= line.timestamp ?? '';
    session.project ||= cwd ? path.basename(cwd) : '';
    session.parent ??= parent;
    session.profile ??= profile;
    session.forked ??= forked;
    // Codex writes a fork's copied history in its first instant, under new timestamps.
    const inherited = Boolean(session.forked) && Date.parse(line.timestamp) - Date.parse(session.start) < 1000;
    const add = event => session.events.push({ ...event, date: line.timestamp, turn, call, inherited });
    // Claude Code saves a long output to a file, and the agent reads it back with line numbers.
    for (const text of returned.map(withoutLineNumbers)) {
      if (entry.test(text)) add({ kind: 'entry' });
      if (text.startsWith(loadedSkill)) add({ kind: 'read', skill: canonical(path.basename(text.slice(loadedSkill.length).split('\n')[0].trim())) });
      const reads = [...text.matchAll(frontmatter)].map(({ index, 1: name }) => ({ kind: 'read', index, skill: canonical(name) }));
      for (const event of [...reads, ...resolutions(text)].sort((a, b) => a.index - b.index)) add(event);
    }
    for (const text of said) for (const [, route, stage] of text.matchAll(summary)) add({ kind: 'summary', route, stage });
  }
  // A reviewer's profile holds its procedure, so running jado-agent-x is reading jado-x.
  if (/^jado-agent-/.test(session.profile ?? '')) session.events.unshift({ kind: 'read', skill: session.profile.replace('jado-agent-', 'jado-'), date: session.start });
  return session;
}

// A run starts when its route is resolved and ends at its summary line, or when a later message resolves a route. What the session read or inherited before still counts: it is in the context.
function runsOf(session) {
  const read = new Set(), runs = [];
  let open = [];
  for (const event of session.events) {
    if (event.kind === 'read') { read.add(event.skill); for (const run of open) run.opened.add(event.skill); }
    if (event.inherited) continue;
    if (event.kind === 'summary') open = open.filter(run => run.route !== event.route || run.stage !== event.stage || !Object.assign(run, { summary: true, end: event.date }));
    if (event.kind !== 'run') continue;
    const { kind, call, inherited, ...resolution } = event;
    for (const run of open) if (run.turn !== event.turn) run.end = event.date;
    open = open.filter(run => run.turn === event.turn);
    const same = open.find(run => run.route === event.route && run.stage === event.stage);
    if (same) Object.assign(same, resolution, { date: same.date, procedures: event.procedures ?? same.procedures });
    else { const run = { ...resolution, tool: session.tool, project: session.project, session: session.id, summary: false, opened: new Set(read) }; runs.push(run); open.push(run); }
  }
  return runs;
}

export async function readRuns({ since, userRoot } = {}) {
  const at = locations(userRoot);
  const lock = JSON.parse(await readFile(path.join(sourceRoot, 'jado/skill-lock.json'), 'utf8')).skills;
  const ids = Object.fromEntries(Object.entries(lock).map(([id, { skillPath }]) => [path.basename(path.dirname(skillPath)), id]));
  const canonical = name => ids[name] ?? name;
  const files = [];
  for (const [tool, { folder }] of Object.entries(adapters)) {
    const names = await readdir(folder(at), { recursive: true }).catch(error => { if (error.code !== 'ENOENT') throw error; return []; });
    for (const name of names.filter(n => n.endsWith('.jsonl'))) {
      const file = path.join(folder(at), name);
      const { mtime, birthtimeMs } = await stat(file);
      if (mtime.toISOString() >= since) files.push([tool, file, birthtimeMs]);
    }
  }
  const sessions = [];
  const queue = files.values();
  await Promise.all(Array.from({ length: 4 }, async () => { for (const [tool, file, created] of queue) sessions.push({ ...await readSession(tool, file, canonical), created }); }));
  sessions.sort((a, b) => a.start.localeCompare(b.start) || a.created - b.created);

  // A Claude Code fork repeats the calls of its origin, which was created first. Each call belongs to one session.
  const seen = new Set();
  for (const session of sessions) {
    for (const event of session.events) event.inherited ||= seen.has(event.call);
    for (const { call } of session.events) if (call) seen.add(call);
    session.runs = runsOf(session);
  }
  // A delegate that resolved no route reads for the run that is open, up the chain, at that moment.
  const byId = new Map(sessions.map(s => [s.tool === 'codex' ? s.id.slice(-36) : s.id, s]));
  for (const session of sessions) {
    if (session.runs.length) continue;
    let above = byId.get(session.parent);
    for (const passed = new Set(); above && !above.runs.length && !passed.has(above); above = byId.get(above.parent)) passed.add(above);
    session.served = above?.runs.length > 0;
    for (const { kind, skill, date, inherited } of session.events) if (kind === 'read' && !inherited) for (const run of above?.runs ?? []) if (run.date <= date && !(run.end < date)) run.opened.add(skill);
  }

  const runs = sessions.flatMap(s => s.runs).filter(run => run.date >= since).sort((a, b) => a.date.localeCompare(b.date))
    .map(({ date, tool, project, session, route, stage, involvement, budget, summary, opened, procedures }) => ({
      date, tool, project, session, route, stage, involvement, budget, summary,
      procedures: procedures && Object.entries(procedures).map(([skill, guarded]) => ({ skill, guarded, opened: opened.has(skill) })),
    }));
  const procedures = {};
  for (const { skill, opened, guarded } of runs.flatMap(r => r.procedures ?? [])) {
    const row = procedures[skill] ??= { skill, runs: 0, opened: 0, guardedRuns: 0, guardedOpened: 0 };
    row.runs++; row.opened += opened;
    if (guarded) { row.guardedRuns++; row.guardedOpened += opened; }
  }
  const unresolved = sessions.filter(s => !s.runs.length && !s.served && s.events.some(e => e.kind === 'entry' && !e.inherited && e.date >= since));
  const direct = unresolved.filter(s => s.events.some(e => e.kind === 'read' && ['ask-jado', 'jado-path-diff'].includes(e.skill)));
  return {
    since, runs,
    procedures: Object.values(procedures).sort((a, b) => (b.guardedRuns - b.guardedOpened) - (a.guardedRuns - a.guardedOpened) || a.opened / a.runs - b.opened / b.runs),
    entryWithoutRoute: { sessions: unresolved.length, openedDirectSkill: direct.length },
  };
}

const table = rows => rows.map(row => row.map((cell, i) => i === row.length - 1 ? cell : cell.padEnd(Math.max(...rows.map(r => r[i].length)))).join('  ')).join('\n');

export function printRuns({ since, runs, procedures, entryWithoutRoute: { sessions, openedDirectSkill } }) {
  const head = `JADO since ${since.slice(0, 10)}, from the Claude Code and Codex transcripts on this computer\n\nRoutes resolved: ${runs.length}\nSessions that read the entry and resolved no route: ${sessions}, of which ${openedDirectSkill} opened ask-jado or jado-path-diff, which need none`;
  if (!runs.length) return head;
  const rows = runs.map(r => [r.date.slice(0, 10), r.tool, r.project, `${r.route} ${r.stage}`, `${r.involvement} ${r.budget}`, r.procedures ? `${r.procedures.filter(p => p.opened).length}/${r.procedures.length}` : 'unknown', r.summary ? 'yes' : 'no', r.procedures?.filter(p => p.guarded && !p.opened).map(p => p.skill).join(', ') || '-']);
  return `${head}\n\n${table([['date', 'tool', 'project', 'route', 'dials', 'opened', 'summary line', 'guarded, not opened'], ...rows])}\n\n${table([['procedure', 'opened', 'when guarded'], ...procedures.map(p => [p.skill, `${p.opened}/${p.runs}`, p.guardedRuns ? `${p.guardedOpened}/${p.guardedRuns}` : '-'])])}\n\nOpened: the procedure's text reached the session or one of its delegates by the end of the run. It does not prove that the step was done.\nGuarded: the route asks for the step before at least one of its deliveries. A run that took another branch did not need it, and one still at work may open it later.\nUnknown: the transcript holds no complete list of steps, so the second table leaves the run out.`;
}

export async function runRuns(args) {
  const { values } = parseArgs({ args, options: { since: { type: 'string' }, json: { type: 'boolean' }, 'user-root': { type: 'string' }, help: { type: 'boolean', short: 'h' } } });
  if (values.help) { console.log(usage); return; }
  const since = new Date(values.since ?? Date.now() - 14 * 864e5);
  if (Number.isNaN(since.getTime())) throw new Error(`Invalid date: ${values.since}\n${usage}`);
  const report = await readRuns({ since: since.toISOString(), userRoot: values['user-root'] });
  console.log(values.json ? JSON.stringify(report, null, 2) : printRuns(report));
}
