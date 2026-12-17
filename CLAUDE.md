## Linear

Linear is the PM centre. Other agents pick up tickets and update the board too. Also read the wiki page `00-Meta/Agent-Instructions.md`. Where that page disagrees with this section, this section wins.

- Before starting, re-read the ticket's current status, assignee, and latest comments. Skip it if another agent has claimed it (In Progress with a claim comment), unless that claim is over 24 hours old with no activity. Comment before taking a stale claim over.
- Claim it: move to In Progress and comment before coding. Name the agent. This Cursor project comments `Picked up by Cursor Project`.
- Comment progress and blockers on the ticket.
- When finished: push to the `staging` branch, never to `main` (Ryan, 17 Dec 2026). Comment the commit hash(es) and how it was verified, and move the ticket to In Review. In Review means the work is on `staging`, waiting for Ryan to check it. Only Ryan moves a ticket to Done.
- Release: a push to `main` goes live. `main` is moved up to `staging`, by fast-forward, only on Ryan's yes. An urgent fix for a fault on the live site may go straight to `main` only on Ryan's explicit yes for that fix, and is then merged into `staging`.
- Open a new ticket for new work found. Do not widen the ticket you are on.
