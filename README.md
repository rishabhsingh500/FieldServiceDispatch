# Field Service Dispatch System

This checkpoint covers the first eight assignment requirements. Dispatchers schedule jobs, assign technicians and manage the dispatch queue. Technicians track visits, record parts and complete jobs. Dispatchers can also bulk-assign jobs, download the daily dispatch sheet as CSV and view a dashboard with a 14-day completion chart.

## Run locally

Use Node.js 22.13 or newer.

```sh
DEMO_PASSWORD='choose-a-demo-password' SEED_DEMO=1 npm start
```

Open http://localhost:3000. Sign in as dispatch@demo.test or asha@demo.test with the password chosen at first startup. Optional demo jobs are added when the job table is empty. Run `npm test` to verify the workflow and API.
