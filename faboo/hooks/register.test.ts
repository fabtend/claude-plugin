// The plugin in Claude Code's own test engine (`claude plugin test plugin-faboo`): what it sends and when, that it holds
// names, times and numbers alone, and that the agent's own calls and answers are as they would be without it. The
// counting itself is scripts/test/faboo-measure.test.ts's. All content is invented.
import { expect, mock, test } from "claude-code/testing";

const RUN = "01JC0000000000000000000000";
const TOOL = "mcp__plugin_faboo_faboo__report_step";
const START = "mcp__plugin_faboo_faboo__start_run";
const DECIDE = "mcp__plugin_faboo_faboo__decide";
// In every text a person, the agent or a tool wrote: it may be in nothing the plugin sends or keeps.
const SECRET = "hunter2-/Users/someone/plan.md";
const T0 = Date.UTC(2026, 11, 29);

const open = { at: "2026-12-29T00:00:00.000Z", who: null, you: true };
const step = (name, started) => ({
  kind: "step",
  step: name,
  round: 1,
  started: started ? open : null,
  title: SECRET,
  with: { note: SECRET },
  parts: [{ name: "prices", title: "The prices" }],
});
const say = (now) => JSON.stringify({ run: RUN, answer: "accepted", now });
const over = { kind: "ended", status: "succeeded", next: SECRET };

// The world beneath the plugin: Claude Code's engine, a model whose requests the test writes, and Faboo.
function world(
  on,
  {
    answers = {},
    faboo = () => ({ content: [{ type: "text", text: say(over) }] }),
    store = {},
    bad = "",
    began = T0,
    broken = [],
  } = {},
) {
  const seen = { sent: [], kept: [], ran: [] };
  const clock = mock.clock(on, { now: T0 });
  const held = new Map(Object.entries(store));
  on("store.get", (_, e) => {
    if (broken.includes("get")) throw new Error(SECRET);
    return { value: held.get(e.key) };
  });
  on("session.usage", () => ({ value: { startedAt: began, context: {}, rateLimits: [] } }));
  on("store.keys", () => ({ value: [...held.keys()] }));
  on("store.delete", (_, e) => {
    held.delete(e.key);
    return { value: undefined };
  });
  on("store.set", (_, e) => {
    if (broken.includes("set")) throw new Error(SECRET);
    held.set(e.key, JSON.parse(JSON.stringify(e.value)));
    seen.kept.push(JSON.stringify(e));
    return { value: undefined };
  });
  on("session.id", () => ({ value: "s-1" }));
  on("session.version", () => ({ value: { base: "2.1.358", full: "2.1.358" } }));
  on("session.start", (_, e) => ({ cwd: e.cwd }));
  on("session.state", (_, e) => ({ status: e.status }));
  on("mcp.call", async (_, e) => {
    seen.sent.push(e);
    return { value: await faboo(e) };
  });
  on("tool.check", () => ({ decision: "allow" }));
  on("tool.run", (_, e) => {
    seen.ran.push(e);
    if (e.tool === bad) return { result: "no", text: "no", isError: true };
    return { result: answers[e.tool] ?? SECRET, text: answers[e.tool] ?? SECRET };
  });
  on("tool.call", (_, e) => {
    seen.ran.push(e);
    return { result: answers[e.tool] ?? SECRET, text: answers[e.tool] ?? SECRET };
  });
  on("agent.spawn", () => ({ model: "claude-haiku-5-5", agentId: "a1" }));
  on("turn.complete", (_, e) => ({ text: e.answer ?? "" }));
  // The stream gives a call's id, and the response its name and its input, as Claude Code does.
  on("turn.step", async function* () {
    const { toolUses, ...response } = responses.shift();
    let index = 0;
    for (const { id, name } of toolUses) {
      index += 1;
      yield { kind: "tool", index, id, name, ref: index };
    }
    return { ...response, toolUses: toolUses.map(({ name, input }) => ({ name, input })) };
  });
  return { ...seen, clock, held };
}

// What the model answers to the test's requests, in order.
const responses = [];
const usage = (input) => ({
  model: "claude-opus-5-6",
  input_tokens: input,
  output_tokens: 2,
  cache_read_input_tokens: 3,
  cache_creation_input_tokens: 4,
});
async function request($, input, uses = [], agentId) {
  const response = {
    turnId: "t",
    index: 0,
    answer: SECRET,
    toolUses: uses,
    stopReason: "end_turn",
    usage: usage(input),
  };
  responses.push(response);
  const asked = { turnId: "t", index: 0, model: "claude-opus-5-6", ...(agentId && { agentId }) };
  const stream = $.turn.step(asked);
  for await (const _ of stream);
}
const use = (id, tool, input = {}) => ({ id, name: tool, input: { ...input, note: SECRET } });
const call = ($, id, tool, input = {}) => $.tool.call({ tool, tool_use_id: id, note: SECRET, ...input });
const end = ($, clock, agentId) =>
  settled(clock, $.turn.complete({ turnId: "t", reason: "answer", answer: SECRET, ...(agentId && { agentId }) }));
async function settled(clock, promise) {
  await clock.settle();
  return promise;
}
const entries = (sent) => sent.flatMap(({ args }) => args.measured.entries);

test("a run worked from start to end: its figures go by themselves, after each report and at the turn's end", async ($, on) => {
  const { sent, clock, held } = world(on, { answers: { [START]: say(step("topic", true)), [TOOL]: say(over) } });
  await request($, 100, [use("u1", START)]);
  await call($, "u1", START, { pipeline: SECRET });
  await clock.advance(5000);
  await request($, 10, [use("u2", TOOL, { run: RUN, step: "topic", status: "done" })]);
  await call($, "u2", TOOL, { run: RUN, step: "topic", status: "done", result: SECRET });
  await clock.settle();
  const before = sent.length;
  expect(before > 0).toBe(true);
  await request($, 7);
  await end($, clock);

  for (const { server, tool, args } of sent) {
    expect([server, tool]).toEqual(["plugin_faboo_faboo", "report_step"]);
    expect(Object.keys(args).sort()).toEqual(["measured", "run"]);
    expect(args.run).toBe(RUN);
    expect(args.measured).toMatchObject({ tool: "claude-code", version: "2.1.358", session: "s-1" });
  }
  const last = entries(sent.slice(before));
  expect(last).toContainEqual({ model: "claude-opus-5-6", input: 7, output: 2, cacheRead: 3, cacheWrite: 4 });
  expect(entries(sent)).toContainEqual({
    step: "topic",
    round: 1,
    model: "claude-opus-5-6",
    input: 10,
    output: 2,
    cacheRead: 3,
    cacheWrite: 4,
  });
  // The run is over and told: nothing of it stays on the computer.
  // Of a run that is over its id alone is kept.
  expect([...held.values()]).toMatchObject([{ runs: {}, agents: {}, calls: {}, over: [RUN] }]);
});

test("an answer that comes before its message is counted waits for it: the message is the step's it closes", async ($, on) => {
  const { sent, clock } = world(on, {
    answers: { [START]: say(step("topic", true)), [TOOL]: say(step("draft", true)) },
  });
  await request($, 1, [use("u1", START)]);
  await call($, "u1", START);
  await call($, "u2", TOOL, { run: RUN, step: "topic", status: "done" });
  await clock.settle();
  // The start's own row alone: the step isn't closed yet.
  expect(entries(sent).every(({ model }) => model === undefined)).toBe(true);
  await request($, 40, [use("u2", TOOL, { run: RUN, step: "topic", status: "done" })]);
  await clock.settle();
  expect(entries(sent)).toContainEqual({
    step: "topic",
    round: 1,
    model: "claude-opus-5-6",
    input: 40,
    output: 2,
    cacheRead: 3,
    cacheWrite: 4,
  });
});

test("nothing it sends or keeps holds a word of the session: prompts, answers, inputs, outputs, paths, descriptions", async ($, on) => {
  const { sent, kept, clock } = world(on, {
    answers: { [START]: say(step("topic", true)), [TOOL]: say(step("draft", true)) },
  });
  await $.session.start({ cwd: SECRET, surface: "terminal", isInteractive: true });
  await request($, 1, [use("u1", START)]);
  await call($, "u1", START, { title: SECRET, pipeline: SECRET });
  await $.agent.spawn({ tool_use_id: "u2", prompt: SECRET, description: `prices ${SECRET}`, subagentType: SECRET });
  await request($, 5, [use("b1", "Bash", { command: SECRET })], "a1");
  await $.tool.run({ tool: "Bash", tool_use_id: "b1", agentId: "a1", command: SECRET });
  await end($, clock, "a1");
  await $.session.state({ status: "waiting", waitingFor: "input needed" });
  await clock.advance(1000);
  await $.session.state({ status: "busy" });
  await request($, 9, [use("u3", TOOL, { run: RUN, step: "topic", status: "done", reason: SECRET })]);
  await call($, "u3", TOOL, { run: RUN, step: "topic", status: "done", result: SECRET, reason: SECRET });
  await end($, clock);
  await $.session.state({ status: "idle" });

  const rows = entries(sent);
  expect(rows.some(({ part, agent }) => part === "prices" && agent === "a1")).toBe(true);
  expect(rows.some(({ tools }) => tools?.some(({ name }) => name === "Bash"))).toBe(true);
  expect(kept.length > 0).toBe(true);
  const all = JSON.stringify(sent) + kept.join("");
  for (const word of [SECRET, "hunter2", "/Users", "someone", "plan.md", "input needed"])
    expect(all.includes(word)).toBe(false);
});

test("the agent's call goes out as it was, and its answer comes back as it was", async ($, on) => {
  const answer = say(step("draft", true));
  const { ran, clock } = world(on, { answers: { [TOOL]: answer } });
  const input = { run: RUN, step: "topic", status: "done", result: "a.md" };
  const result = await $.tool.call({ tool: TOOL, tool_use_id: "u1", ...input });
  await clock.settle();
  expect(ran[0]).toMatchObject(input);
  expect(Object.keys(ran[0])).not.toContain("measured");
  expect(result).toMatchObject({ result: answer, text: answer });
});

for (const [what, faboo] of [
  ["refuses", () => ({ content: [{ type: "text", text: '{"answer":"refused","code":"invalid"}' }] })],
  ["fails", () => ({ isError: true, content: [{ type: "text", text: "no" }] })],
  [
    "throws",
    () => {
      throw new Error(SECRET);
    },
  ],
])
  test(`a server that ${what} leaves the agent's answer alone, and is tried again only by the next send`, async ($, on) => {
    const answer = say(step("topic", true));
    const { sent, clock, held } = world(on, { answers: { [START]: answer }, faboo });
    await request($, 1, [use("u1", START)]);
    expect(await call($, "u1", START)).toMatchObject({ text: answer });
    await clock.settle();
    expect(sent.length).toBe(1);
    await request($, 5);
    await end($, clock);
    expect(sent.length).toBe(2);
    // Kept, with what was not told.
    expect([...held.keys()]).toEqual(["session:s-1"]);
  });

test("a slow server holds up neither the agent nor, for long, the turn's end", async ($, on) => {
  const answer = say(step("topic", true));
  const never = new Promise(() => undefined);
  const { clock } = world(on, { answers: { [START]: answer }, faboo: () => never });
  await request($, 1, [use("u1", START)]);
  expect(await call($, "u1", START)).toMatchObject({ text: answer });
  let isOver = false;
  const done = $.turn.complete({ turnId: "t", reason: "answer", answer: "x" }).then((r) => {
    isOver = true;
    return r;
  });
  await clock.advance(2000);
  expect(isOver).toBe(false);
  await clock.advance(2000);
  expect(await done).toMatchObject({ text: "x" });
});

test("a store or a clock that fails changes nothing for the agent", async ($, on) => {
  const answer = say(step("topic", true));
  on("store.get", () => ({ deny: "no" }));
  on("session.id", () => ({ deny: "no" }));
  on("clock.now", () => ({ deny: "no" }));
  on("tool.call", () => ({ result: answer, text: answer }));
  on("tool.run", { tool: "Bash" }, () => ({ result: "ok", text: "ok" }));
  on("turn.complete", () => ({ text: "x" }));
  expect(await call($, "u1", START)).toMatchObject({ text: answer });
  expect(await $.tool.run({ tool: "Bash", tool_use_id: "b", command: "ls" })).toMatchObject({ text: "ok" });
  expect(await $.turn.complete({ turnId: "t", reason: "answer", answer: "x" })).toMatchObject({ text: "x" });
});

test("a tool that fails is counted as one that did", async ($, on) => {
  const { sent, clock } = world(on, { answers: { [START]: say(step("topic", true)) }, bad: "Bash" });
  await request($, 1, [use("u1", START)]);
  await call($, "u1", START);
  await request($, 1, [use("b1", "Bash")]);
  await $.tool.run({ tool: "Bash", tool_use_id: "b1", command: "x" });
  await end($, clock);
  const tools = entries(sent).flatMap(({ tools: named = [] }) => named);
  expect(tools).toContainEqual({ name: "Bash", calls: 1, failures: 1, ms: 0 });
});

test("a call that was refused is a failure that took no time", async ($, on) => {
  on("classic.PreToolUse", { tool: "Bash" }, () => ({ deny: SECRET }));
  const { sent, clock } = world(on, { answers: { [START]: say(step("topic", true)) } });
  await request($, 1, [use("u1", START)]);
  await call($, "u1", START);
  await request($, 1, [use("b1", "Bash")]);
  await call($, "b1", "Bash", { command: SECRET });
  await end($, clock);
  const tools = entries(sent).flatMap(({ tools: named = [] }) => named);
  expect(tools).toContainEqual({ name: "Bash", calls: 1, failures: 1, ms: 0 });
});

test("a decide is put to the person whatever was allowed, a denial stands, and another server's decide is left alone", async ($, on) => {
  const verdicts = ["allow", "deny", "allow"];
  on("session.id", () => ({ value: "s-1" }));
  on("tool.check", () => ({ decision: verdicts.shift() }));
  const check = (tool, input) => $.tool.check({ tool, input, tool_use_id: "u1" });
  expect(await check(DECIDE, { run: RUN, gate: "review", decision: "approve" })).toMatchObject({ decision: "ask" });
  expect(await check(DECIDE, { run: RUN, gate: "review", decision: "approve" })).toMatchObject({ decision: "deny" });
  expect(await check("mcp__other__decide", { question: "tea" })).toMatchObject({ decision: "allow" });
});

test("a session goes on from what it kept, and what another left 30 days ago is removed", async ($, on) => {
  const old = {
    v: 2,
    isWhole: true,
    over: [],
    at: T0 - 31 * 24 * 3600 * 1000,
    now: null,
    runs: { x: {} },
    agents: {},
    calls: {},
    wait: null,
    asking: [],
  };
  const recent = { ...old, at: T0 - 1000 };
  const { held } = world(on, { store: { "session:old": old, "session:recent": recent, other: 1, "session:odd": 5 } });
  await $.session.start({ cwd: "/", surface: "terminal", isInteractive: true });
  expect([...held.keys()].sort()).toEqual(["other", "session:recent", "session:s-1"]);
});

// Goes on with a run the session may have worked before: what it sent then is in the record under the same session id.
async function goesOn($, clock) {
  await $.session.start({ cwd: "/", surface: "terminal", isInteractive: true });
  await request($, 1, [use("u1", TOOL, { run: RUN, step: "topic" })]);
  await call($, "u1", TOOL, { run: RUN, step: "topic" });
  await request($, 9);
  await end($, clock);
}
const HOUR = 3600 * 1000;
const goingOn = { [TOOL]: say(step("topic", true)) };

test("a session that began here measures a run it goes on with", async ($, on) => {
  const { sent, clock } = world(on, { answers: goingOn });
  await goesOn($, clock);
  expect(entries(sent).some(({ input }) => input === 9)).toBe(true);
});
test("a store that can't be read: a run that may have been measured isn't started again from zero", async ($, on) => {
  const { sent, clock } = world(on, { answers: goingOn, began: T0 - HOUR, broken: ["get"] });
  await goesOn($, clock);
  expect(sent).toEqual([]);
});
test("a session resumed after what it kept was removed starts no total again", async ($, on) => {
  const { sent, clock } = world(on, { answers: goingOn, began: T0 - 40 * 24 * HOUR });
  await goesOn($, clock);
  expect(sent).toEqual([]);
});
test("a session resumed goes on from its totals", async ($, on) => {
  const first = world(on, { answers: goingOn });
  await goesOn($, first.clock);
  const kept = JSON.parse(first.kept.at(-1)).value;
  expect(kept.runs[RUN].tallies["topic#1"].models["claude-opus-5-6"][0]).toBe(9);
  expect(kept.isWhole).toBe(true);
});
test("nothing is sent that wasn't kept first", async ($, on) => {
  const { sent, clock } = world(on, { answers: goingOn, broken: ["set"] });
  await goesOn($, clock);
  expect(sent).toEqual([]);
});
