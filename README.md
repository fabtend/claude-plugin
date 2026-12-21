# fab0 for Claude Code

[fab0](https://fab0.dev) runs your fab, a small factory for the things you deliver, by chat. You describe how your work should move, and fab0 runs that line: it hands each step to your agents and people, knows where every piece of work stands, and keeps the record. It decides nothing for you.

This repository is the Claude Code marketplace `fab0`. It holds one plugin, `fab0`, in [`fab0/`](fab0/): the fab0 MCP server, its skills and its worker subagent. [`fab0/README.md`](fab0/README.md) says what it does and how to use it.

The plugin has its own version and releases, tagged `fab0--v<version>`. The tags `v0.4.0` to `v1.0.0` are its `1.x` and earlier, from when it sat at the repository's root. The `fab0-setup` plugin is retired: its tags stay, and it is no longer offered.

## Install

In Claude Code:

```
/plugin marketplace add fabtend/claude-plugin
/plugin install fab0@fab0
```

Then say "set up fab0".

## Update

```
/plugin update fab0@fab0
```

Then start a new session: a session started before the update keeps the old tools. Auto-update is off by default for a marketplace you add, so run it after each release. If you installed `fab0-setup`, remove it with `/plugin uninstall fab0-setup@fab0`.

## License

MIT. See [LICENSE](LICENSE).
