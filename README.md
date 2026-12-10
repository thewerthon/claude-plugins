# claude

Everything I use with [Claude](https://claude.ai) in one place: a plugin marketplace with my mods, skills and MCP servers, plus my global instructions and Claude configuration.

## Plugins

Each plugin lives in its own folder under [`plugins/`](plugins), with a `README.md` covering what it does and how to configure it. Where each one works follows Anthropic's [support table](https://claude.com/docs/plugins/platform-support): mods and hooks run only in Claude Code, while skills and remote MCP servers also work in claude.ai chat and Cowork.

### Mods

| Plugin | Description | Works in |
| --- | ----------- | -------- |
| [Audio Cues](plugins/audio-cues/README.md) | Plays short, modern sounds in the Claude desktop app when Claude needs your approval or an answer, and when it finishes a turn. | Claude Code |
| [Status Bar](plugins/status-bar/README.md) | Enhances Claude Code's status bar with a clickable, configurable view of the session: folder, branch, model, effort, context and usage limits. | Claude Code |

### Skills

None yet.

### MCP servers

None yet.

## Installation

The repository is a marketplace named `thewerthon`. Pick one of two ways to install from it.

**From claude.ai**, to have the plugins on every device: open **Customize > Plugins > Add > Add marketplace**, enter `thewerthon/claude`, and add the plugins you want. They reach chat and Cowork, and Claude Code loads them as `<plugin>@synced` the next time it starts while signed in with the same account.

**From Claude Code**, for one machine: run this in a session, answering `y` to add the marketplace and picking the user scope:

```text
/plugin install status-bar --marketplace thewerthon/claude
```

From a shell, the same works with `claude plugin install status-bar --marketplace thewerthon/claude`.

## Global instructions

- [`profile/CLAUDE.md`](profile/CLAUDE.md): the global instructions for Claude Code, mirrored from `~/.claude/CLAUDE.md`. Symlink it into place so edits here apply directly.
- [`instructions/`](instructions): the same instructions as plain prose for cloud assistants' settings (claude.ai, ChatGPT, Gemini), in [English](instructions/cloud.en.md) and [Brazilian Portuguese](instructions/cloud.pt-BR.md), since some assistants follow the Portuguese version better.

The three files say the same things in different shapes, so a change to one goes to all of them.

## Structure

- **`.claude-plugin/marketplace.json`**: lists the plugins; each entry's `source` resolves under `plugins/`.
- **`plugins/<plugin>/`**: one self-contained plugin per folder, with its manifest, code, tests, docs and its own `CLAUDE.md`.
- **`profile/`**: files mirrored from `~/.claude`.
- **`instructions/`**: global instructions for cloud assistants.
- **`tools/`**: a PowerShell module that drives plugins in a live Claude Code session for testing.

## Development

Plugins are developed against a local checkout. Registering the checkout as a marketplace makes Claude Code read each plugin straight from its folder, so an edit applies on `/reload-plugins` with no reinstall:

```text
claude plugin marketplace add <path-to-checkout>
claude plugin install status-bar@thewerthon
```

The marketplace and each plugin are validated, and each plugin tested, with the Claude Code CLI:

```text
claude plugin validate .
claude plugin validate plugins/<plugin>
claude plugin test plugins/<plugin>
```

> [!NOTE]
> The function-hook API that mods use is in early access and may change between Claude Code releases.

## License

Personal-use license; see [`LICENSE.txt`](LICENSE.txt).
