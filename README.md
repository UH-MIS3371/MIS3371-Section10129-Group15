# MIS3371Transaction
Clock-In Transaction for MIS3371 (HALLE Clock-In System, Section 10129, Group 15)

## Scenario
Employees need a reliable way to clock in and confirm their submission was received and processed. Managers need visibility into any flagged or rejected clock-ins so they can investigate and take action. This project models that workflow as a transaction processing system, where a clock-in request moves from submission, through automated evaluation, to manager review if needed.

## Project Purpose
The goal of this project is to build a clock-in transaction system that accurately records employee clock-in attempts, automatically accepts, flags, or rejects them based on defined rules, gives employees real-time visibility into their request status, and gives managers a way to review and resolve flagged or rejected requests.

## Team Members
- Hadi
- Leandro
- Leo
- Andres
- Elizabeth

Who is working on what: [docs/performance-tracker.md](docs/performance-tracker.md)

## How to Run It Locally

You need [Node.js](https://nodejs.org/) 18 or newer.

```bash
npm install     # installs Express (first time only)
npm start       # starts the server
```

Then open **http://localhost:3000** in your browser. Stop the server with `Ctrl + C`.

Open the page through `npm start`, not by double-clicking `index.html`, or the form can't reach the server.

### Try it

| Employee ID | Department | Status |
|---|---|---|
| EMP-10492 | Grocery | Active |
| EMP-10577 | Front End | Active |
| EMP-20031 | Produce | Inactive (always Rejected) |

Set the Scheduled Shift Start to within 15 minutes of the current time for an Accepted result, or more than 15 minutes away (with a comment) for a Flagged result. Copy the confirmation number and paste it into "Find Your Clock-In Transaction" to look it up.

## Architecture (three tiers)

```
Browser: index.html, app.js, api.js        Presentation tier: form, client validation, shows results
   |  POST /api/clockin (JSON)
   v
server.js (Express, port 3000)             Receives requests, adds trusted values (server time, open clock-in check)
   |  processClockIn(request, context)
   v
backend/backend.js                         Application tier: validation and business rules
   |
   v
In-memory clock-in log (in server.js)      Data tier: saved Accepted and Flagged clock-ins, lookup by confirmation number
```

- **Rules and API contract:** [docs/api-contract.md](docs/api-contract.md). The rules document, data dictionary, frontend, and backend must all match it.
- **Endpoints:** `POST /api/clockin` submits a clock-in. `GET /api/clockin/:confirmationNumber` looks one up.
- **Data:** saved clock-ins are kept in memory while the server runs. Restarting the server clears them.

## Running the Tests

```bash
npm test               # runs all three suites below
npm run test:backend   # business rules in backend/backend.js
npm run test:server    # Express routes, saving, lookup, error responses
npm run test:lambda    # the AWS Lambda version
```

Documented test cases and results: [docs/week8-backend-testing.md](docs/week8-backend-testing.md) (local backend) and [Documents/AWS_Checkpoint_Test_Cases.md](Documents/AWS_Checkpoint_Test_Cases.md) (AWS).

## AWS Version

The same system was also deployed on AWS for the AWS checkpoint:

- Frontend on AWS Amplify: https://main.d1fd7oulthz7lt.amplifyapp.com
- API Gateway (HTTP API) to AWS Lambda (`backend/lambda/index.js` for clock-ins, `backend/lambda-get/index.js` for lookups), saving to DynamoDB

To point the frontend at AWS instead of the local server, change `API_URL` at the top of `api.js` to the commented-out API Gateway URL.

## Project Files

| Path | What it is |
|---|---|
| `index.html`, `style.css`, `app.js` | Clock-in form, styles, client validation and result display |
| `api.js` | Sends requests to the server |
| `server.js`, `server.test.js` | Local Express server and its tests |
| `backend/backend.js`, `backend/test-backend.js` | Business rules and their tests |
| `backend/lambda/`, `backend/lambda-get/` | AWS Lambda versions |
| `docs/` | API contract, backend test results, performance tracker |
| `Documents/` | Business problem, rules, data dictionary, requirements, state definitions, test cases |
| `Diagrams/` | Architecture, workflow, and state transition diagrams |
