# Submission

## Links

| Item | Link |
|---|---|
| GitHub repository | https://github.com/rishabhsingh500/FieldServiceDispatch |
| Live application | Pending |

## Notes for the reviewer

See README.md for local setup and demo data. The automated checks passed and the dispatcher dashboard was verified in a local browser. Public deployment is pending.

## Demo credentials

| Role | Email | Local password |
|---|---|---|
| Dispatcher | dispatch@demo.test | dispatch-demo-local |
| Technician | asha@demo.test | dispatch-demo-local |
| Technician | ravi@demo.test | dispatch-demo-local |

The password above applies when using the README command on a fresh database. Set the deployed demo password in the hosting environment.

## Stack

| Layer | Choice | Reason |
|---|---|---|
| Frontend | HTML, CSS, JavaScript | Simple screens with standard browser controls |
| Backend | Node.js | Serves the UI and API with one process |
| Database | SQLite | Local setup, durable storage and transactional scheduling |
| Hosting | Pending | The current stack expects a persistent disk |

## Goal checklist

| # | Goal | Status | Notes |
|---|---|---|---|
| 1 | Accounts and roles | Implemented | Server checks roles and job access |
| 2 | Jobs | Implemented | Create, edit, archive and restore |
| 3 | Parts used | Implemented | Name, quantity and recorded-by |
| 4 | Lifecycle | Implemented | Valid transitions, conflict rules, completion checks and late detection |
| 5 | Assignment | Implemented | Multiple technicians per job and technician job list |
| 6 | Finding jobs | Implemented | Server search, filters, sorting, totals and pages |
| 7 | Bulk actions | Implemented | Per-job outcome and complete daily CSV |
| 8 | Dashboard | Implemented | Counts, breakdowns and 14-day chart |
| 9 | History | Implemented | Permanent database timeline |
| 10 | Late alerts | Implemented | Badge and dismissal per scheduled window version |

## How much time did you actually spend?

Actual hours were not tracked. The plan estimates 12 hours.

## What would you do next, with another 12 hours?

Verify both roles in a browser from the live URL and check how search and reports behave with more jobs.

## What are you least happy with in this codebase, and why?

Substring search scans customer and address text. A larger queue would benefit from indexed text search.
