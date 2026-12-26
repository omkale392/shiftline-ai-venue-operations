# Engineering decisions

## The uncomfortable case

A second note about a jam could be a repeat, a fresh fault after a repair, or the same equipment number in another building. A language model cannot reliably infer those distinctions from the note alone. Even the combination of site, asset and fault category is only a candidate match.

| Condition | Policy |
| --- | --- |
| Hazard cue or accepted safety prediction | Lock the case to urgent duty-manager review. Never link. |
| No asset, no known words, low score or narrow margin | Request manual categorisation. |
| One active ticket with the same venue, asset and category | Offer a link. Show the ticket and allow a separate case. |
| Several candidates | Avoid choosing one. Ask the operator to inspect the existing tickets. |
| No candidate | Propose a new ticket for human review. |

A report remains unmodified until the user approves. On approval the domain code recalculates the match from the stored report. The request cannot supply a model score or override the venue policy. A decision records the predicted category, score, model version, recommended action, operator choice and time.

The handover is assembled from current records. It does not use generated text. Every entry has an ID and a link back to the workspace. Updates to one venue never appear in another venue’s handover.

## One domain model, two persistence modes

| | Static deployment | Local reference service |
| --- | --- | --- |
| Persistence | Browser IndexedDB | A local SQLite file |
| Concurrent changes | Single read/write transaction, tab notifications | BEGIN IMMEDIATE and a revision precondition |
| Inference | On the device | On the device, then policy recomputation on the server |
| Network | Static assets only | Same-origin JSON requests to a loopback server |
| Intended use | Independent reviewer sessions | Local API integration and repeatable tests |

Both call `apply(state, command)` in `web/domain.js`. A new command carries the revision it saw and a unique request key. An identical retry returns the original result ID without adding another event. Reusing a key for different input or sending a stale command raises a conflict. The client refreshes the state and the operator can review it again. The browser-only reset is a separate local operation.

The API uses `GET /api/workspace` for a snapshot and `POST /api/workspace` for commands. It rejects invalid input with HTTP 400, outdated decisions with 409 and oversized bodies with 413. A review command for the initial fixture looks like this.

~~~json
{
  "key": "desk-demo-0001",
  "revision": 0,
  "venue": "dub",
  "type": "review",
  "report": "R-218",
  "choice": "link",
  "ticket": "SL-1042"
}
~~~

## Where I would take it next

First, check whether an existing service desk can remain the system of record. If it can, keep the triage surface and use a narrow connector for tickets. Measure confirmed duplicate reports, time to triage and incorrect merges in shadow mode before changing the process.

For a shared production deployment, introduce authenticated venue membership and authorise each operation on the server. Replace the single snapshot with indexed report, ticket, event and idempotency tables. Move the revision check to each aggregate and use a transactional outbox for external delivery. Define retention, audit ownership, backup and restore tests.

The prototype has no external notifications, no production identity checks and no emergency response capability. Its event history is useful for demonstration and is not a tamper-proof audit trail. The same person can switch between all three fictional sites. Venue matching demonstrates business logic, not tenant security.
