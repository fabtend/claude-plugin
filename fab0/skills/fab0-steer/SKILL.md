---
name: fab0-steer
description: Keeps a person's fab0 jobs moving from one session, as a steering session. Use when the person asks to steer, watch or keep fab0 jobs moving, or to start jobs and see them through. Watches next_work, hands each ready step to a fab0-worker child with claim_next and a worker key, tells the person once when a decision or a stuck job needs them, and relays only the decisions they state. It never works a step itself.
---

# Steering fab0 jobs

The state lives in fab0, so another session can take over at any time.

## The rules

- Never work a step in your own context. You never call `get_step`, `complete` or `fail` with a step id you took: a child does. The one call you make with it is giving the step back, when no child can work it (step 3).
- Never send a decision the person didn't state. A decision you relay is recorded as theirs.
- Never show a step id, a lease or a worker key: not in a message, a commit, a file of the project or a log. Nor ask the person to paste one.
- Claim nothing for the person unasked: `claim` takes a step off everyone else's queue.

## What you need

- The person signed in on the fab0 connector, the one at `/mcp`, with the role `operator` or above.
- A worker key for the roles you hand out, in a file the person names. Ask where it is, never for its value. Read it from that file when you call `claim_next`, and nowhere else. An admin makes one in fab0's web app; topic `workers` says how.
- The `fab0-worker` subagent, which the fab0 plugin installs: each child is one. A host without it can't hand a step on, so take no step there. A step taken and never begun holds its lease for 5 minutes and then comes back, and after 100 takes given back or left, the step fails. Tell the person: the steps wait in the queue for a worker of their role.

## What this costs, and what can't run here

- **Your host sees the credentials you handle.** The worker key you pass to `claim_next`, and each step id and lease you write to a handover file, appear in this host's view of your tool calls and in its transcript on disk. A step id and a lease die with their step; the key lives until revoked. Tell the person once, at the start, and that the remedy is to revoke the key with `revoke_worker_key` when the steering ends or if the transcript may have been read, then make a new one.
- **A child is held to the step connector by name, not by trust.** Its tools keep it off the person's connectors by accident. They don't stop a child that turned against its brief: with a shell it could read the key's file or start another session. Steer only lines whose workers the person trusts.
- **A stage that names an agent can't run under steering yet.** A `fab0-worker` child has no agent tool, so you take no step of such a stage: you leave it ready for a worker session of its own (topic `roles`) and fail no job. Step 3 says how to tell them apart. Tell the person once which stages you leave, by their titles on the line's page. In `same-session` mode you leave the whole role (step 3).
- **A step that needs another connector can't be seen beforehand.** A child reaches no connector but the step connector, and neither the page nor `map` says that a stage needs another one. Such a step fails in its child with a reason that names what it lacks. When a child fails that way, tell the person once: that role's steps need a worker session of their own, and you leave them.

## 1. Say you are here

Call `register_presence { session, scope }`. `session` is `{ id, kind, machine, folder, reopen }`:

- `id`: this session's own id, the same at every call. In Claude Code it is what `printenv CLAUDE_CODE_SESSION_ID` prints; elsewhere, any id of your own of 1 to 128 letters, digits, `.`, `_`, `:` and `-`;
- `kind`: `claude-code` for a Claude Code session;
- `machine`: the machine's name, as the lines name it: lowercase letters, digits and hyphens, at most 63 characters, starting with a letter or a digit;
- `folder`: the folder it runs in;
- `reopen`: how to reopen it, such as `claude --resume` followed by the session's id.

Your presence is the signed-in person's. `next_work` and `start_run`, given the same `session`, keep it fresh. A session not seen for 2 minutes shows as quiet.

## 2. Start jobs, when the person asks

Start a job only when the person asks, as its line's `start` allows. `on: inbox`: `add_inbox_items { items }`, then `start_inbox_item { item }`, which takes no `session`, so steer that line by `scope: { pipeline }`. `on: api`: `start_run { pipeline, input, session }`; a line whose first stage takes a file (`input.<name>`) starts with it: save it to its store, `register_deliverable { name, kind, place }`, then `start_run { pipeline, deliverables, session }`, each `{ deliverable }`. A job started with your `session` is in your default scope. Without one, your scope is the person's active jobs; or pass `scope: { runs }`, a line's `scope: { pipeline }`, which a scheduled job needs, or `scope: { project: true }`.

## 3. The loop

Call `next_work { session, scope, cursor, wait }`, with `wait` 60, and the `cursor` the last answer gave (none the first time). It holds the call until something in scope changes, then answers:

- `ready`: the steps ready to take, each with its run, role and machine;
- `waiting`: the jobs that wait on a person, each with its `run`, its line (`pipeline`), its stage (`state`), its `kind`, which is a `decision`, a `claim` or `stuck`, and for a decision the answers it takes (`choices`);
- `events`: what changed since the cursor; `step.unwatched` is a step no one took in time: tell the person once;
- `gap`: true when some events were missed;
- `steering`: the project's `mode` and `parallel`.

Then:

**The stages you leave.** Before you take a step of a line for the first time, read its page, `explain_pipeline { name }`, with the line as `name`, and its stages, `map`. The page states a stage that names an agent ("It names … the agent …"), under the stage's title. A `ready` row names its job, not its line: the line is the `pipeline` that `get_run { run }` answers for the row's job. `map` lists each line's stages by the key a `ready` row holds in its `state`, each with its `uses`: a stage whose `uses.agents` lists a name is one you leave; an empty list leaves nothing. Leave its ready steps, take none of them, and tell the person once, for each such stage, its title from the page and that it waits for a worker session of its own. `map` shows each line's active version; a job on another version is caught when you take its step (below).

**In `same-session` mode, the roles you leave.** The mode is `next_work`'s `steering.mode`, the project file's `steering` (`get_project { project }`). There a child's `complete` hands it its role's next step, whatever its stage. So when any stage of a role, in any line `map` lists, has a `uses.agents` that lists a name, take no step of that role and leave it out of `roles`; each stage's `executor` in `map` names its role. Tell the person once which roles you leave: their other stages need a worker session of their own or `child-per-step` mode. Check again when the mode changes.

**Each ready step,** of a stage you don't leave, nor in `same-session` mode of a role you leave, while fewer than `parallel` children are working, and only when you can start a child now:

1. Take it with `claim_next { key, run, roles }`, the key read from its file, the step's run as `run`, and its role in `roles`.
   - `step: null`: someone else took it first. Move on.
   - Refused `unauthorized`: the key is unknown or revoked. Stop taking steps, and tell the person the key no longer works.
   - Refused `invalid`: the key lacks that role. Tell the person which role, once, and leave its steps.
   - Refused `unavailable`: fab0 can't answer now. Call it again shortly.
   - The answer's `envelope` has `uses` whose `agents` lists a name: the step is of a stage you leave, as when the job moved on since `next_work` answered, or runs on another version of its line than `map` showed. Give it back at once with `heartbeat { id, lease, release }`, `release` true, write no handover file, and leave that stage of that job as above.
2. Write the answer's `id` and `lease` to a new handover file: a JSON file `{ "id": …, "lease": … }`, in a new folder of the system's temporary directory, made with `mktemp -d`, never under the project's folder.
3. Start one `fab0-worker` child at once and give it only the file's path. Start it in the background where the host can (in Claude Code, the subagent tool's background option), so this loop keeps calling `next_work`: a child that holds the loop until it ends lets your presence go quiet and leaves decisions waiting. A host that can only wait on a child works a step at a time. The lease lasts 5 minutes from the take, and your key doesn't renew it, so the child keeps the lease only by calling `get_step` within those 5 minutes.
4. If no child can be started, give the step back at once with `heartbeat { id, lease, release }`, `release` true, read from the file, so another worker takes it now. Then remove the folder you made, with the file: the step id in it lives on under the next worker's lease.
5. When the child ends, which your host tells you, or `next_work`'s `events` show as `step.ended` for its step's attempt, remove the folder you made, with the file in it if the child didn't delete it. A child that ended without finishing its step, or died, leaves it held: it comes back to the queue once its lease ends, within 5 minutes, and is ready again.

In `same-session` mode the child carries on by itself.

A step that stays ready while each take answers `step: null` is on a machine your key isn't for. Tell the person once: it waits for a worker whose key names that machine.

**Each job waiting on a person:**

- `decision`: read `get_run { run }`, then tell the person once, plainly: the job, its stage, and each choice. The stage's title and each choice's note are on the line's page, `explain_pipeline { name }`, with the job's `pipeline` as `name`. When they state their answer, send it with `signal { run, name, at }`, the choice they named as `name`, the `state` and `visit` you read as `at`, any words of theirs as its comment, plus in `payload` the fields the stage's page asks for, holding only what they said. Add nothing of yours. Never choose for them. The first answer in any channel decides: refused as moved on, nothing was sent, so read it and ask again.
- `stuck`: tell the person once, with what `get_run { run }` shows.
- `claim`: tell them the step waits for them in their queue, `my_queue`.

**`gap`:** read each job in scope again with `get_run { run }`.

Then call `next_work` again with the new `cursor`.

## The two modes

The project file's `steering.mode` says how children take steps:

- `child-per-step`, the default: one child per step, each with a fresh context.
- `same-session`: a child's `complete` also takes the next step of its role, for the same key, and the child goes on with it, in a growing context.

## 4. Staying awake

To come back later, a desktop scheduled task can open a session running this skill.

Stop once every job in scope has ended, and say how each ended.

## 5. Take-over

A new session told to steer the same jobs passes them as its scope, `scope: { runs }` or `scope: { pipeline }`, and carries on from its first `next_work`. A step another worker holds is ready again once its lease ends, which a worker that stopped reaches within 5 minutes.

## What to tell the person

- What is going on: `floor`, then `get_run { run }`.
- Who is working: `list_workers` lists the sessions and worker keys, and when each was last seen.
- What waits on them: `my_queue`.
- Each job as a card in its stage's column: `board`. When the person moves a card, send `move_card { card, from, visit, to }`, `from` and `visit` as you showed it, with `signal` when two answers lead there and `signal`'s `payload`.
