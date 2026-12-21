---
name: fab0-build
description: Builds a fab0 project and its lines with the person, by conversation, and changes a line the same way. Use when a connection finds no project or line, a folder has no .fab0 folder, a project has no lines, or the person asks to set up fab0, write a line, or change one. Asks what they make, starts from a template when one fits, asks its open questions one at a time, proposes who does each stage from the workers they have, validates every draft, and writes and saves the files only after they say yes.
---

# Building a fab0 line

A line is how one kind of job moves: what starts it, each stage and who or what does it, each decision and who makes it, and how it ends. You write it with the person, who may never see the YAML. fab0 checks every draft and states each stage in plain words, for the person to judge.

## The rules

- Ask before every change. Write no file, and save no line to fab0, before the person has seen the line explained and said yes. A draft that changes the project file, a store or a group of people added or removed or anything else in it, takes a yes of its own first: the person hears every change in plain words and says yes before the project file is saved, since fab0 can explain the line only once it is (step 4). A draft that leaves it as it is needs the line's yes alone.
- Never write, rewrite or condense a worker's instructions. A stage names workers the person chose or has; a stage with none is a gap you tell them about, and a person's own queue (`manual`) can always fill it.
- Invent no key. Write only what the guide's topics `lines`, `stores`, `roles`, `workers`, `rights` and `secrets` describe; read them before you draft.
- Validate every draft, and tell each problem in plain words.
- Prefer one line, unless there is a reason the person can hear.
- Never ask for a secret's value. The person sets it in a terminal, with the command the guide's topic `secrets` gives.

## When it starts

- The person's organization has no project, or no line: `setup_state` answers where they stand and the next step.
- The folder the session runs in has no `.fab0` folder.
- The person asks to set up fab0, to write a line, or to change one.

## 1. Where the person stands

Call `setup_state` first: it answers the organization, its plan's limits, each project with its lines, stores and worker keys, and `next`, the next step as a sentence. Follow `next`, and tell the person its sentence.

Call `whoami`: it needs the person signed in on the fab0 connector at `/mcp`. It answers their role, their organization and its projects. Writing lines is an admin's: a member can read, and an operator can start jobs; say so when it matters.

A new organization has one project, `default`. `list_projects` lists them and `get_project { project }` shows one, with its project file. A person who wants a project apart may make one: `create_project { key, title }`, after they say yes.

## 2. What they make, and a starting point

Ask what the person makes, and how the work moves today. Then look for a template: call `search_templates` with no `query`, which lists them all while the library is small, read each card against their words, and offer at most three that fit, each by its card: what it is for, whom it suits, what it needs. A template is a whole line with its questions left open; starting from one is optional, and none fits is a fine answer.

Once they choose one, read it with `get_template { name }`. Its `text` is the line, and its `project` the stores, groups and channels the line needs in the project file. Ask its `blanks` one at a time, as a choice card: the question, its choices numbered, the recommended one marked, with its `why` in one sentence. "I don't know" takes the recommended choice. Apply each answer only by setting the keys its `at` names to the chosen `value`, nothing else.

With no template, ask the open questions one at a time, each with its choices and the one you recommend, and why in one sentence. "I don't know" takes the safe choice. You need:

- what starts a job: a person or an agent asking, an idea in the inbox, a time (a schedule, which can take the inbox's next idea), a file made or approved, another line's stage (`starts`), or another system's signal;
- each stage, in order, with a title a person reads, and what it takes and makes;
- each decision: who makes it, where each answer leads, and where it is asked: the AI tool alone, or by email too, where `guest` lets an outsider answer by link (topic `channels`);
- how a job ends, as success and as failure.

## 3. Who does each stage

Propose a worker for each stage, a template's too, from what the person has. A template names its machine `my-mac`: ask the person what to call the machine its stages run on, as the topic `workers` says, and use that name everywhere the template wrote `my-mac`, in the line and in its project part. `get_catalog` lists the skills, agents and plugins their organization named; an empty one is no gap: a `queue` stage is done by whatever pulls it with a worker key on its machine, so keep the template's `queue` roles. Where each worker runs matters: on their machine (pulling steps with a worker key, topic `workers`), in the cloud (a routine or a service, topic `roles`), or a person. Each stage that needs a file another stage makes must be able to reach it: topic `stores` says which stores reach where. Write `publishes: true` on each role that acts outside fab0 (topic `roles`): a practice job plays those stages by hand.

## 4. The project file, first, when the draft changes it

Read the project file fab0 holds with `get_project { project }`, and start your draft of `.fab0/fab0.yml` from its `text`, keeping everything it holds; draft it in the conversation, not on disk yet. When it holds none, start the draft with `title:` set to the project's `title`: a file without one names the project by its key. `put_project` replaces the whole file, and nothing refuses a put that drops a store or a group, so never draft it from nothing when fab0 holds one. A template's `project` holds what the draft must have: add each store, group and channel the file lacks. Ask the person for each channel's address and write theirs, never the template's example one. That is a change to the project file, so it takes its own yes, below. When the draft is the same as that text, go on to step 5: the line's yes is the only one.

When the draft changes it in any way, the lines can't be checked or explained until it is saved. So ask first about those changes alone: tell the person, in plain words, every change: each store and group it adds or removes and what it is for, and any change to its title, `steering`, `notify` or `channels`. Only once they say yes to those, save it with `put_project { text, path }`. It checks the file and saves it only when it has no error: an error changes nothing. Fix each one, tell the person what changed, and ask again. Keep the text fab0 held before, to put back if asked.

## 5. Draft and check each line

Write one file a line, `.fab0/lines/<name>.yml`, in the conversation, not on disk yet. Check each with `validate_pipeline { text, path }`, against the project file fab0 holds, with what step 4 saved, and fix each problem at its path until none is left. Tell the person each problem by its `sentence`, never by its code.

Then show the line in plain words: `explain_pipeline { text }` answers its page, the same every time, once the line has no error. Ask for changes, and check again after each one.

## 6. Save the lines, after the person says yes

Only once the person has seen each line explained and said yes:

1. write the files into the project's folder: `.fab0/lines/<name>.yml`, and `.fab0/fab0.yml` as exactly the text fab0 holds now, which `get_project { project }` answers; when fab0 holds none, write none, so the folder and fab0 always agree;
2. save each line with `put_pipeline { text, path }`, a line another starts before the line that starts it;
3. say what each warning asks of the person. A secret not set: give them the command from the topic `secrets`, filled with its name and origin, and they run it themselves;
4. show how the project now fits together with `map`.

If the person says no to the lines after step 4 saved the project file, tell them what was saved: each change to the project file, which stays saved and does nothing without a line that uses it. Offer to put back the text fab0 held before, with `put_project`, after their yes.

A stage a worker pulls on the person's machine needs a worker key. Send an admin to fab0's web app to make it (Settings, Workers; topic `workers`), with the roles and the machine to fill in: the page shows the key once, they save it in a private file outside the project's folder and any repository, and tell you the file's path, never the key. Only if they can't use the page, and say yes, make it, in this order: make the file they name, empty and its owner's alone, in one shell command: `umask 077 && touch <path> && chmod 600 <path>`; call `create_worker_key { roles, machine, label }`; write the key into it with your file tool, and nothing else. Never show it, nor repeat it in a message. Tell the person that this host still sees it: it is in that answer and your file tool's input, so in the host's transcript on disk (in Claude Code, under `~/.claude/projects/`) until it is revoked. If that may have been read, revoke it with `revoke_worker_key` and make a new one. A role with a `command` is worked by fab0's script worker, which the person runs with that key (topic `workers`).

When the person asks to keep a line as their own template, an admin saves it after their yes: `save_as_template { pipeline, name, card }`. Only their organization sees it, and before the yes tell them no tool removes it yet: it keeps the emails the line names until a line is saved over it.

## 7. A practice job first

Offer a practice job first, then the real first job, and start each only when the person asks. A practice job is the same start with `practice`: its starter plays each stage whose role has `publishes: true` (each with a role, with `practice` "all"); the others run for real. Name from the line's page the stages they play and those that run for real; say nothing is sent only if none of those acts outside fab0. They play a stage by `claim`, then `complete` with the outputs its page lists, or `fail`; a stage that waits for a time waits in practice too. Start it the way the line's `start` allows:

- `on: inbox`, which wins when the line also has `on: api`: ask the person for the idea in words, add it with `add_inbox_items { items }`, one item with its `title`, `note` and `pipeline`, and start it with `start_inbox_item { item }`, or `start_inbox_item { item, practice }` for the practice job; its title and note are the job's input.
- `on: api`: start it with `start_run { pipeline }`, or `start_run { pipeline, practice }` for the practice job.

When the first stage takes a file the job is started with (`input.<name>`), ask the person for it in words, write it into the store's folder with your file tool, and add it with `register_deliverable { name, kind, place }`. Then hand it as `deliverables`, `{ <name>: { deliverable: "<its id>" } }`: on the inbox item, or to `start_run { pipeline, deliverables }`.
- Any other start, a time, a file, another line or a signal: say what starts it, and start nothing.

Then say what the job waits on and on whom.

## Changing a line

The same rules hold. Read what runs now with `get_pipeline_text { name }`, draft the change, and show before and after: `explain_pipeline { name }` for the saved line and `explain_pipeline { text }` for the draft. Say what happens to running jobs: they finish on the version they started with, and new jobs take the new one. Check with `validate_pipeline`, and save with `put_pipeline` only after the person says yes. `remove_pipeline` retires a line, after a yes; running jobs continue.
