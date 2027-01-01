# Putting a line in your own catalogue

A catalogue is a public repository with a `lines/` folder, on the same site as Faboo's own, the one `find_lines` marks `reviewed`. Anyone can make one, and anyone can install a line from it. Faboo keeps no copy and never reads it: you work on this computer, with the person's own access. The rules are in topic `build`.

**What goes into it is public, and stays public once pushed.** So copy, look and check first. Create nothing on the site, and push nothing, before the person has seen the list below and said yes.

## 1. Where

Ask for the catalogue's folder on this computer, or its address, and fetch that. If they have none, propose a new folder beside the project, not inside it, with a `lines/` folder and a `README.md` that says what the lines are for. It becomes a repository on the site only in step 5.

## 2. Copy the line

Copy `.faboo/lines/<name>/` to `lines/<name>/` there, and leave out `settings.yml`: it holds the person's choices and the line's id. Change nothing in the project's own folder.

- **A choice that others need** can become the default in the copy's `card.yml`. Ask.
- **The version.** Their changes counted as builds are a new version for others: ask what to call it, such as 1.1.0. A copy that differs from the one in the catalogue needs a new version, since that is all that tells people there is something new.
- **The line reads files outside its folder,** as one made from instructions they already had does. Those files aren't there for anyone else. Name each, and ask: put its words into the step, leave the step to say what is needed, or don't share the line.
- **It needs something of this project's.** Read `line.yml` for what another project won't have, and list what you find:
  - a `project` key, which names this project: take it out;
  - a group of the project's `faboo.yml`, in `by` or `owner`, such as `by: [editors]`: put a role there, such as `operator`;
  - a store a step's `makes` names that `line.yml` doesn't declare, which is the project's or the organization's, or one it declares with a bucket, a repository or a `machine` of theirs;
  - a skill, agent or plugin in `uses` that isn't in the folder: ship the skill as `skills/<name>/`, or say in `needs` where to get it;
  - another line it starts, named in `children` or `starts`: it has to be shared too.

  For each, say what goes wrong for someone else, and ask what to do. If it can't be put right, don't share the line.
- **It came from someone else.** If `settings.yml` has a `source`, say whose line it is. Look for a licence there, and ask whether they may share it.

## 3. Look for what is private

Read every file you copied. List each person's name, email, phone number, address, customer, account, internal link, path on their computer, and anything that looks like a key or a password. Show the list, with the file and the line, and ask what to put in place of each. If a real key is among them, say that it should be replaced where it is used, too.

Then say what you didn't find, and that you may have missed something: they know better than you what is private.

## 4. Check it

1. `save_line { files, check: true }` with the copy's files says whether the line can run in this project. It keeps nothing, and it can't tell what another project lacks: that is what step 2 looked for.
2. The catalogue's own check looks at the files' shape and builds `lines/index.json`, by which people see its lines quickly. It is a program in Faboo's own catalogue, in `check/`, and that repository's `CATALOGUE.md` says how to run it. It is code from the web: name it, and ask before you fetch and run it.

Fix what they find in the copy, and check again.

## 5. Share it

Show the person what becomes public: the repository, each file, the version, and the name and email `git` puts on their commits. Then ask, one thing at a time, and only for what applies:

- to create the public repository, with its name and owner;
- to push to it, or to open a pull request when it isn't theirs alone.

Do each only after its own yes, with `git`, or the site's own program, as they have signed in. Never ask for a token. If you can't, give them the commands.

Then give the address people install it from, with the full commit: `/faboo:build install <repository>/tree/<commit>/lines/<name>`. Others see it marked "Not reviewed", with its files, before they install it. An admin can add the catalogue to the organization's library in the web app's settings.
