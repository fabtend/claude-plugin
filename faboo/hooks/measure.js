// The counting behind the plugin's hooks (ADR 0136). It is given what the session did and answers what to send, and it
// reaches nothing outside itself. Its state is plain data, since it is kept between a session's processes: numbers,
// times, ids, and the names of steps, parts, models and tools. No prompt, answer, tool input or output is ever put in it.
//
// A session has at most one run it works now (`now`). Work is added to a tally, one for each step and round of each
// run for the main agent, and one for each sub-agent. Work while no step is open waits in the run's `loose` tally: the
// next report that closes a step nobody had started takes it, and otherwise it is work of no step.
//
// What is sent are running totals, and Faboo keeps the last of each under the session's id: one that started again
// from zero would replace the real one. So a run that is over stays over (`over` holds its id alone), and a session
// that may have sent totals it no longer has (`isWhole` is false) measures only the runs it starts from then on.

export const TOOLS = 32;
export const ENTRIES = 64;
export const WAITS = 64;
export const TRIES = 3;
export const KEPT_MS = 30 * 24 * 60 * 60 * 1000;
const GAP_MS = 60 * 1000;
const LOOSE = "-";

const ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const RUN = /^[0-7][0-9A-HJKMNP-TV-Z]{25}$/;
const MODEL = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/;
const TOOL = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,255}$/;
// Hearing these two would keep Claude Code from moving a slow one to the background, so only their calls are counted.
const UNHEARD = ["WebSearch", "WebFetch"];

export const newState = (at, isWhole) => ({
  v: 2,
  at,
  isWhole,
  now: null,
  runs: {},
  over: [],
  agents: {},
  calls: {},
  wait: null,
  asking: [],
});
export const isState = (value) =>
  value !== null && typeof value === "object" && value.v === 2 && typeof value.runs === "object";

const isCount = (n) => Number.isSafeInteger(n) && n >= 0;
const newTally = () => ({
  models: {},
  calls: 0,
  failures: 0,
  ms: 0,
  // How many of the calls ended in our hearing: the failures and the time are known once all of them did.
  heard: 0,
  tools: {},
  from: null,
  to: null,
  waits: [],
  rev: 0,
  sent: 0,
});
const keyOf = (step, round) => `${step}#${round}`;

// ---- what a Faboo tool answered

// Which of Faboo's tools a call is of, and the server it goes to as Claude Code spells it; null for any other.
export function faboosTool(tool) {
  const found = /^mcp__(.+)__(start_run|get_run|report_step|decide)$/.exec(String(tool));
  return found === null ? null : { server: found[1], name: found[2] };
}
export const isRunId = (run) => typeof run === "string" && RUN.test(run);

// Where a run is, from an answer's text: null when it isn't an answer of Faboo's about a run a session works.
export function answered(text) {
  let said;
  try {
    said = JSON.parse(text);
  } catch {
    return null;
  }
  if (said === null || typeof said !== "object") return null;
  const { now } = said;
  if (now === null || typeof now !== "object") return null;
  if (!["step", "gate", "elsewhere", "ended"].includes(now.kind)) return null;
  const at = {
    run: isRunId(said.run) ? said.run : null,
    answer: said.answer ?? null,
    isNew: said.started === true,
    ended: now.kind === "ended",
    step: null,
  };
  if (now.kind !== "step" || typeof now.step !== "string") return at;
  return {
    ...at,
    step: {
      step: now.step,
      round: Number.isSafeInteger(now.round) ? now.round : 1,
      open: now.started !== null && typeof now.started === "object",
      parts: (Array.isArray(now.parts) ? now.parts : [])
        .filter((part) => typeof part?.name === "string")
        .map(({ name, title }) => (typeof title === "string" ? [name, title] : [name])),
    },
  };
}

// ---- runs

const current = (s) => (s.now === null ? null : (s.runs[s.now] ?? null));
const openKey = (run) => (run.step?.open ? keyOf(run.step.step, run.step.round) : LOOSE);

function tallyAt(run, key) {
  run.tallies[key] ??= newTally();
  return run.tallies[key];
}

function add(into, from) {
  for (const [model, counts] of Object.entries(from.models)) {
    const held = into.models[model];
    into.models[model] = held === undefined ? counts : held.map((n, i) => sum(n, counts[i]));
  }
  for (const [name, counts] of Object.entries(from.tools)) {
    const held = into.tools[name] ?? [0, 0, 0, 0];
    into.tools[name] = held.map((n, i) => n + counts[i]);
  }
  into.calls += from.calls;
  into.failures += from.failures;
  into.ms += from.ms;
  into.heard += from.heard;
  into.from = into.from === null ? from.from : from.from === null ? into.from : Math.min(into.from, from.from);
  into.to = Math.max(into.to ?? 0, from.to ?? 0) || null;
  into.waits = [...into.waits, ...from.waits];
  into.rev += 1;
}
// A count the program didn't give is unknown, and so is a sum it would be part of.
const sum = (a, b) => (a === null || b === null ? null : a + b);

// The loose tally of a run goes to a step, or to none.
function settle(s, id, step) {
  const run = s.runs[id];
  const key = step === null ? "" : keyOf(step.step, step.round);
  const loose = run.tallies[LOOSE];
  if (loose !== undefined) {
    if (step === null) Object.assign(loose, { from: null, to: null, waits: [] });
    add(tallyAt(run, key), loose);
    if (step !== null) run.names[key] = { step: step.step, round: step.round };
    delete run.tallies[LOOSE];
    for (const call of Object.values(s.calls)) if (call.run === id && call.key === LOOSE) call.key = key;
  }
  for (const agent of Object.values(s.agents))
    if (agent.run === id && agent.loose) {
      agent.loose = false;
      agent.step = step === null ? null : { step: step.step, round: step.round };
    }
}

// The run is known from here on: what the session did before isn't the run's.
function bind(s, run, server, isSure) {
  s.runs[run] ??= { server, step: null, ended: false, isSure: false, tries: 0, names: {}, tallies: {} };
  s.runs[run].server = server;
  s.runs[run].isSure ||= isSure;
}

// A Faboo tool's answer. `call` is what the agent sent: its tool, its server, and of its input the run, the step, the
// round and the status alone.
export function onAnswer(s, at, call, said) {
  s.at = at;
  if (said === null) return false;
  const id = call.name === "start_run" ? said.run : (said.run ?? call.run);
  if (!isRunId(id)) return false;
  const known = s.runs[id];
  if (s.over.includes(id)) return false;
  if (known === undefined && !s.isWhole && !(call.name === "start_run" && said.isNew)) return false;
  if (call.name === "get_run") {
    // Reading a run is no work on it. It is taken up only when nothing else is, and dropped unless a report names it.
    const held = current(s);
    if (known === undefined && held !== null && held.isSure && !held.ended) return false;
    if (said.ended && known === undefined) return false;
    if (known === undefined && held !== null && !held.isSure) drop(s, s.now);
  }
  bind(s, id, call.server, call.name !== "get_run");
  s.now = id;
  const run = s.runs[id];
  run.tries = 0;
  const before = run.step;
  const closes = call.name === "report_step" && ["done", "failed", "skipped"].includes(call.status);
  const isNext = before !== null && !before.open && before.step === call.step && before.round === (call.round ?? 1);
  if (closes && said.answer === "accepted" && isNext) settle(s, id, before);
  const opened = said.step?.open ? said.step : null;
  const isSame =
    opened !== null && before?.open && keyOf(before.step, before.round) === keyOf(opened.step, opened.round);
  if (call.name === "decide" || (opened !== null && !isSame)) settle(s, id, null);
  run.step = said.step;
  run.ended = said.ended;
  if (opened !== null && !isSame) {
    const key = keyOf(opened.step, opened.round);
    run.names[key] = { step: opened.step, round: opened.round };
    const tally = tallyAt(run, key);
    tally.from ??= at;
    tally.to = Math.max(tally.to ?? 0, at);
    tally.rev += 1;
  }
  return call.name !== "get_run";
}

function drop(s, id) {
  delete s.runs[id];
  for (const [agent, { run }] of Object.entries(s.agents)) if (run === id) delete s.agents[agent];
  for (const [call, { run }] of Object.entries(s.calls)) if (run === id) delete s.calls[call];
  if (s.now === id) s.now = null;
}

// A message that reports on another run the session has is that run's.
export function turnTo(s, run) {
  if (isRunId(run) && s.runs[run] !== undefined) s.now = run;
}

// ---- agents

const plain = (text) =>
  ` ${String(text)
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .join(" ")} `;

// The part an agent's description names: the one it begins with, else the only one it names, else none.
export function partOf(description, parts) {
  const text = plain(description);
  const named = parts.filter((names) => names.some((name) => plain(name) !== "  " && text.includes(plain(name))));
  const first = named
    .filter((names) => names.some((name) => text.startsWith(plain(name))))
    .sort((a, b) => Math.max(...b.map((n) => plain(n).length)) - Math.max(...a.map((n) => plain(n).length)));
  const [part] = first.length > 0 ? first : named.length === 1 ? named : [];
  return part?.[0] ?? null;
}

// Where an agent that is about to start belongs. It is asked before the start, since the start takes time, and its
// answer holds the part's name alone.
export function placeOf(s, description, parent) {
  const run = current(s);
  if (run === null) return null;
  const above = parent === undefined ? undefined : s.agents[parent];
  if (above !== undefined) return { run: above.run, step: above.step, part: above.part, loose: above.loose };
  const { step } = run;
  if (step === null || !step.open) return { run: s.now, step: null, part: null, loose: true };
  return {
    run: s.now,
    step: { step: step.step, round: step.round },
    part: partOf(description, step.parts),
    loose: false,
  };
}

// An agent keeps the place it first had, a resumed one too, so its totals go on. `isSure` is false for one heard before
// its start was answered: it is placed again then.
export function onAgent(s, at, id, place, isSure) {
  if (!ID.test(id)) return;
  const held = s.agents[id];
  if (held !== undefined) {
    held.live = true;
    if (held.isSure || !isSure || place === null) return;
    Object.assign(held, place, { isSure });
    return;
  }
  if (place === null || s.runs[place.run] === undefined) return;
  s.agents[id] = { ...place, isSure, live: true, tally: { ...newTally(), from: at, to: at } };
}
export function onAgentEnd(s, id) {
  const agent = s.agents[id];
  if (agent === undefined) return;
  agent.live = false;
  agent.isSure = true;
}

// ---- work

// The tally a loop's work goes to now, with how a later word on it finds it again.
function placed(s, agentId) {
  if (agentId !== undefined)
    return s.agents[agentId] === undefined ? null : { run: s.agents[agentId].run, agent: agentId };
  const run = current(s);
  return run === null || run.closed ? null : { run: s.now, key: openKey(run) };
}
function tallyOf(s, { run, key, agent }) {
  if (agent !== undefined) return s.agents[agent]?.tally ?? null;
  return s.runs[run] === undefined ? null : tallyAt(s.runs[run], key);
}

// One request to the model: its tokens, by the model that answered, and the tools it asked for.
export function onRequest(s, at, agentId, usage, uses) {
  s.at = at;
  const where = placed(s, agentId);
  if (where === null) return;
  const tally = tallyOf(s, where);
  if (tally === null) return;
  const model = usage?.model;
  if (typeof model === "string" && MODEL.test(model)) {
    const counts = [
      usage.input_tokens,
      usage.output_tokens,
      usage.cache_read_input_tokens,
      usage.cache_creation_input_tokens,
    ].map((n) => (isCount(n) ? n : null));
    const held = tally.models[model];
    tally.models[model] = held === undefined ? counts : held.map((n, i) => sum(n, counts[i]));
  }
  for (const { id, name } of uses) {
    tally.calls += 1;
    const isHeard = id !== undefined && !UNHEARD.includes(name);
    if (TOOL.test(name)) {
      tally.tools[name] ??= [0, 0, 0, 0];
      tally.tools[name][0] += 1;
    }
    const ran = isHeard ? s.calls[id]?.ran : undefined;
    if (ran !== undefined) {
      delete s.calls[id];
      count(tally, name, ran);
    } else if (isHeard) s.calls[id] = { ...where, name, loop: agentId ?? null };
  }
  tally.from ??= at;
  tally.to = at;
  tally.rev += 1;
}

function count(tally, name, { ms, failed }) {
  tally.heard += 1;
  tally.ms += ms;
  tally.failures += failed ? 1 : 0;
  const tool = tally.tools[name];
  if (tool !== undefined) {
    tool[1] += failed ? 1 : 0;
    tool[2] += ms;
    tool[3] += 1;
  }
}

// A tool ran, for `ms` without the time it waited for a permission; one that was refused ran for none. It may end before its request is heard of.
export function onTool(s, at, agentId, id, name, ms, failed) {
  s.at = at;
  s.asking = s.asking.filter((call) => call.id !== id);
  const ran = { ms: Math.max(0, Math.round(ms)), failed };
  const call = s.calls[id];
  if (call === undefined) {
    if (placed(s, agentId) !== null) s.calls[id] = { ran, loop: agentId ?? null };
    return;
  }
  delete s.calls[id];
  const tally = tallyOf(s, call);
  if (tally === null) return;
  count(tally, name, ran);
  tally.to = Math.max(tally.to ?? 0, at);
  tally.rev += 1;
}

// ---- waiting

// A sub-agent's call was put to the person.
export function onAsk(s, agentId, id) {
  s.asking.push({ agent: agentId, id });
}

// The session is at work, waits for an answer, or is idle. Only a wait that has ended is said, on the main agent's
// open step and on each sub-agent whose call was put to the person.
export function onStatus(s, at, status) {
  s.at = at;
  if (status !== "busy") {
    const agents = status === "waiting" ? s.asking.map(({ agent }) => agent) : [];
    if (s.wait === null) s.wait = { from: at, main: placed(s, undefined), agents };
    else s.wait.agents = [...new Set([...s.wait.agents, ...agents])];
    return;
  }
  const { wait } = s;
  s.wait = null;
  s.asking = [];
  if (wait === null || at <= wait.from) return;
  const places = [...(wait.main === null ? [] : [wait.main]), ...wait.agents.map((agent) => ({ agent }))];
  for (const place of places) {
    const tally = tallyOf(s, place);
    if (tally === null) continue;
    if (tally.from === null) continue;
    tally.waits.push([wait.from, at]);
    // Past what a report holds, the shortest gap of work between two waits is given up, so no wait is lost.
    if (tally.waits.length > WAITS) join(tally.waits);
    tally.to = Math.max(tally.to ?? 0, at);
    tally.rev += 1;
  }
}
// A session opened again after its program was stopped at work: nobody worked in between.
export function onOpened(s, at) {
  if (s.wait === null && at - s.at > GAP_MS) s.wait = { from: s.at, main: placed(s, undefined), agents: [] };
  s.asking = [];
}
function join(waits) {
  let least = 1;
  for (let i = 1; i < waits.length; i++)
    if (waits[i][0] - waits[i - 1][1] < waits[least][0] - waits[least - 1][1]) least = i;
  waits.splice(least - 1, 2, [waits[least - 1][0], waits[least][1]]);
}

// A turn of the main agent, or a sub-agent, is over: a tool it asked for that wasn't heard of won't be.
export function onTurnEnd(s, at, agentId) {
  s.at = at;
  const loop = agentId ?? null;
  for (const [id, call] of Object.entries(s.calls)) if (call.loop === loop) delete s.calls[id];
  if (agentId !== undefined) return onAgentEnd(s, agentId);
  for (const [id, run] of Object.entries(s.runs)) {
    settle(s, id, null);
    if (run.ended) run.closed = true;
  }
}

// ---- what to send

const iso = (ms) => new Date(ms).toISOString();

function entriesOf(place, tally, agent) {
  const base = {
    ...(place !== null && { step: place.step, round: place.round }),
    ...(place?.part && { part: place.part }),
    ...(agent !== undefined && { agent }),
  };
  const entries = Object.entries(tally.models).map(([model, counts]) => {
    const [input, output, cacheRead, cacheWrite] = counts.map((n) => n ?? undefined);
    return defined({ ...base, model, input, output, cacheRead, cacheWrite });
  });
  // The tools, the time and the waits are the agent's and not one model's, so they have a row of their own.
  const timed = place !== null && tally.from !== null && tally.to !== null && tally.to >= tally.from;
  const tools = Object.entries(tally.tools)
    .sort(([a, [x]], [b, [y]]) => y - x || (a < b ? -1 : 1))
    .slice(0, TOOLS)
    .map(([name, [calls, failures, ms, heard]]) => ({ name, calls, ...(heard === calls && { failures, ms }) }));
  if (tally.calls > 0 || timed)
    entries.push({
      ...base,
      toolCalls: tally.calls,
      ...(tally.heard === tally.calls && { toolFailures: tally.failures, toolMs: tally.ms }),
      ...(tools.length > 0 && { tools }),
      ...(timed && { from: iso(tally.from), to: iso(tally.to) }),
      ...(timed &&
        tally.waits.length > 0 && { waits: tally.waits.map(([from, to]) => ({ from: iso(from), to: iso(to) })) }),
    });
  return entries;
}
const defined = (entry) => Object.fromEntries(Object.entries(entry).filter(([, value]) => value !== undefined));

// What changed since the last send, by run: its server, its rows in calls of 64 at most, and `sent`, to call once they
// all arrived.
export function toSend(s) {
  return Object.entries(s.runs).flatMap(([id, run]) => {
    if (!run.isSure || run.tries >= TRIES) return [];
    const rows = [
      ...Object.entries(run.tallies)
        .filter(([key]) => key !== LOOSE)
        .map(([key, tally]) => ({ tally, place: run.names[key] ?? null })),
      ...Object.entries(s.agents)
        .filter(([, agent]) => agent.run === id && agent.isSure && !agent.loose)
        .map(([agent, { tally, step, part }]) => ({ agent, tally, place: step === null ? null : { ...step, part } })),
    ].filter(({ tally }) => tally.rev > tally.sent);
    const revs = rows.map(({ tally }) => tally.rev);
    const entries = rows.flatMap(({ place, tally, agent }) => entriesOf(place, tally, agent));
    if (entries.length === 0) return [];
    const calls = [];
    for (let i = 0; i < entries.length; i += ENTRIES) calls.push(entries.slice(i, i + ENTRIES));
    const sent = () => {
      run.tries = 0;
      rows.forEach(({ tally }, i) => {
        tally.sent = revs[i];
      });
    };
    const failed = () => {
      run.tries += 1;
    };
    return [{ run: id, server: run.server, calls, sent, failed }];
  });
}

// Of runs that ended and are told whole only the id is kept, once the closing words are in and no sub-agent works on.
export function forget(s) {
  for (const [id, run] of Object.entries(s.runs)) {
    const agents = Object.values(s.agents).filter((agent) => agent.run === id);
    if (!run.closed || agents.some(({ live }) => live)) continue;
    const isUnsaid = [...Object.values(run.tallies), ...agents.map(({ tally }) => tally)].some(
      ({ rev, sent }) => rev > sent,
    );
    if (isUnsaid && run.tries < TRIES) continue;
    drop(s, id);
    s.over.push(id);
  }
}
export const isEmpty = (s) => Object.keys(s.runs).length === 0;
