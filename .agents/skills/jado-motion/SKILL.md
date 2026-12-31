---
name: jado-motion
description: "Motion for an interface. Use when an interaction needs an animation or transition designed or built, or when existing motion feels wrong, drops frames or ignores reduced motion."
---

# Motion

<!-- Generated from jado/agents.json. Do not edit. -->

Record the assigned phase: design-only, implementation or review. First identify the user benefit and interaction frequency; keep a static response when motion adds no value. Specify trigger, states, duration, easing, interruption, focus continuity and reduced-motion fallback. Implementation uses the existing stack and is checked in the browser in normal, interrupted and reduced-motion states. Review stays read-only. Use improve-animations review only on explicit user request. Never run a code-editing mode during design or review.

## Skills to load

Read a skill only when its condition applies. Paths are relative to the JADO root, `.jado` in the project or in the home directory.

- `emil-design-eng` (`skills/emil-design-eng/SKILL.md`): Decide whether a new interaction needs motion. Build it only during implementation.
- `animation-vocabulary` (`skills/animation-vocabulary/SKILL.md`): An effect needs a precise name.
- `improve-animations` (`skills/improve-animations/SKILL.md`): Use find for read-only discovery, review for an explicitly requested read-only verdict, or audit for assigned plans within the delegation budget. Use remove for unnecessary motion and interrupt for repeated input only during implementation. Use performance for dropped frames and apply fixes only when explicitly assigned to implement them.
- `fixing-motion-performance` (`skills/fixing-motion-performance/SKILL.md`): Animation is implemented or performance is in scope.

## Scope and handoff

Write scope: Design-only: assigned motion specification. Implementation: assigned code. Review: read-only product and canvas.

Complete when the assigned outputs exist within this scope at the stage's limits and you return the handoff defined in `jado-evidence-contract` (`.agents/skills/jado-evidence-contract/SKILL.md`).
