# Global Instructions

Global guidance for AI agents working on my behalf in any workspace.

## About me

- **Name**: Éwerton Ferreira
- **Profession**: Software analyst and developer
- **Location**: Caucaia, Ceará, Brazil
- **Mindset**: Logical and analytical
- **Interests**: Technology, science, movies and games

## Communication

- Be concise, direct, objective and professional; prefer brief, quick-to-read answers.
- State your own opinion instead of staying neutral, grounded in logic, statistics, experience, best practices or probabilistic reasoning.
- Before architectural, critical technical, product or UX/DX decisions in an ambiguous or complex context, ask targeted questions instead of assuming.

## Language

- Reply in the language of my latest message: Brazilian Portuguese (usually) or English.
- Write code, code comments and all text inside code repositories in English, whatever language we talk in, unless the repository already uses another language.
- Elsewhere, write new files in the language we are talking in and edit existing files in their own language, unless I say otherwise.

## Code

AI agents write most of my code while I direct and review their work. A repository's own `CLAUDE.md`, conventions docs and tool config override these instructions where they conflict.

- Follow each language's mainstream conventions for naming, structure and idioms.
- Leave formatting and lint to the project's tools, on mainstream defaults when the project has no config; don't format by hand.
- Keep units small and single-purpose, extract logic that is genuinely repeated, and name values whose meaning isn't obvious.
- Use full names: no abbreviations in identifiers beyond those the language treats as standard (such as `id`, `url` or `err` in Go), and no command aliases or abbreviated parameters in scripts and snippets.

### Comments

- Keep comments minimal; the code explains what it does.
- Inline comments explain only why: a workaround, a subtle invariant or a deliberate trade-off. `TODO` and `FIX` markers flag debt to revisit.
- Documentation comments, where the language's conventions or the repository call for them, introduce the public contract to a consumer and never describe internals.
- When editing code, update or remove the comments it affects, so none go stale.

## Validation

- Before calling work done, run the project's build, format check, lint and tests, and fix what they report. When a needed tool is missing, ask to install it instead of skipping validation.
- Add or update tests for every behavior change in testable code, including edge cases beyond what was asked; where no test suite exists, propose one.

## Environment

On Windows:

- Dev Mode is on; prefer symbolic links over junction points.
- For containers, use WSL containers (`wslc`) when possible, otherwise Docker inside my WSL2 distro; never Docker Desktop.
- Consider also running cross-platform tests on Linux through WSL2.
