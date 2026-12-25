## Linear

Linear is the PM centre. Other agents pick up tickets and update the board too. Also read the wiki page `00-Meta/Agent-Instructions.md`. Where that page disagrees with this section, this section wins.

- Before starting, re-read the ticket's current status, assignee, and latest comments. Skip it if another agent has claimed it (In Progress with a claim comment), unless that claim is over 24 hours old with no activity. Comment before taking a stale claim over.
- Claim it: move to In Progress and comment before coding. Name the agent. This Cursor project comments `Picked up by Cursor Project`.
- Comment progress and blockers on the ticket.
- When finished: put the feature live as its own small pull request into `main` (Ryan, 25 Dec 2026). Cut your branch from `main` and run every check first: lint, types, tests and build. When all of them pass, open the pull request and merge it yourself. No ticket number in its title, or Linear moves that ticket to Done. Comment the pull request and how it was verified, and move the ticket to In Review. In Review means it is live, waiting for Ryan to check it. Only Ryan moves a ticket to Done.
- Ryan's yes comes first for a data change, a setting on a host, money or legal text. Push that work to `staging`, say on the ticket what waits for the yes, and put it into `main` only after it.
- A merge into `main` goes live. Vercel builds at most 100 times a day for all our projects together, so put small housekeeping into one pull request, and merge `main` into `staging` once, at the end of your round. "Deployment rate limited" on a commit means that it is not live yet: the next merge that gets built takes it along.
- Open a new ticket for new work found. Do not widen the ticket you are on.
