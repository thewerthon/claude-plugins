# audio-cues

A Claude Code plugin that plays a sound in the desktop app when Claude needs the person or finishes a turn.

## Structure

- `.claude-plugin/plugin.json`: the manifest, including every `userConfig` option and its default.
- `hooks/register.ts`: the hooks module; owns every hook, the module-level state and the playback.
- `hooks/config.ts`: turns the options into a typed configuration; pure.
- `hooks/triggers.ts`: decides which cue an event plays and whether the cooldown lets it; pure.
- `hooks/playback.ts`: plays clips one at a time, and reads a custom file, or picks one from a custom folder, as a clip.
- `hooks/custom.ts`: picks a folder's file and checks WAV headers for `playback.ts`; pure.
- `hooks/toggle.ts`: reads `/audio-cues`'s argument and words its answer; pure.
- `sounds/`: the generated WAV files the plugin plays, one per sound name.
- `scripts/generate-sounds.ts`: synthesizes `sounds/` with Node.js; outside the engine's scan and type check.
- `tests/`: `claude plugin test` suites for the pure modules.

## Engine constraints

- The desktop app silences a clip that starts while a question or permission dialog is open: those cues play from `tool.call` (questions) and `tool.check` or `tool.judge` (permissions), holding the dialog until the clip ends. The waiting state of `session.state` comes too late for them.
- The desktop app drops clips that start together, so `playInTurn` queues them.
- Two plugins that hook the same `turn.step` stream can starve each other's view of a step's text; test this plugin alone.
- `$.audio.play` only plays where a surface takes the clip; the desktop app takes PCM WAV files of at most 1 MiB, so every built-in sound stays within that and custom files beyond it are skipped.
- `$` is only ever called as `$.noun.method(...)`; functions that need it take it as a parameter.
- Hook matchers use literal values, never constants; so does the name `$.command.register` registers.
- `/audio-cues` writes the `enabled` option through `$.config.set`, which saves it and reloads the module, so the option stays the switch's only state.
- Streaming hooks (`turn.step`) run on every model request, so they are only registered when their cue is on.

## Conventions

- Pure logic stays out of `register.ts` and gets a test file.
- A new sound is added to the generator's recipes, to `soundNames` in `config.ts`, to every sound option's `options` in `plugin.json` and to the table in `README.md`, then the sounds are regenerated.
- A new option is added to `plugin.json`, read in `config.ts` and listed in `README.md`.
