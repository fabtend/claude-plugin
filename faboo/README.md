# Faboo for Claude Code

Run your lines with Claude Code, and see what each run took.

A line is the plan for a piece of work, written once: its steps, their checks, and the gates where you decide. A run is one time through it. Claude works the steps, asks you at each gate, and Faboo keeps the record: who did each step, how long it took, how long it waited, and the tokens and tools it used.

## Install

In Claude Code:

```
/plugin install faboo --marketplace fabtend/claude-plugin
```

Then start a new session. In a terminal it is `claude plugin install faboo --marketplace fabtend/claude-plugin`. It needs Claude Code 2.1.287 or later.

If you had the plugin `fab0`, run `claude plugin marketplace remove fab0` in a terminal first. That removes the old plugin too.

It installs:

- **the Faboo server,** which you sign in on;
- **the skill `/faboo:run`,** which works a line from start to end, or goes on with a run that is open;
- **the skill `/faboo:build`,** which makes a line with you, installs or updates a ready-made one, and puts one of yours into a catalogue for others;
- **the skill `/faboo:convert`,** which turns instructions you already have into a line;
- **the skill `/faboo:improve`,** which makes a line better from what you asked for in its runs;
- **hooks that measure a run,** so that the record doesn't depend on Claude remembering.

## Use it

Say "run my weekly report line", or type `/faboo:run`. Claude Code asks you to sign in the first time.

At a gate Claude shows you what there is to judge, and stops. When you have answered, Claude Code asks you once more before the decision is sent. It asks each time, even if you allowed the tool before.

## Make a line

Type `/faboo:build` and say what you do again and again. Claude asks you one question at a time: what comes out, the steps, who does each, where you decide, and how each step is checked. It shows you the plan in plain words, and writes and saves nothing before you say yes. The steps' instructions are your words.

To share a line, say so. Claude copies it into a catalogue of yours, shows you what looks private, checks it, and makes nothing public before you say yes.

## Turn your instructions into a line

If the steps are written down already, such as in a `CLAUDE.md`, name the file: `/faboo:convert docs/posting.md`. Claude says for each step whether it found it in your text or guessed it, and asks only about the guesses. The line points to your files and never changes them, so it works only where they are.

## Make a line better

`/faboo:improve <name>` reads the last ten finished runs of a line and the comments you gave at its gates. It proposes one change that would help the next run too, shows the words before and after, and changes nothing before you say yes. When nothing fits, it says so.

## Install a line

Faboo's own lines, and other people's, are in public repositories on GitHub. Claude reads them there, on your computer. Faboo's servers don't.

```
/faboo:build install https://github.com/<owner>/<repository>/tree/<commit>/lines/<name>
/faboo:build install folder <name>
/faboo:build update <name>
```

Claude shows you what the line makes, writes it to `.faboo/lines/<name>/`, and saves it to your project. A line Faboo hasn't reviewed is shown to you file by file before anything is written. An update keeps your settings, and asks before it replaces a file you changed.

## What the hooks send

While a run is worked, the plugin tells Faboo, for each step:

- the tokens, by model, of Claude and of each sub-agent;
- the name of each tool, how often it was called, how often it failed and how long it took;
- when the work began and last went on, and when it waited for you;
- Claude Code's version, and the session's and the sub-agents' ids.

**It sends names, times and numbers, and nothing else:** no prompt, no answer, no tool's input or output, no command, no file path and no key. A sub-agent's description is compared with the names of the step's parts on your computer, and isn't sent.

**It sends them itself, and Claude Code shows no permission prompt for it.** The call is `report_step`, with the run and these figures alone, to the Faboo server the run is on, as you. It goes out after each report, and when a turn or a sub-agent ends.

Until a run is over, the same names, times and numbers are kept in Claude Code's own store for the plugin on your computer. They are removed when the run ends, all but the run's id, or after 30 days. The id of each Claude Code session is kept there for 30 days too, so that a session you resume adds to its figures and never starts them again.

## What stays empty

What the plugin can't measure it leaves out. It is never shown as 0 and never estimated.

- With the hooks off, or with an older Claude Code or another AI tool, a run works the same and its tokens stay empty.
- When you resume a session whose kept figures are gone, only runs started from then on are measured. What was recorded before stays as it is.
- Work after a run is over isn't added to it.
- Web searches and fetches are counted, not timed. A step that made one has no total time in tools.
- The tokens Claude Code uses to shorten a long conversation are not counted.
- A cost is there only when the service that did the work returned it.

## Turn the hooks off

The hooks need Claude Code 2.1.287 or later. Turning the plugin off with `/plugin` turns off the skills, the server and the hooks together. An organization can turn off hooks of this kind for everyone.
