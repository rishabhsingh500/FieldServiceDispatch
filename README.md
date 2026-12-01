# Field Service Dispatch

Checkpoint for the first six assignment requirements. It covers account roles, job creation and scheduling, parts used, and the lifecycle from Unassigned to Completed. Dispatchers can assign multiple technicians without overlapping bookings. Technicians have a My Jobs view. The server supports customer and address search, status, technician and date filters, sorting and pagination.

## Run locally

Use Node.js 22.13 or newer.

```sh
DEMO_PASSWORD='choose-a-demo-password' npm start
```

Open http://localhost:3000. Sign in as dispatch@demo.test or asha@demo.test with the password chosen at startup. Run npm test to verify the workflow.
