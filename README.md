# Field Service Dispatch

Dispatchers schedule and assign jobs. Technicians see their assigned visits, record parts and notes, and complete jobs. The dispatcher dashboard shows job counts, recent completions and late alerts.

## Live demo

[https://field-service-dispatch-rishabh.onrender.com](https://field-service-dispatch-rishabh.onrender.com)

See [SUBMISSION.md](SUBMISSION.md) for demo logins and free hosting limits.

## Run locally

Use Node.js 22.13 or newer. From this folder run:

```sh
DEMO_PASSWORD='choose-a-local-demo-password' SEED_DEMO=1 npm start
```

Open [localhost:3000](http://localhost:3000). The password sets up the demo accounts on the first run. Demo jobs are added when the jobs table is empty.

| Role | Email |
|---|---|
| Dispatcher | dispatch@demo.test |
| Technician | asha@demo.test |
| Technician | ravi@demo.test |

For a quick walkthrough, sign in as Dispatch, check the dashboard, then open the queue. Try bulk-assigning the two unassigned demo jobs to Asha. One overlaps an existing booking. Use the queue to download the dispatch sheet for the selected day. Sign in as the assigned technician to advance an assigned job, record a part and complete it with a note.

Run `npm test` to check the API and workflow. Job times use India Standard Time.

## Deployment settings

Use a Node host with HTTPS and a writable directory for SQLite. Render’s free demo uses temporary storage. Use a persistent disk if records need to survive restarts. Set `HOST=0.0.0.0`, `NODE_ENV=production`, a persistent absolute `DB_FILE` path, `DEMO_PASSWORD` and `SEED_DEMO=1`. Use the host's assigned `PORT`. The start command is `npm start`. The frontend and API use the same URL.
