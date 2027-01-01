# Making a new line

You make a line with the person from their own words. They may never look at its files. The rules, and which project it goes to, are in topic `build`.

## First

- **Is there one already?** `find_lines` shows the project's lines, and the catalogues where ready-made ones are. If one fits what they said, name it, and ask whether to install it or make their own.
- **Is it written down already?** If they have it as instructions, such as a `CLAUDE.md` or a page of a handbook, ask to read that file rather than ask everything again. It is their text: leave it where it is.
- **Is it a line at all?** A line is for work that comes back and has two or more steps. For something they do once, say that no line is needed.

## Ask

One question at a time, in this order. Skip what they have already said, and tell them what you took from it. When they don't know, propose something, and mark it as yours.

1. **What comes out?** The thing a run makes, and what starts one: "a post for LinkedIn, once a week".
2. **The steps.** Ask how they did it last time, from start to end. Aim for three to seven. A step ends with something you can point at: a file, a link, a decision.
3. **Who does each.** Their agent in the session, or they themselves by hand. Ask only where it isn't plain. A step another service or machine should do needs topic `build-all`.
4. **Where they decide.** Propose a gate before anything is published, sent, paid or deleted. Ask what they can answer there, and where each answer leads.
5. **How each step is checked.** What would they look at to know it is done well? Use their words. A step with no answer gets no check.
6. **What changes from run to run,** or from person to person: a tone, a length, a folder. Each becomes a setting with a default, so that the line runs as it comes.
7. **What to do in each step.** Ask for what they would tell a new colleague. This is the step's file.

Stop when you can write it. Don't ask for what you can leave out.

## Its name

Propose a name for the folder and `line.yml`, and see that no line has it: look in `.faboo/lines/`, and at `find_lines`. A folder with no id that is saved under a line's name **replaces that line**, and its runs become this one's. If the name is taken, say by which line, and ask for another name, or whether they meant to change that line.

## Draft

Draft it in the conversation, not on disk yet. Read topics `session`, `folders` and `lines`, and write no key they don't describe.

- `line.yml`: the steps and gates. The agent's steps have a role of type `session`, the person's one of type `manual`. Every gate has a `timeout`, every `failed` a `note` that says what happens then, and every way through the line comes to an end.
- `card.yml`: `title`, `version: 1.0.0`, `summary`, `needs`, and the settings with their defaults.
- `steps/<step>.md`: what they said for that step, in their words, and nothing you thought of. A sentence you want to add is a question to ask. If they said nothing for a step, write no file: its title and `about` are enough.
- `README.md`: two or three sentences on what a run makes, and where they decide.

`save_line { files, check: true }` keeps nothing and says what is wrong. Fix each error, and check again. Tell the person what a warning means for them. For a new line it answers `line: null`. If it answers a `line`, or `asks`, the name is or was another line's: stop, and go back to the name.

## Show it, and ask

Show the plan in plain words, with no YAML:

- what a run makes, and what starts it;
- each step in order: who does it, and how it is checked;
- each gate: what they can answer, and where that leads;
- the settings, with their defaults;
- what a run needs that Faboo can't check, such as an account or a program;
- each step's words, as they will be written, so that they agree to those too.

A chat may show the steps on Faboo's card: say the rest in words then. Say which parts were your proposal. Ask what to change, and show it again when something did. Then ask whether to save it.

## Save

After the yes:

1. Check once more with `check: true`: somebody may have taken the name since.
2. Write the files to `.faboo/lines/<name>/`.
3. `save_line { files }` with all of them, and write the `settingsFile` it answers as `settings.yml`.
4. Tell them where the folder is, and that `/faboo:run <name>` runs it. Offer to run it now: the first run shows what the plan missed.

With no folder to write to, as in a chat app, save the files with `save_line` alone, and say that the line is kept in Faboo.
