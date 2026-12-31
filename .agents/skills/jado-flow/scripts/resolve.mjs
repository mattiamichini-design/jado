#!/usr/bin/env node
// Without --route, list the routes. With one, resolve the three dials and print the run: limits, steps and what to read.
// Self-contained: it runs from any installed copy, with the JADO root four levels up.
import { readFile, realpath } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const usage = 'resolve.mjs --route <id> [--stage explore|refine|ship] [--involvement autopilot|checkpoints|pair] [--budget lean|normal|deep] [--mode solo|macro|specialists] [--project <product root>] [--root <JADO root>]';

// One literal shell word: a path can hold spaces, dollar signs and quotes.
export const quote = value => `'${value.replaceAll("'", "'\\''")}'`;

async function load(options) {
  const root = path.resolve(options.root ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../..'));
  return { root, index: JSON.parse(await readFile(path.join(root, 'jado/runtime/index.json'), 'utf8')) };
}

export async function routes(options = {}) {
  const { root, index } = await load(options);
  const stages = Object.fromEntries(Object.entries(index.policy.dials.stage.values).map(([id, { inferFrom }]) => [id, inferFrom]));
  // First, because an agent that stops at the list has no steps and no limits.
  const next = `This is only the list. Pick the smallest route that fits and resolve it before the work, adding --stage when the request states or implies one, and --involvement, --budget or --mode when it states them: node ${quote(fileURLToPath(import.meta.url))} --route <id> --project '<product root>'${options.root ? ` --root ${quote(root)}` : ''}`;
  return { next, jadoRoot: root, methodRevision: index.methodRevision, inferStageFrom: stages, routes: index.routes.map(({ id, stages, summary }) => ({ id, stages: stages ?? 'any', summary })) };
}

const active = (edge, stage) => !edge.stages || edge.stages.includes(stage);

// The steps the stage can reach from the entry. Branches and loops stay as labelled exits: the coordinator chooses, the script does not.
function stepsAt(packet, stage, inherited) {
  const { workflow, guards } = packet;
  const nodes = new Map(workflow.nodes.map(n => [n.id, n]));
  const seen = new Set([workflow.entry]);
  for (const id of seen) for (const e of workflow.edges) if (e.from === id && active(e, stage)) seen.add(e.to);
  return [...seen].map(id => {
    const { kind, label, detail, ref } = nodes.get(id);
    const guard = guards?.required.find(r => r.id === id && (!r.requiredAt || r.requiredAt.includes(stage)));
    return {
      id, kind, label, ...(detail ? { detail } : {}),
      ...(kind === 'skill' ? { read: packet.skills.find(s => s.id === ref).path } : {}),
      ...(kind === 'tool' ? { tool: ref } : {}),
      // A subroute has its own limits: it is resolved again with the same dials.
      ...(kind === 'subflow' ? { resolve: `--route ${ref} ${inherited}` } : {}),
      ...(guard ? { requiredBefore: [...(guard.precedes ?? []), ...(guard.before ?? guards.completionNodes)] } : {}),
      ...(guards?.independentNodes?.includes(id) ? { independent: true } : {}),
      ...(guards?.checkpointNodes?.includes(id) ? { exit: 'checkpoint' } : guards?.completionNodes.includes(id) ? { exit: 'delivery' } : {}),
      next: workflow.edges.filter(e => e.from === id && active(e, stage)).map(e => e.label ? `${e.to}: ${e.label}` : e.to),
    };
  });
}

export async function resolve(options) {
  const { root, index } = await load(options);
  const { dials, rules, executionModes } = index.policy;
  const route = index.routes.find(r => r.id === options.route);
  if (!route) throw new Error(`Unknown route: ${options.route}. Routes: ${index.routes.map(r => r.id).join(', ')}`);
  const packet = JSON.parse(await readFile(path.join(root, route.packet), 'utf8'));

  // Request or checkpoint > project "JADO defaults:" line > policy default.
  const projectDefaults = {};
  if (options.project) {
    for (const name of ['AGENTS.md', 'CLAUDE.md']) {
      const text = await readFile(path.join(options.project, name), 'utf8').catch(() => '');
      const line = text.match(/^JADO defaults:(.*)$/m)?.[1] ?? '';
      for (const [, key, value] of line.matchAll(/(\w+)=(\w+)/g)) projectDefaults[key] ??= { value, source: name };
    }
  }
  const resolved = {};
  for (const key of ['stage', 'involvement', 'budget']) {
    const pick = options[key] ? { value: options[key], source: 'request' } : projectDefaults[key] ?? { value: dials[key].default, source: 'policy default' };
    if (!dials[key].values[pick.value]) throw new Error(`Invalid ${key} "${pick.value}" from ${pick.source}. Values: ${Object.keys(dials[key].values).join(', ')}`);
    resolved[key] = pick;
  }
  const stageId = resolved.stage.value;
  if (route.stages && !route.stages.includes(stageId)) throw new Error(`${route.id} does not support ${stageId}. Supported: ${route.stages.join(', ')}. Choose a route for this stage.`);

  const stage = dials.stage.values[stageId];
  const budget = dials.budget.values[resolved.budget.value];
  const cap = packet.workflow.budget ?? {};
  const limit = key => Math.min(budget[key], cap[key] ?? budget[key]);
  const mode = options.mode ?? budget.mode;
  if (!executionModes.modes.includes(mode)) throw new Error(`Invalid mode "${mode}". Values: ${executionModes.modes.join(', ')}`);
  // Independent nodes also cover separate authors, such as council proposals; only a read-only profile makes one a reviewer.
  const independentNodes = packet.guards?.independentNodes ?? [];
  const isReviewer = id => {
    const { ref } = packet.workflow.nodes.find(n => n.id === id);
    return packet.profiles.some(p => p.sandbox === 'read-only' && (p.id === ref || p.roles?.includes(ref)));
  };
  const reviewRequired = stage.independentReview === 'required' || (stage.independentReview !== 'none' && resolved.budget.value !== 'lean');
  const independentReview = !independentNodes.some(isReviewer) ? 'none in this route' : reviewRequired ? 'required' : 'skipped at this stage and budget';
  const tier = budget.modelTier;
  const flow = path.join(root, '.agents/skills/jado-flow');
  return {
    announce: `JADO · ${route.id} ${stageId} · ${resolved.involvement.value} · ${resolved.budget.value}`,
    jadoRoot: root,
    methodRevision: index.methodRevision,
    route: { id: route.id, summary: route.summary, notes: packet.workflow.notes, packet: route.packet },
    dials: resolved,
    limits: {
      variants: stage.variants,
      fidelity: stage.fidelity,
      selfCheck: stage.selfCheck,
      maxFixPasses: Math.min(stage.maxFixPasses, cap.fixPasses ?? stage.maxFixPasses),
      independentReview,
      independentNodes,
      evidence: stage.evidence,
      newDelegations: limit('newDelegations'),
      concurrent: limit('concurrent'),
      repairBatches: limit('repairBatches'),
      mode,
      modelTier: { tier, ...dials.budget.modelTiers[tier] },
      ...(budget.note ? { note: budget.note } : {}),
    },
    involvement: dials.involvement.values[resolved.involvement.value],
    rules,
    steps: stepsAt(packet, stageId, [...Object.entries(resolved).map(([key, { value }]) => `--${key} ${value}`), ...(options.mode ? [`--mode ${mode}`] : [])].join(' ')),
    read: { coordinate: path.join(flow, 'SKILL.md'), contract: path.join(flow, 'CONTRACT-FORMAT.md'), delivery: path.join(flow, 'DELIVERY-FORMAT.md') },
  };
}

// One line per step keeps the output shorter than the files it replaces.
export function print({ steps, ...run }) {
  const head = JSON.stringify(run, null, 2);
  return steps ? `${head.slice(0, -2)},\n  "steps": [\n${steps.map(s => `    ${JSON.stringify(s)}`).join(',\n')}\n  ]\n}` : head;
}

// Installed skill folders are symlinks, so compare real paths.
if (process.argv[1] && await realpath(process.argv[1]).catch(() => '') === await realpath(fileURLToPath(import.meta.url))) {
  try {
    const { values } = parseArgs({ options: Object.fromEntries(['route', 'stage', 'involvement', 'budget', 'mode', 'project', 'root'].map(k => [k, { type: 'string' }])) });
    console.log(print(values.route ? await resolve(values) : await routes(values)));
  } catch (error) { console.error(`${error.message}\nUsage: ${usage}`); process.exitCode = 1; }
}
