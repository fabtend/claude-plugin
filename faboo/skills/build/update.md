# Updating a line

For a line that was installed. An update brings what its author changed, and keeps what the person changed. Read topic `install` first: how to read a repository, and when a line is reviewed, are there. The rules are in topic `build`.

1. **Where from:** `source` in the line's `settings.yml`. With none, look for the name in the catalogues of `find_lines`, ask the person if that is the line, and go on as if every file that differs were edited.
2. **Is there a newer one?** Take the branch of the catalogue with that repository, or else the repository's own first branch, and read the line's `card.yml` at its commit now, fetched as above. If its `version` is the one in `source`, the line is up to date: say so. If the person edited files, as step 3 tells, and their `settings.yml` has no `build`, offer to count the change, and save it. Then stop. Another version is a newer one; don't compare them as numbers.
3. **Read both,** the commit in `source` and the one now. A file is edited when it differs from the one at the old commit. If the old commit is gone, every file that differs from the new one counts as edited.
4. **Go through the files.**
   - Not edited: take the new one, or remove it when the new version has none.
   - Edited, and the same in both versions: keep theirs.
   - Edited, and changed or gone in the new version: show the person both changes, and ask: theirs, the new one, or the two put together.
   - New: take it. Where the person has a file of that path, ask.
   - `name` in `line.yml`: theirs, when they installed it under another.
   - `settings.yml`: always theirs. Change only its `source` and `build`. If they chose a setting the new card no longer has, say so.
5. **Before you write,** say what the new version changes, and check the files as in step 3 of "Write it and save it". If it isn't reviewed, show each file that changed, with its scripts and commands, and wait for a yes. If the line has an open run, in `list_runs`, say that the run keeps its steps but reads the new files, and ask whether to wait.
6. **Write, and save** as there. `source` names the new commit and the version its card declares, and `build` is counted again; `line` and their choices stay.

When the old commit can't be fetched because the site can't be reached, stop: that isn't a commit that is gone.

**The build after an update.** If any change of theirs was kept, it is `build: 2` of the new version. If none was, take `build` out.
