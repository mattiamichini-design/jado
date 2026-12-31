---
name: jado-run
description: Start JADO design work — research, UX, visuals, content, design systems, UI implementation or review — tuned by stage, involvement and budget dials.
---

# Start a JADO assignment

1. Locate the method. Use the JADO directory supplied by the user or contract; in the JADO repository, use the current directory. If the root is missing, ask for it before claiming to run the method.
2. Two requests need no run. For questions about JADO skills, agents, workflows or next steps, read .agents/skills/ask-jado/SKILL.md and return guidance without executing. For the user flow of existing proposals, follow .agents/skills/jado-path-diff/SKILL.md.
3. All other work starts with two commands:

   ```sh
   node '<jadoRoot>/.agents/skills/jado-flow/scripts/resolve.mjs'
   node '<jadoRoot>/.agents/skills/jado-flow/scripts/resolve.mjs' --route <id> --project '<product root>'
   ```

   The first lists the routes and what each stage is inferred from; skip it when the contract names both. The second resolves the smallest route that fits; add --stage when the request states or implies one, and --involvement, --budget or --mode when it states them. The run is resolved when its output is on screen: the dials, the limits, every step with its skill path, and the files to read next. Announce its announce line, then start the work. Without Node, read jado/runtime/index.json and the packet it names. Follow .agents/skills/jado-flow/SKILL.md with that output. Resume an assigned route from its checkpoint instead of re-routing.
4. Method changes are separate from product work: edit canonical sources in the JADO source checkout on a dedicated branch, run npm run jado:compile, npm run check and npm run build, and open a pull request. Merge only with authorization. An installed .jado copy keeps its revision until an explicit install or update.
