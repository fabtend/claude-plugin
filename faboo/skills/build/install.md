# Installing a line

A ready-made line is a folder in a public repository. Faboo never reads one: you do, on this computer. You write it to `.faboo/lines/<name>/` and save it, and then it is the project's own.

| The person says | You do |
| --- | --- |
| `install <address>` | install from a repository |
| `install folder <name>` | find that folder on this computer, and install it |
| `install <path>` | install the folder at that path |
| nothing more, or asks what there is | call `find_lines { for: install }`, read each catalogue it answers, and offer at most three lines that fit. Where the chat shows Faboo's card, it lists them: say one sentence, and read no catalogue |

Which project it goes to, and the rules, are in topic `build`. Nobody at Faboo has read a line unless it is **reviewed**, as below. For any other, show its files first and wait for a yes.

## Read it from a repository

An address is a repository, then `/tree/`, a commit or a branch, and the folder's path, `lines/<name>`. Take it only if it is on the same site as Faboo's own library, the catalogue `find_lines` marks `reviewed`, and each part holds only letters, digits, dots, hyphens and underscores, and starts with no hyphen. Refuse any other, and say why.

1. **Fix the commit.** For a branch, or no branch, ask the repository: `git ls-remote <repository> <branch or HEAD>`. A branch's name may hold a slash: match it against what the repository answers. A full commit stays as given.
2. **Fetch that commit alone,** into a new temporary folder: `git init`, then `git fetch --depth 1 <repository> <commit>`. List the line's files with `git ls-tree -r FETCH_HEAD <path>/`. Refuse a line that holds a link or another repository (mode 120000 or 160000). Then take each file as it is, with `git show FETCH_HEAD:<file>`, without the `lines/<name>/` before its path. Remove the temporary folder when you are done.
3. **Is it reviewed?** Only when both hold: its repository is the one `find_lines` marks `reviewed`, and its commit is the one `git ls-remote` answers now for that entry's branch. The address alone proves nothing, since a site can serve a stranger's copy under it.

**No shell, only the web,** as in a chat app: read the files over the web. A catalogue's `index` shows how the address of one file is written; the line's `card.yml`, `line.yml`, `README.md` and what they name are beside it. If you can't read the web either, say that you can't install from a repository here, and that you can save files the person gives you.

If the repository can't be reached, say so and stop. The lines they have don't need it.

## Find it on this computer

For `install folder <name>`, look for folders of that name that hold a `line.yml`: in this folder, and in Downloads, Desktop and Documents, a few levels deep. With two or more, show the paths and ask which. With none, ask for the path. A folder with no `line.yml` is no line: say so.

A folder is never reviewed. Leave out its `settings.yml`, which is another project's: keep only its `source` and `build`, when it has them. If the folder is already this project's `.faboo/lines/<name>/`, only save it.

## Write it and save it

1. **Say what it is,** from `card.yml` and `line.yml`: what it makes, its steps in a line or two, where they decide, what it needs, its version, and whether it is reviewed. If it starts another line, name that one: it has to be installed too.
2. **The name is taken.** A line's name is `name` in its `line.yml`, and its folder has the same. If it is taken by a folder here or by a line of the project in `find_lines`, ask whether to replace that line or to install this one under another name. To replace it, go on as in topic `update`, from step 3: their `settings.yml` stays, and with it the line's history. Under another name, change the folder's name and `name` in `line.yml`, which is a change of theirs: count it, as topic `build` says.
3. **Would Faboo take it?** `save_line { files, check: true }` with every file, `settings.yml` too when there is one, which keeps nothing. If `problems` holds an error, the line can't be installed as it is: say what is wrong and that its author has to change it, write nothing, and stop. Change the line yourself only if the person asks for that. Tell them what a warning means for them, such as a file no step reads.
4. **Not reviewed:** say so, list every file, and show each script and each command its files have an agent run. Then ask whether to install it, and wait. For a reviewed one, their command is the yes.
5. **Write** the files to `.faboo/lines/<name>/`, and a `settings.yml` with where it came from:

   ```yaml
   source:
     address: <repository>/tree/<commit>/lines/<name>
     version: "<the version in its card.yml>"
   ```

   The commit is always the full one. If you couldn't find it, or the folder came with no source, leave `source` out.
6. **Save** with `save_line { files }`, every file of the folder. Write `settingsFile`, when it answers one, as `settings.yml`: it adds `line`, the line's id in this project, which stays there. If the save is refused, say why, and that the folder is written and not saved.
7. **Tell the person** where the folder is, which settings they can choose and what each is now, and how to run it: `/faboo:run <name>`. Offer to change a setting. A choice goes under `settings` in `settings.yml`, by its name, and the folder is saved again; it is no new version and no new build.

With no folder to write to, pass the same files to `save_line`, the `settings.yml` among them.
