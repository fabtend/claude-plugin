---
name: fab0-explain
description: Explains a fab0 line in the person's own words. Use when the person asks what a line does, how their work moves, what happens when a stage fails, or how a draft differs from what runs now. Reads the line with explain_pipeline and map, and changes nothing.
---

# Explaining a fab0 line

A line says how a kind of job moves: what starts it, each stage and who does it, each decision and who makes it, and how it ends. fab0 states every outcome from the line's keys by fixed rules, so its page is the same every time and true of what runs.

## The rules

- Change nothing. These are reads.
- Say it in the person's words, with the stages' titles and the outcomes' notes. Leave out key names, ids and YAML unless the person asks for the file.
- Where fab0's sentence and the author's note differ, say both: a stale note shows that way.

## How

1. Find the line: `map` shows the project's active lines, how each starts and which starts which. With several projects, ask which.
2. Read it: `explain_pipeline { name }` answers its page: what it is for, its stages in order, what each takes and makes, every outcome beside the sentence fab0 states from the keys, and how it starts. For a draft that isn't saved, `explain_pipeline { text }` reads the draft.
3. Tell it: what starts a job, each stage and who or what does it, each decision with who makes it and where each answer leads, and how a job ends, as success and as failure.
4. Versions: `list_pipeline_versions { name }` lists them, newest first; `get_pipeline_text { name, version }` reads one, and `explain_pipeline { name, version }` explains it. A running job keeps the version it started with.

When the person asks how the lines fit together, tell it from `map`: which line starts another, and which stages hand files to which.
