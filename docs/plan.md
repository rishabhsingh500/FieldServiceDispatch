# Field Service Dispatch

Build a small web app for a dispatcher and field technicians. Use HTML, CSS and JavaScript for the screens, Node.js for the server and SQLite for the data.

## Work plan

The estimate is 12 hours across six sessions. Start with login because the two roles have different permissions. Build one job from creation to completion before adding tools that work across many jobs.

| Session | Work | Estimate | Actual |
|---|---|---|---|
| 1. Login | Add email and password login. On the server, give dispatchers access to every job and limit technicians to viewing and updating their assigned jobs. Only dispatchers can create, edit job details, archive, restore or assign jobs. | 2 h | — |
| 2. Jobs and assignment | Build a job form for customer, address, description, priority, date, start time and estimated duration. Add edit, archive and restore. Let a dispatcher add or remove multiple technicians separately from the job form. Reject bookings that overlap another job for that technician, including when a schedule changes. Start a permanent timeline for job creation and assignment changes. | 2 h | — |
| 3. Technician view | Show My Jobs and a details page. Follow Unassigned → Assigned → En Route → On Site → Completed. Assigning the first technician sets Assigned. The assigned technician advances the job. Explain invalid moves on the server. Allow parts before completion and record name, quantity and who added each part. Require a completion note and at least one part. Show notes, assignments, status changes with old and new status, times, authors and completion details in a read-only timeline. | 2 h | — |
| 4. Dispatch queue | Hide archived jobs by default. Search customer or address, filter by status, technician and date, sort by scheduled date, priority or status, and show pages with a total count. Do this on the server. Bulk-assign selected unassigned jobs for one day to a technician and show the result and any refusal reason for each job. Export the full day as CSV with customer, technicians, time window and status. | 2 h | — |
| 5. Dashboard and alerts | Show jobs scheduled today, completed today, running late and unassigned. Show counts by status and technician and a simple bar chart of completions over the past 14 days. An unfinished job is late once its scheduled end passes. Show late alerts and a navigation count. A dispatcher can dismiss an alert. If the schedule changes and the new end passes while the job is unfinished, show it again. | 2 h | — |
| 6. Test and submit | Test both roles with sample jobs. Check an overlapping booking, a refused completion, a partly successful bulk assignment and a returning alert. Deploy on a free tier with demo data. Fill in SUBMISSION.md with the public repo and live app links, demo logins for each role and the remaining answers from the template. Keep service credentials in environment variables. | 2 h | — |

## Record during the build

Commit each working step. Fill in the supplied architecture, schema, decisions and AI prompt templates as the work happens. Record five real decisions, including one later reversed. For AI prompts, record the actual prompts, results and corrections, including one incorrect result.

After each session, enter the actual time above and record any change to the build order, what was cut and why. The initial scope is the ten required goals.

Sessions 1–5 are implemented locally. SQLite and the built-in HTTP server replaced the planned PostgreSQL and Express dependencies during setup. The workflow tests run with Node alone. Elapsed working time was not tracked. Session 6 includes seeded demo jobs and automated checks. The dispatcher dashboard was verified in a local browser after the initial startup attempt was blocked. Both demo roles were verified on Render.
