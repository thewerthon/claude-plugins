# ClaudePlugins

A personal collection of [Claude Code](https://code.claude.com) plugins that change its interface and behavior from inside the session through function hooks. The repository is also a plugin marketplace, so each plugin installs with a single command.

## Plugins

Each plugin lives in its own folder, with its own `README.md` covering what it does and how to configure it.

| Plugin | Description |
| --- | ----------- |
| [`audio-cues`](audio-cues/README.md) | Plays short, modern sounds in the Claude desktop app when Claude needs your approval or an answer, and when it finishes a turn. |
| [`status-bar`](status-bar/README.md) | Enhances Claude Code's status bar with a clickable, configurable view of the session: folder, branch, model, effort, context and usage limits. |

## Installation

Install a plugin from a Claude Code session, answering `y` to add the marketplace and picking the user scope:

```text
/plugin install status-bar --marketplace thewerthon/ClaudePlugins
```

From a shell, the same works with `claude plugin install status-bar --marketplace thewerthon/ClaudePlugins`.

## Structure

The marketplace manifest sits at the repository root and points at each plugin's folder.

- **`.claude-plugin/marketplace.json`**: lists the plugins and where each one lives.
- **`<plugin>/`**: one self-contained plugin per folder, with its manifest, hooks module, types and tests.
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
claude plugin validate <plugin-folder>
claude plugin test <plugin-folder>
```

> [!NOTE]
> The function-hook API is in early access and may change between Claude Code releases.

## License

Personal-use license; see [`LICENSE.txt`](LICENSE.txt).
