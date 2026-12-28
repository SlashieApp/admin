## GitHub Issues

Work is tracked in GitHub Issues, in the repository whose code changes (Ryan, 28 Dec 2026). Linear is retired; old `BE-*` and `FE-*` numbers stay as references. The full rules are in the wiki page `00-Meta/Agent-Instructions.md`. Where that page disagrees with this section, this section wins.

- Before starting, read the issue's labels, assignee and latest comments. Skip it if another agent has claimed it, unless that claim is over 24 hours old with no commits or comments. Comment before taking a stale claim over.
- Claim it before coding: the label `status: in progress` and a comment `Picked up by <agent name>`.
- One status label at a time: `status: in progress`, `status: blocked` or `status: in review`. None means to do, closed means done.
- Comment progress and blockers on the issue. Questions for Ryan go there as well as in chat.
- When finished: cut your branch from `main`, run every check (lint, types, tests and build), and open a pull request into `main` with the template in `.github/`: Summary, What Changed, Visual Preview, How to Test. Link it on the issue and set `status: in review`.
- **Never merge a pull request, and never turn on auto-merge.** Ryan reviews and merges, and that closes the issue.
- A merge into `main` goes live on Cloudflare Workers. When it needs a new contract, say which pull request in `apollo` has to be live before it.
- Say in the pull request what Ryan has to do as well: a new setting on a host, a data change, money or legal text.
- Open a new issue for new work found. Do not make the one you are on bigger.
