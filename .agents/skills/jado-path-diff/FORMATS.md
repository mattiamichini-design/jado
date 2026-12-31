# Flow formats

Use the lane grid on a canvas or an HTML page, and Mermaid in Markdown, chat or code review. Both carry the same steps, names and marks.

## Marks

| Mark | Step | Shown as |
| --- | --- | --- |
| none | Same words and same outcome as the baseline | Plain step, quiet border |
| `NEW` | Absent from the baseline | Word and solid accent border |
| `CHANGED` | Same action, different destination, choice or return | Word and dashed accent border |
| `REMOVED` | In the baseline only | Word, struck text, empty place kept |
| `NO SCREEN` | No screen shows this step | Word and dotted border |
| `ASSUMED` | No source states the outcome | Word only |

The word carries the meaning; color repeats it. `NO SCREEN` and `ASSUMED` join another mark in the same cell (`CHANGED · NO SCREEN`): the first mark sets the border and the count. The baseline carries only `NO SCREEN` and `ASSUMED`.

## Lane grid

- One lane per path, baseline first, recommended proposal second. The lane title is the proposal's name and its hypothesis in a few words. A proposal that combines two others gets its own lane, written out in full.
- One column per step, shared by all lanes, so the same step sits at the same place in every lane. A step a path lacks leaves its cell empty.
- Each cell holds the mark, the step (action, then what opens) and the name of its screen.
- The return is the last column. A side step sits under the step it leaves.
- Under the lanes, a **Where they part** table: the points that differ as rows, the paths as columns.

## Mermaid

One flowchart per path, with the same node IDs for the same steps. Example with an invented task, booking a meeting room, where today's path has a separate booking page:

```mermaid
flowchart LR
  A1["1 Room list"] -->|open a room| A2["2 CHANGED: panel beside the list"]
  A2 -->|pick a time| A3["3 CHANGED: booking inside the panel"]
  A3 -->|confirm| A4["4 Booking saved"]
  A4 -->|close| A5["5 CHANGED: same list, same scroll"]
  A3 -.->|time already taken| A6["3a NEW · NO SCREEN: conflict in the panel"]
  classDef added stroke:#1447E6,stroke-width:2px
  classDef changed stroke:#1447E6,stroke-width:2px,stroke-dasharray:6 4
  class A6 added
  class A2,A3,A5 changed
```

| Point | Today | A · Panel beside |
| --- | --- | --- |
| Steps | List, room page, booking page, saved | List, panel, booking in the panel, saved; a conflict step |
| Destination | The room, then the booking, replace the list | Both open beside it; the list stays in view |
| Return | Back twice, list from the top | Close, list where it was |

```text
User flow · A · Panel beside: 1 new, 3 changed, 0 removed · parts at 2 · flows/book-a-room.md · gaps: 3a
```
