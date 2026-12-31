# Use JADO in this project

For design research, UX, user flows, UI, references/moodboards, interface content, design systems, implementation, and design review, use the installed method below. Preserve the project's product, design-system, verification, Git, and release constraints.

## Resolve the installed method

The JADO root is `.jado` relative to the product repository root. Two requests need no run: questions about JADO go to `.jado/.agents/skills/ask-jado/SKILL.md`, and the user flow of existing proposals goes to `.jado/.agents/skills/jado-path-diff/SKILL.md`. All other work starts with two commands, run from the repository root:

```sh
node .jado/.agents/skills/jado-flow/scripts/resolve.mjs
node .jado/.agents/skills/jado-flow/scripts/resolve.mjs --route <id> --project .
```

The first lists the routes and what each stage is inferred from. The second resolves the smallest route that fits; add `--stage` when the request states or implies one, and `--involvement`, `--budget` or `--mode` when it states them. The run is resolved when its output is on screen: the dials, the limits, every step with its skill path, and the files to read next. Announce its `announce` line, then start the work. Report a missing file or a failed command before claiming to follow JADO; without Node, read `.jado/jado/runtime/index.json` and the packet it names. Read `install.json` only for installation/configured-tool details.

This copy contains the installed revision. Source changes reach it through an explicit installation update. Keep this root throughout the assignment.

## Run the route

Follow `.jado/.agents/skills/jado-flow/SKILL.md` with that output: it owns the contract, delegation, caps, user questions and delivery. Before each step, read the skill at the path the step names, relative to `.jado`.

Project defaults for the dials (edit to taste; a request or `jado: …` mid-run overrides them):

JADO defaults: stage=refine involvement=checkpoints budget=normal

When a required native profile or tool is unavailable, name the gap and execute directly only when the route permits. Profile files do not prove they were loaded; tools without a native adapter receive skills rather than a verified full JADO team.

## Preserve product documents

Use this repository's components, tokens, and canonical UX documents. For ordinary artifacts read `.jado/.agents/skills/jado-ux-artifacts/SKILL.md`; for an assigned extended baseline read `.jado/.agents/skills/jado-ux-traceability/SKILL.md`. New projects use `docs/ux/`; existing projects keep their root until a setup migration verifies IDs, links, formats, and app support. Resolve durable evidence through `.jado/.agents/skills/jado-evidence-contract/SKILL.md`. Product artifacts remain outside `.jado`, which holds the method and configuration.

This routing replaces obsolete design routers in migrated entries. Report remaining conflicts and complete assisted migration in `.jado/migration.md`; package presence alone does not prove migration is complete.
