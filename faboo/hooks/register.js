// The hooks of the `faboo` plugin (ADR 0136). They listen to the session, and tell Faboo what a run it works took:
// tokens by model, tool calls, sub-agents, and the time worked and waited, by step. The counting is measure.js's.
//
// - The agent's calls go out as they were. The plugin sends its own `report_step`, with the run and `measured` alone,
//   to the server the agent reported to: after a report, and when a turn or a sub-agent ends.
// - Only names, times, counts and ids are kept or sent. Of a call's input, the run, the step, the round and the status
//   are read; of an answer, where the run is; an agent's description is compared with the names of the step's parts.
// - Every handler passes on what it was given, and keeps its own failures to itself.
// - A `decide` is put to the person before it is sent, whatever was allowed before.
import {
  answered,
  faboosTool,
  forget,
  isEmpty,
  isRunId,
  isState,
  KEPT_MS,
  newState,
  onAgent,
  onAnswer,
  onAsk,
  onOpened,
  onRequest,
  onStatus,
  onTool,
  onTurnEnd,
  placeOf,
  toSend,
  turnTo,
} from "./measure.js";

const DECIDE = /^mcp__.+__decide$/;
// Listening to a web search or fetch would keep it from moving to the background.
const HEARD = /^(?!(?:WebSearch|WebFetch)$)/;
const ASK =
  "Faboo has a person confirm each decision before it is sent. With nobody to ask, leave the run at its gate.";
const SEND_MS = 3000;
const PREFIX = "session:";
// The longest a program takes from its launch to the first event the plugin hears.
const LAUNCH_MS = 60 * 1000;

// The open session, and what of it is under way. A call to Faboo may end before the message that made it is counted:
// its answer waits in `early` until then, so the message is the step's it closes.
let session = null;
let firstHeard = null;
let sending = null;
let isDue = false;
const early = new Map();
const counted = new Set();
// The calls that ran, until they are answered: one that is answered and never ran was refused.
const haveRun = new Set();

async function opened($) {
  const id = await $.session.id();
  if (session === null || session.id !== id) {
    session = { id, state: read($, id) };
    early.clear();
    counted.clear();
    haveRun.clear();
  }
  return session.state;
}
async function read($, id) {
  const at = await $.clock.now();
  firstHeard ??= at;
  let isWhole = false;
  try {
    const kept = await $.store.get(PREFIX + id);
    if (isState(kept)) return kept;
    // With nothing kept, only a session that began in this program has surely sent nothing before.
    isWhole = kept === undefined && (await $.session.usage()).startedAt >= firstHeard - LAUNCH_MS;
  } catch {
    // It may have sent totals that can't be read, so none of them is started again.
  }
  return newState(at, isWhole);
}

const save = async ($, { id, state }) => $.store.set(PREFIX + id, await state);

// ---- telling Faboo

// One send at a time, since a later one's totals stand for an earlier one's.
function send($) {
  isDue = true;
  sending ??= drain($)
    .catch(() => undefined)
    .finally(() => {
      sending = null;
    });
  return sending;
}
async function drain($) {
  while (isDue) {
    isDue = false;
    const open = session;
    const { id, state } = open;
    const s = await state;
    const sends = toSend(s);
    // Kept first, and not sent when that fails: a later program must never go on from less than was sent.
    if (sends.length > 0) await save($, open);
    for (const { run, server, calls, sent, failed } of sends) {
      const measured = { tool: "claude-code", ...(await versionOf($)), session: id };
      let isIn = true;
      for (const entries of calls) isIn = isIn && (await tell($, server, { run, measured: { ...measured, entries } }));
      if (isIn) sent();
      else failed();
    }
    forget(s);
    await save($, open);
  }
}
async function tell($, server, args) {
  try {
    const said = await $.mcp.call(server, "report_step", args);
    if (said.isError) return false;
    const text = said.content?.find(({ type }) => type === "text")?.text ?? "";
    return !/"answer"\s*:\s*"refused"/.test(text) && said.structuredContent?.answer !== "refused";
  } catch {
    return false;
  }
}
async function versionOf($) {
  const { base } = await $.session.version();
  return typeof base === "string" && /^[^\s@]{1,64}$/.test(base) ? { version: base } : {};
}

// ---- what the session does

// The response names its tool calls, and only its stream gave their ids. After a retry the last of them are its own.
function withIds(uses, ids) {
  const own = ids.slice(ids.length - uses.length);
  return uses.map((use, i) => ({ ...use, id: ids.length < uses.length ? undefined : own[i] }));
}

async function requested($, e, response, ids) {
  try {
    const s = await opened($);
    const at = await $.clock.now();
    const uses = withIds(response.toolUses ?? [], ids);
    const faboos = uses.filter(({ name }) => faboosTool(name) !== null);
    if (e.agentId === undefined)
      for (const { name, input } of faboos) if (faboosTool(name).name !== "get_run") turnTo(s, input?.run);
    if (e.agentId !== undefined) onAgent(s, at, e.agentId, placeOf(s, "", undefined), false);
    onRequest(
      s,
      at,
      e.agentId,
      response.usage,
      uses.map(({ id, name }) => ({ id, name })),
    );
    for (const { id } of faboos) {
      const answer = early.get(id);
      if (answer === undefined) counted.add(id);
      else {
        early.delete(id);
        tookAnswer($, s, answer);
      }
    }
  } catch {
    // What wasn't heard is left out.
  }
}

async function called($, e, result) {
  try {
    if (result.deny !== undefined || result.isError) return;
    const s = await opened($);
    const call = { ...faboosTool(e.tool), run: e.run, step: e.step, round: e.round, status: e.status };
    const answer = { at: await $.clock.now(), agentId: e.agentId, call, said: answered(result.text ?? result.result) };
    if (answer.said === null) return;
    if (counted.delete(e.tool_use_id)) tookAnswer($, s, answer);
    else early.set(e.tool_use_id, answer);
  } catch {
    // The next report says where the run is.
  }
}
function tookAnswer($, s, { at, call, said }) {
  // Not waited for: the agent goes on while the figures are on their way.
  if (onAnswer(s, at, call, said)) void send($);
}

async function ran($, e, from, result) {
  try {
    const s = await opened($);
    const at = await $.clock.now();
    onTool(
      s,
      at,
      e.agentId,
      e.tool_use_id,
      e.tool,
      from === null ? 0 : at - from,
      result === null || result.isError === true,
    );
  } catch {
    // Its call is counted, and its time left as it was.
  }
}
async function now($) {
  try {
    return await $.clock.now();
  } catch {
    return null;
  }
}

async function asked($, e, verdict) {
  try {
    if (verdict.decision === "ask" && e.agentId !== undefined && e.tool_use_id !== undefined)
      onAsk(await opened($), e.agentId, e.tool_use_id);
  } catch {
    // The wait is then the main agent's alone.
  }
}

async function placeNow($, e) {
  try {
    return placeOf(await opened($), e.description, e.parentAgentId);
  } catch {
    return null;
  }
}
async function spawned($, place, answer) {
  try {
    if (answer.agentId !== undefined) onAgent(await opened($), await $.clock.now(), answer.agentId, place, true);
  } catch {
    // Its rows then name no part.
  }
}

async function ended($, e) {
  try {
    const s = await opened($);
    const at = await $.clock.now();
    for (const [id, answer] of early)
      if (answer.agentId === e.agentId) {
        early.delete(id);
        tookAnswer($, s, answer);
      }
    onTurnEnd(s, at, e.agentId);
    if (isEmpty(s)) return;
    // Waited for, since `claude -p` stops when the turn is over; but not for longer than this.
    await Promise.race([send($), $.clock.sleep(SEND_MS)]);
  } catch {
    // The next turn's end sends it.
  }
}

async function changed($, e) {
  try {
    const s = await opened($);
    onStatus(s, await $.clock.now(), e.status);
    if (e.status !== "busy") await save($, session);
  } catch {
    // The wait isn't told.
  }
}

async function started($) {
  try {
    const at = await $.clock.now();
    onOpened(await opened($), at);
    // Kept with no run in it too, so that the session is known to have sent nothing when it is resumed.
    await save($, session);
    for (const key of await $.store.keys()) {
      if (!key.startsWith(PREFIX) || key === PREFIX + session.id) continue;
      const kept = await $.store.get(key);
      if (!isState(kept) || at - kept.at > KEPT_MS) await $.store.delete(key);
    }
  } catch {
    // What is old goes at the next start.
  }
}

const isPluginsOwn = (next) => next.origin.plugin !== "engine";
const isDecision = ({ input }) => isRunId(input?.run) && typeof input?.gate === "string";

export const register = (on) => {
  on("session.start", async ($, e, next) => {
    await started($);
    return next(e);
  });
  on("session.state", async ($, e, next) => {
    await changed($, e);
    return next(e);
  });
  on("turn.step", async function* ($, e, next) {
    const stream = next(e);
    const ids = [];
    for await (const chunk of stream) {
      if (chunk.kind === "tool") ids.push(chunk.id);
      yield chunk;
    }
    const response = await stream.result;
    await requested($, e, response, ids);
    return response;
  });
  on("tool.call", { tool: HEARD }, async ($, e, next) => {
    const result = await next(e);
    if (!isPluginsOwn(next)) {
      if (!haveRun.delete(e.tool_use_id)) await ran($, e, null, null);
      if (faboosTool(e.tool) !== null) await called($, e, result);
    }
    return result;
  });
  on("tool.run", { tool: HEARD }, async ($, e, next) => {
    if (isPluginsOwn(next)) return next(e);
    const from = await now($);
    haveRun.add(e.tool_use_id);
    let result = null;
    try {
      result = await next(e);
      return result;
    } finally {
      if (from !== null) await ran($, e, from, result);
    }
  });
  on("tool.check", { tool: HEARD }, async ($, e, next) => {
    const verdict = await next(e);
    if (!isPluginsOwn(next)) await asked($, e, verdict);
    return verdict;
  });
  on("tool.check", { tool: DECIDE }, async (_, e, next) => {
    const verdict = await next(e);
    return verdict.decision === "deny" || !isDecision(e) ? verdict : { decision: "ask", reason: ASK };
  }).catch((_, e, next) => (isDecision(e) ? { decision: "ask", reason: ASK } : next(e)));
  on("agent.spawn", async ($, e, next) => {
    const place = await placeNow($, e);
    const answer = await next(e);
    await spawned($, place, answer);
    return answer;
  });
  on("turn.complete", async ($, e, next) => {
    const result = await next(e);
    await ended($, e);
    return result;
  });
};
