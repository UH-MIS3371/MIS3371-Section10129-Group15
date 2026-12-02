# Backend Testing: backend/backend.js

**How to run:** `npm run test:backend` (or `node backend/test-backend.js`) from the repository root.

**What is tested:** `processClockIn(request, context)` in `backend/backend.js`. The request is the body the browser sends to POST /api/clockin: `{ employeeId, department, scheduledShiftStart, clockInComment }`. Unless a row says otherwise, every test uses the fixed time `now = 2026-12-02T14:00:00Z` (8:00 AM Central) and `hasOpenClockIn = false`, so results do not depend on the day the tests run.

**Mock employees used:** EMP-10492 Jen Calderon (Active, Grocery), EMP-20031 Dana Ortiz (Inactive, Produce). EMP-99999 does not exist.

## Results

Last run: Dec 2, 2026, 11:40 AM (Central). Result: **22 of 22 passed.** The Actual columns come from running the tests, not from the expected values.

| Test ID | Description | Input | Expected status | Expected reason | Actual status | Actual reason | Pass/Fail |
| --- | --- | --- | --- | --- | --- | --- | --- |
| T-01 | On time (shift 08:00, clock-in 08:00) (valid) | employeeId EMP-10492<br>department Grocery<br>scheduledShiftStart 08:00<br>clockInComment "" | Accepted | (none) | Accepted | (none) | Pass |
| T-02 | Exactly 250-character comment is not rejected for length (valid) | employeeId EMP-10492<br>department Grocery<br>scheduledShiftStart 08:00<br>clockInComment "A" x 250 | Accepted | (none) | Accepted | (none) | Pass |
| T-03 | Exactly 15 min late (shift 07:45) (boundary) | employeeId EMP-10492<br>department Grocery<br>scheduledShiftStart 07:45<br>clockInComment "" | Accepted | (none) | Accepted | (none) | Pass |
| T-04 | 16 min late with comment (shift 07:44) (boundary) | employeeId EMP-10492<br>department Grocery<br>scheduledShiftStart 07:44<br>clockInComment Traffic delay | Flagged | Clock-in more than 15 minutes late | Flagged | Clock-in more than 15 minutes late | Pass |
| T-05 | Exactly 15 min early (shift 08:15) (boundary) | employeeId EMP-10492<br>department Grocery<br>scheduledShiftStart 08:15<br>clockInComment "" | Accepted | (none) | Accepted | (none) | Pass |
| T-06 | 16 min early with comment (shift 08:16) (boundary) | employeeId EMP-10492<br>department Grocery<br>scheduledShiftStart 08:16<br>clockInComment Covering an early delivery | Flagged | Clock-in more than 15 minutes early | Flagged | Clock-in more than 15 minutes early | Pass |
| T-07 | Shift crosses midnight (shift 23:55, clock-in 00:05) (boundary) | employeeId EMP-10492<br>department Grocery<br>scheduledShiftStart 23:55<br>clockInComment ""<br>now 2026-12-03T06:05:00.000Z | Accepted | (none) | Accepted | (none) | Pass |
| T-08 | 16 min late with no comment (Flagged, not Rejected) (business rule) | employeeId EMP-10492<br>department Grocery<br>scheduledShiftStart 07:44<br>clockInComment "" | Flagged | Clock-in more than 15 minutes late (no comment provided) | Flagged | Clock-in more than 15 minutes late (no comment provided) | Pass |
| T-09 | 16 min late with a comment of only spaces counts as no comment (business rule) | employeeId EMP-10492<br>department Grocery<br>scheduledShiftStart 07:44<br>clockInComment "   " (spaces only) | Flagged | Clock-in more than 15 minutes late (no comment provided) | Flagged | Clock-in more than 15 minutes late (no comment provided) | Pass |
| T-10 | Employee already has an open clock-in (business rule) | employeeId EMP-10492<br>department Grocery<br>scheduledShiftStart 08:00<br>clockInComment ""<br>now 2026-12-02T14:00:00.000Z<br>hasOpenClockIn true | Flagged | Employee already has an open clock-in. | Flagged | Employee already has an open clock-in. | Pass |
| T-11 | Inactive employee (EMP-20031, Produce) (business rule) | employeeId EMP-20031<br>department Produce<br>scheduledShiftStart 08:00<br>clockInComment "" | Rejected | Employee is not active and cannot clock in. | Rejected | Employee is not active and cannot clock in. | Pass |
| T-12 | Department does not match record (EMP-10492, Produce) (business rule) | employeeId EMP-10492<br>department Produce<br>scheduledShiftStart 08:00<br>clockInComment "" | Rejected | Department does not match employee record. | Rejected | Department does not match employee record. | Pass |
| T-13 | Inactive AND open clock-in (Rejected wins) (business rule) | employeeId EMP-20031<br>department Produce<br>scheduledShiftStart 08:00<br>clockInComment ""<br>now 2026-12-02T14:00:00.000Z<br>hasOpenClockIn true | Rejected | Employee is not active and cannot clock in. | Rejected | Employee is not active and cannot clock in. | Pass |
| T-14 | Unknown employee ID (EMP-99999) (invalid) | employeeId EMP-99999<br>department Grocery<br>scheduledShiftStart 08:00<br>clockInComment "" | Rejected | Employee ID not found. | Rejected | Employee ID not found. | Pass |
| T-15 | ID format: digits only (10492) (invalid) | employeeId 10492<br>department Grocery<br>scheduledShiftStart 08:00<br>clockInComment "" | Rejected | Employee ID must be in the format EMP-12345. | Rejected | Employee ID must be in the format EMP-12345. | Pass |
| T-16 | ID format: too few digits (EMP-123) (invalid) | employeeId EMP-123<br>department Grocery<br>scheduledShiftStart 08:00<br>clockInComment "" | Rejected | Employee ID must be in the format EMP-12345. | Rejected | Employee ID must be in the format EMP-12345. | Pass |
| T-17 | ID format: lowercase prefix (emp-10492) (invalid) | employeeId emp-10492<br>department Grocery<br>scheduledShiftStart 08:00<br>clockInComment "" | Rejected | Employee ID must be in the format EMP-12345. | Rejected | Employee ID must be in the format EMP-12345. | Pass |
| T-18 | Missing employee ID (invalid) | employeeId ""<br>department Grocery<br>scheduledShiftStart 08:00<br>clockInComment "" | Rejected | Employee ID is required. | Rejected | Employee ID is required. | Pass |
| T-19 | Missing department (invalid) | employeeId EMP-10492<br>department ""<br>scheduledShiftStart 08:00<br>clockInComment "" | Rejected | Department is required. | Rejected | Department is required. | Pass |
| T-20 | Missing shift start time (invalid) | employeeId EMP-10492<br>department Grocery<br>scheduledShiftStart ""<br>clockInComment "" | Rejected | Shift Scheduled Time is required. | Rejected | Shift Scheduled Time is required. | Pass |
| T-21 | Shift start not HH:MM (8:00) (invalid) | employeeId EMP-10492<br>department Grocery<br>scheduledShiftStart 8:00<br>clockInComment "" | Rejected | Shift Scheduled Time must be in HH:MM format. | Rejected | Shift Scheduled Time must be in HH:MM format. | Pass |
| T-22 | 251-character comment (invalid) | employeeId EMP-10492<br>department Grocery<br>scheduledShiftStart 08:00<br>clockInComment "A" x 251 | Rejected | Comment must be 250 characters or fewer. | Rejected | Comment must be 250 characters or fewer. | Pass |

## Tests via POST /api/clockin

To be added after the local Express server (server.js) is merged: 3 cases sent to the running server with curl, labeled "via POST /api/clockin".

## Raw output

```
--- T-01 On time (shift 08:00, clock-in 08:00) [valid] ---
Expected: Accepted | (none)
Actual:   Accepted | (none)
Minutes from shift start: 0
Result: PASS

--- T-02 Exactly 250-character comment is not rejected for length [valid] ---
Expected: Accepted | (none)
Actual:   Accepted | (none)
Minutes from shift start: 0
Result: PASS

--- T-03 Exactly 15 min late (shift 07:45) [boundary] ---
Expected: Accepted | (none)
Actual:   Accepted | (none)
Minutes from shift start: 15
Result: PASS

--- T-04 16 min late with comment (shift 07:44) [boundary] ---
Expected: Flagged | Clock-in more than 15 minutes late
Actual:   Flagged | Clock-in more than 15 minutes late
Minutes from shift start: 16
Result: PASS

--- T-05 Exactly 15 min early (shift 08:15) [boundary] ---
Expected: Accepted | (none)
Actual:   Accepted | (none)
Minutes from shift start: -15
Result: PASS

--- T-06 16 min early with comment (shift 08:16) [boundary] ---
Expected: Flagged | Clock-in more than 15 minutes early
Actual:   Flagged | Clock-in more than 15 minutes early
Minutes from shift start: -16
Result: PASS

--- T-07 Shift crosses midnight (shift 23:55, clock-in 00:05) [boundary] ---
Expected: Accepted | (none)
Actual:   Accepted | (none)
Minutes from shift start: 10
Result: PASS

--- T-08 16 min late with no comment (Flagged, not Rejected) [business rule] ---
Expected: Flagged | Clock-in more than 15 minutes late (no comment provided)
Actual:   Flagged | Clock-in more than 15 minutes late (no comment provided)
Minutes from shift start: 16
Result: PASS

--- T-09 16 min late with a comment of only spaces counts as no comment [business rule] ---
Expected: Flagged | Clock-in more than 15 minutes late (no comment provided)
Actual:   Flagged | Clock-in more than 15 minutes late (no comment provided)
Minutes from shift start: 16
Result: PASS

--- T-10 Employee already has an open clock-in [business rule] ---
Expected: Flagged | Employee already has an open clock-in.
Actual:   Flagged | Employee already has an open clock-in.
Minutes from shift start: 0
Result: PASS

--- T-11 Inactive employee (EMP-20031, Produce) [business rule] ---
Expected: Rejected | Employee is not active and cannot clock in.
Actual:   Rejected | Employee is not active and cannot clock in.
Minutes from shift start: null
Result: PASS

--- T-12 Department does not match record (EMP-10492, Produce) [business rule] ---
Expected: Rejected | Department does not match employee record.
Actual:   Rejected | Department does not match employee record.
Minutes from shift start: null
Result: PASS

--- T-13 Inactive AND open clock-in (Rejected wins) [business rule] ---
Expected: Rejected | Employee is not active and cannot clock in.
Actual:   Rejected | Employee is not active and cannot clock in.
Minutes from shift start: null
Result: PASS

--- T-14 Unknown employee ID (EMP-99999) [invalid] ---
Expected: Rejected | Employee ID not found.
Actual:   Rejected | Employee ID not found.
Minutes from shift start: null
Result: PASS

--- T-15 ID format: digits only (10492) [invalid] ---
Expected: Rejected | Employee ID must be in the format EMP-12345.
Actual:   Rejected | Employee ID must be in the format EMP-12345.
Minutes from shift start: null
Result: PASS

--- T-16 ID format: too few digits (EMP-123) [invalid] ---
Expected: Rejected | Employee ID must be in the format EMP-12345.
Actual:   Rejected | Employee ID must be in the format EMP-12345.
Minutes from shift start: null
Result: PASS

--- T-17 ID format: lowercase prefix (emp-10492) [invalid] ---
Expected: Rejected | Employee ID must be in the format EMP-12345.
Actual:   Rejected | Employee ID must be in the format EMP-12345.
Minutes from shift start: null
Result: PASS

--- T-18 Missing employee ID [invalid] ---
Expected: Rejected | Employee ID is required.
Actual:   Rejected | Employee ID is required.
Minutes from shift start: null
Result: PASS

--- T-19 Missing department [invalid] ---
Expected: Rejected | Department is required.
Actual:   Rejected | Department is required.
Minutes from shift start: null
Result: PASS

--- T-20 Missing shift start time [invalid] ---
Expected: Rejected | Shift Scheduled Time is required.
Actual:   Rejected | Shift Scheduled Time is required.
Minutes from shift start: null
Result: PASS

--- T-21 Shift start not HH:MM (8:00) [invalid] ---
Expected: Rejected | Shift Scheduled Time must be in HH:MM format.
Actual:   Rejected | Shift Scheduled Time must be in HH:MM format.
Minutes from shift start: null
Result: PASS

--- T-22 251-character comment [invalid] ---
Expected: Rejected | Comment must be 250 characters or fewer.
Actual:   Rejected | Comment must be 250 characters or fewer.
Minutes from shift start: null
Result: PASS

=== 22 of 22 tests passed ===
```
