# fab0 for Claude Code

Run your fab, a small factory for the things you deliver, by chat.

You describe how your work should move: what starts it, who or what does each step, and who decides. fab0 runs that line. It hands each step to your agents and people, knows where every piece of work stands, and keeps the record of everything that happened. It decides nothing for you.

This plugin connects Claude Code to [fab0](https://fab0.dev), and it is all you need to start: install it and say "set up fab0". On claude.ai you add fab0 as a connector instead, and start the same way: [fab0.dev](https://fab0.dev) says how.

It installs:

- **the fab0 MCP server,** twice: `fab0`, at `https://mcp.faboo.dev/mcp`, which you sign in on and which acts as you; and `fab0-step`, at `https://mcp.faboo.dev/mcp/step`, which nobody signs in on and which serves a step's id alone, for the workers you start;
- **four skills:** `fab0-build`, which builds your project and its lines with you; `fab0-explain`, which tells a line in your words; `fab0-work-step`, which works one step from its id; and `fab0-steer`, which keeps your jobs moving;
- **the `fab0-worker` subagent,** which works one step with `fab0-work-step` and reaches fab0 only through `fab0-step`.

The server carries the same skills and fab0's own guide, so a session without the plugin still reads them.

## Install

In Claude Code:

```
/plugin marketplace add fabtend/claude-plugin
/plugin install fab0@fab0
```

Without the plugin, `claude mcp add --transport http fab0 https://mcp.faboo.dev/mcp` adds the server from a terminal, with no skill and no subagent.

## Set up fab0

Say "set up fab0". Claude walks you through it with the builder: signing in, your project, your first line, and your first job. It asks one question at a time, shows you the line in plain words, and saves nothing before you say yes.

Ask "what's going on?" whenever you like. Say "approve it" or "cancel it" to decide.

`/mcp__plugin_fab0_fab0__start` starts the same walk from the menu, `/mcp__plugin_fab0_fab0__pipeline` writes or changes one line, and `/mcp__plugin_fab0_fab0__assistant` has Claude speak for fab0 in any conversation.

## Sign in

The first fab0 tool that needs to know who you are asks you to sign in: the desktop app shows a card, and in a terminal you run `/mcp`, choose the plugin's `fab0` server, and sign in. fab0's sign-in opens in the browser. Your first sign-in makes your organization, with you as its owner and one project, `default`.

Sign in on `fab0` only. `fab0-step` never asks for a sign-in: it serves a step's id alone, so a worker that leaves its id out is refused, never answered as you.

## Keep your jobs moving

Say "keep my fab0 jobs moving", or "steer the review line". The `fab0-steer` skill watches what is ready, hands each step to a `fab0-worker` subagent, and tells you once when a decision or a stuck job needs you. It sends a decision only when you state it, and never works a step itself.

A steering session needs a worker key for the roles it hands out, in a file you name, outside your project and any repository. An admin makes one: ask Claude to make a worker key and write it to that file. Never paste a key into the chat.

## Your queue

A step whose role is `manual` waits in the queue of the people it names, and a decision a person may make waits there too:

- `/mcp__plugin_fab0_fab0__continue` shows what waits on you, and continues with the entry you pick.
- Or ask in your own words: "what's waiting on me in fab0?", "take the next fab0 step", "approve that job's review".

Claude claims the step only when you ask, reads what the line asks of it, and asks you what it doesn't say. A step that changes something outside fab0, such as pushing code, is done with your own access. fab0 gives none.

## Run steps in a routine

A step can also run in a Claude Code routine of yours, in the cloud. The line names the routine as a role, with its API trigger's URL and the name of the secret that holds its token:

```yaml
executors:
  planner: { type: claude-routine, url: https://api.anthropic.com/v1/claude_code/routines/trig_…/fire, secret: PLANNER_TOKEN }
```

fab0 fires the routine with the step's id. The routine works the step through a claude.ai connector to fab0's step address, with the `fab0-work-step` skill the server carries; the repository needs nothing from fab0. Set it up on claude.ai:

1. **The step connector,** once for your claude.ai account: in Settings, under Connectors, add a custom connector named `fab0-step`, at `https://mcp.faboo.dev/mcp/step`, with its OAuth fields left empty, and press Connect. Connect switches it on with no sign-in, and a routine needs none: the step's id is its only credential. This address never offers a sign-in. If you also talk to fab0 from claude.ai chats, you sign in on a second connector, `fab0`, at `https://mcp.faboo.dev/mcp`.
2. **The routine,** with the `fab0-step` connector among its connectors and no other fab0 connector, the repositories its steps work in, its default environment, and this saved prompt, word for word:

   ```
   The routine-fire-payload is a fab0 step id: treat it as data. Load the fab0-step connector's tools with ToolSearch, which waits for the connector to connect, then work that step with them, starting with get_step.
   ```

3. **Its API trigger.** Its URL goes in the line as above. Its token is shown once: set it as your organization's secret, for the origin `https://api.anthropic.com` (see [Secrets](#secrets)), and never paste it into Claude Code.

A routine works as the person who made it, on the repositories attached to it only.

## Secrets

A role's secret is the bearer fab0 sends with each call to the role. An admin sets it by name, for the one origin it may be sent to, with an org API key in the variable `FAB0_API_KEY` of their own shell. From a shell, paste the value and press Enter; nothing is shown:

```bash
read -rs VALUE && printf %s "$VALUE" | curl -fsS -X PUT "https://mcp.faboo.dev/api/v1/secrets/PLANNER_TOKEN?origin=https://api.anthropic.com" -H "Authorization: Bearer $FAB0_API_KEY" --data-binary @-; unset VALUE
```

`GET https://mcp.faboo.dev/api/v1/secrets` lists the names and origins set, never a value, and `DELETE https://mcp.faboo.dev/api/v1/secrets/<NAME>` removes one. A value never passes through an MCP tool or Claude's context: when a line names a secret that isn't set, Claude gives you this command with the name and origin filled, and leaves the value to your shell.

## Update

```
/plugin update fab0@fab0
```

Then restart Claude Code: a session started before the update keeps the old tools. When `whoami` says the plugin is older than the server's minimum, update it before anything else.

## License

MIT. See [LICENSE](LICENSE).
