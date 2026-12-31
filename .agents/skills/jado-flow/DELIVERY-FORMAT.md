# Delivery format

```markdown
## Result
<what was produced, with links to artifacts and captures>

## User flow
<one line per design proposal, as returned by jado-path-diff, "unchanged" included>

## Checks
| Check | Outcome | Evidence | Coverage |

## Reviews
### UX · ### Visual
<each reviewer's findings as returned, one heading per reviewer>

## Decision log
| Decision | Chosen | Alternatives | Reason | Owner |
<Owner: user, or provisional when taken on the user's behalf>

## Open questions
<numbered, each with the recommended default>

## Next step
<one line. When it opens another stage or route, recommend a fresh context and put the checkpoint below: a link where writing is authorized, its text otherwise>

JADO run · <route> · <stage> · <involvement> · <budget> · delegations <used>/<limit> · fix passes <used> · questions <asked> · <success|partial|blocked|failed>
```

Drop a section that has no content, except the decision log and the run summary line. The user flow section is required whenever the result holds a design proposal: without its lines, run `jado-path-diff` (`.agents/skills/jado-path-diff/SKILL.md`) before delivering. When project instructions name a JADO run log, append the run summary line there.
