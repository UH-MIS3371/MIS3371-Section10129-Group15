# HALLE Clock-In: Rules and API Contract

This is the single source of truth for the clock-in rules and for how the frontend, server, and backend talk to each other. The rules document (`Documents/business-rules.docx`), the data dictionary (`Documents/data-dictionary.md`), `app.js`, `backend/backend.js`, and `backend/lambda/index.js` must all match this file. If you need to change a rule, change it here first and tell the team lead.

## 1. Business rules

Checked in this order. The first rule that fails decides the result.

| # | Check | Result | statusReason (exact text) |
|---|---|---|---|
| 1 | employeeId missing or blank | Rejected | `Employee ID is required.` |
| 2 | department missing or blank | Rejected | `Department is required.` |
| 3 | scheduledShiftStart missing or blank | Rejected | `Shift Scheduled Time is required.` |
| 4 | employeeId does not match `/^EMP-\d{5}$/` | Rejected | `Employee ID must be in the format EMP-12345.` |
| 5 | employeeId not in the employee records | Rejected | `Employee ID not found.` |
| 6 | Employee is Inactive (BR-1, BR-6) | Rejected | `Employee is not active and cannot clock in.` |
| 7 | department does not match the employee record | Rejected | `Department does not match employee record.` |
| 8 | scheduledShiftStart is not `HH:MM` (24-hour, two digits each) | Rejected | `Shift Scheduled Time must be in HH:MM format.` |
| 9 | clockInComment longer than 250 characters | Rejected | `Comment must be 250 characters or fewer.` |
| 10 | Employee already has an open clock-in today (BR-5) | Flagged | `Employee already has an open clock-in.` |
| 11 | More than 15 minutes early or late (BR-3, BR-4) | Flagged | `Clock-in more than 15 minutes early` or `Clock-in more than 15 minutes late`, plus ` (no comment provided)` when the comment is blank |
| 12 | Everything passed | Accepted | `""` (empty string) |

Details:

- **The 15-minute window:** `minutesFromShiftStart = clock-in minute - shift start minute` (negative = early, positive = late). Exactly 15 is Accepted; 16 is Flagged. Shifts that cross midnight wrap: if the difference is more than 720, subtract 1440; if it is less than -720, add 1440.
- **Time zone:** the clock-in time is the server's current time in America/Chicago. The browser never sends the clock-in time.
- **Comments:** the form requires a comment when the clock-in is more than 15 minutes early or late, and shows the error under the comment box. The backend never Rejects for a missing comment; it still Flags and adds ` (no comment provided)`. A comment of only spaces counts as blank.
- **Rejected beats Flagged:** rules 1 to 9 are checked before 10 and 11.
- **Saving:** Accepted and Flagged clock-ins are saved and get a confirmation number (`HC-YYYYMMDD-XXXXXXXX`). Rejected clock-ins are not saved.

## 2. Employee records (mock data)

Same list as `backend/lambda/index.js`. Keep both copies identical.

| employeeId | Name | Status | Department |
|---|---|---|---|
| EMP-10492 | Jen Calderon | Active | Grocery |
| EMP-10577 | Marcus Reed | Active | Front End |
| EMP-20031 | Dana Ortiz | Inactive | Produce |
| EMP-30118 | Sam Patel | Active | Prepared Foods |
| EMP-40215 | Ava Nguyen | Active | Produce |
| EMP-40388 | Luis Romero | Active | Grocery |
| EMP-40512 | Kayla Brooks | Active | Front End |
| EMP-40637 | Omar Haddad | Active | Prepared Foods |
| EMP-40741 | Grace Kim | Active | Produce |
| EMP-40856 | Tyler Jensen | Active | Grocery |
| EMP-40963 | Nina Alvarez | Active | Front End |

## 3. backend/backend.js

```js
const { processClockIn } = require("./backend/backend.js");
const result = processClockIn(request, context);
```

**`request`** (exactly what the browser sends):

```json
{
  "employeeId": "EMP-10492",
  "department": "Grocery",
  "scheduledShiftStart": "08:00",
  "clockInComment": ""
}
```

**`context`** (trusted values from the server, never from the browser). Both are optional so the tests can leave them out:

| Field | Type | Default | Meaning |
|---|---|---|---|
| `now` | Date | `new Date()` | The moment of the clock-in. Tests pass a fixed date. |
| `hasOpenClockIn` | boolean | `false` | The server sets this to true when the employee already has a saved clock-in today. |

**Returns** an object with at least:

| Field | Type | Notes |
|---|---|---|
| `clockInStatus` | `"Accepted"`, `"Flagged"`, or `"Rejected"` | |
| `statusReason` | string | Exact text from the table above; `""` when Accepted |
| `minutesFromShiftStart` | number or null | null when Rejected before the time is calculated |
| `clockInTimestamp` | string | Central time, `YYYY-MM-DDTHH:MM:00` |
| `employeeName` | string | `""` when the employee is unknown |

Other fields that backend.js already returns (`success`, `message`, `requestId`) may stay.

backend.js must not use the DOM, `fetch`, or a database, and must keep `module.exports = { processClockIn };`.

## 4. HTTP API (server.js)

Start it with `npm start`, then open http://localhost:3000.

### POST /api/clockin

- Body: the `request` object above, as JSON.
- **200** for every processed clock-in, including Rejected. Body: `{ "confirmationNumber": "HC-20261202-7F3A9C2B" or null, ...result }`.
- **400** `{ "error": "..." }` only when the body is not valid JSON.
- **500** `{ "error": "..." }` when the server itself fails.

### GET /api/clockin/:confirmationNumber

- **200** `{ "transaction": { confirmationNumber, employeeId, employeeName, department, scheduledShiftStart, clockInComment, clockInDate, clockInTimestamp, clockInStatus, statusReason, minutesFromShiftStart, createdAt } }`
- **404** `{ "message": "No clock-in was found for that confirmation number." }`

Saved clock-ins live in memory, so restarting the server clears them.

## 5. Frontend responsibilities

- `api.js` sends the request and calls `showResult(status, reason, details)` from app.js when it gets a 200.
- On a network failure or any non-200 answer, `api.js` calls `showConnectionError(message)` from app.js. A connection error is not a clock-in result and must never be shown as "Rejected".
- `app.js` never decides Accepted, Flagged, or Rejected itself. It only validates the form (required fields, EMP-##### format, comment required outside the window, 250-character limit) and displays what the server returns.
