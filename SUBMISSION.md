# Submission

## Links

| Item | Link |
|---|---|
| GitHub repository | https://github.com/rishabhsingh500/FieldServiceDispatch |
| Live application | https://field-service-dispatch-rishabh.onrender.com |

## Notes for the reviewer

The dispatcher and technician logins were verified on the live demo. Render may take about a minute to wake after inactivity. The demo uses seeded sample data. Changes to the demo database reset when the service sleeps, restarts, or redeploys.

## Demo credentials

| Role | Email | Demo password |
|---|---|---|
| Dispatcher | dispatch@demo.test | Provided separately |
| Technician | asha@demo.test | Provided separately |
| Technician | ravi@demo.test | Provided separately |

Use the separately provided demo password on the live site. For a fresh local database, use the password set in the README command.

## Stack

| Layer | Choice | Reason |
|---|---|---|
| Frontend | HTML, CSS, JavaScript | Simple screens with standard browser controls |
| Backend | Node.js | Serves the UI and API with one process |
| Database | SQLite | Local setup, durable storage and transactional scheduling |
| Hosting | Render Free Web Service | Runs the Node.js app with an HTTPS URL and temporary SQLite storage |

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

Add durable storage to the hosted demo and check how search and reports behave with more jobs.

## What are you least happy with in this codebase, and why?

Substring search scans customer and address text. A larger queue would benefit from indexed text search.
