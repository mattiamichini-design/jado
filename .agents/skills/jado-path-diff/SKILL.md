---
name: jado-path-diff
description: Use before presenting design proposals, alternatives or a redesign. Draws the user flow of each one and marks what differs from today (steps, where a click leads, how the user goes back). Also when the user asks for the user flow of a proposal.
---

# Path diff

A **path** is what one person does to finish one task, written as steps: place → action → what opens. A **path diff** sets the path of each proposal against the baseline and marks where they part. An empty diff is a valid result: one line reports it and nothing is drawn.

The agent that presents the proposals owns the diff and takes it before the final check of the screens. It reuses a diff that is still current, such as one in the designer's handoff. Screens that a gap asks for are drawn by the surface's one writer.

## 1. Write the paths

Choose one task that every proposal serves, with the same person, start and goal. A proposal that serves another task is `not comparable`: name its task in its line and compare the rest. The **baseline** is the path in use today, read from the running product or the code. When the proposals are versions of an approved direction, that direction is the baseline. With neither, the first proposal stands in as the **provisional baseline**: the others are compared with it, and its own line says so.

Write the baseline and each proposal as numbered steps with shared names. Follow each path past its main action: open an item, open something inside that item, then close or go back. An exit that leaves the main path, such as closing a panel halfway, is a lettered side step (4a) of the step it leaves.

After each step, name the screen that shows it; a return to a place already shown names that screen. Write `no screen` when none does, and `assumed` when no source states the outcome.

Complete when every path runs from the start to the goal and back, and every step names a screen or carries `no screen`.

## 2. Take the diff

Compare each proposal with the baseline on five **points**:

| Point | Question |
| --- | --- |
| Entry | Where does the task start? |
| Steps | Which steps are added, removed, merged or reordered? |
| Choices | Where does the person decide, and between what? |
| Destination | What does each action open (page, panel, dialog, in place), and what stays in view? |
| Return | Where do Close and Back lead, and what is kept? |

A change of copy, icon, color, size or position that leaves the five points equal is layout, so its diff is empty. A control the proposal takes away changes the step that used it, even when another control leads to the same place.

When no comparable proposal has a difference, skip step 3.

Complete when every comparable proposal has an outcome on each of the five points.

## 3. Draw the flows

Read [FORMATS.md](FORMATS.md) for the lane grid, the Mermaid form and the marks. Draw the baseline once and every proposal whose diff is not empty, beside the screens and in their medium. The project's conventions decide names, placement and language; on a canvas, apply `jado-canvas-layout` (`.agents/skills/jado-canvas-layout/SKILL.md`).

Scale to the stage. Explore draws the path and its return. Refine adds error, empty and denied steps where they differ. Ship keeps the flow of the selected proposal. Past eight numbered steps, split by task.

Complete when the drawings alone show where the proposals part, with the screens closed.

## 4. Close the gaps and report

A **gap** is a step where the proposal parts from the baseline and that has no screen, or a step marked `assumed`. The user cannot judge the proposal there. Add the screen or find the source when it is in scope, otherwise report the gap; an `assumed` outcome stays one until a source or the user confirms it.

Return one line per proposal, in the message that presents the proposals, in the form its outcome calls for. `parts at` is the first step that differs; side steps count.

```text
User flow · <proposal>: <n> new, <n> changed, <n> removed · parts at <step> · <link> · gaps: <none, or the steps>
User flow · <proposal>: unchanged · <task> · against <baseline> · gaps: <none, or the steps>
User flow · <proposal>: provisional baseline · <task> · gaps: <none, or the steps>
User flow · <proposal>: not comparable · serves <its task>
```

A later edit that touches one of the five points makes that line stale: take the diff again.

After the selection, `jado-ux-artifacts` (`.agents/skills/jado-ux-artifacts/SKILL.md`) saves the chosen path when the project keeps UX documents.

Complete when every presented proposal has its own line.
