# AWS Checkpoint Test Cases

HALLE Clock-In System | MIS 3371, Section 10129, Group 15
Team: Hadi, Andres, Leo G., Leo, Elizabeth | Original run: November 2, 2026 | Revised: December 2, 2026

## Revision note (December 2, 2026)

The TA pointed out that these test cases disagreed with our business rules. They are now aligned with BR-3/4 and BR-5:

- More than 15 minutes early or late is **Flagged**, never Rejected. The form asks for a comment first, but if a request arrives without one, the backend still Flags it and the reason says "(no comment provided)". (TC-10, TC-11, TC-17)
- An open clock-in (same employee, same day) is **Flagged** for manager review, not Rejected, and it is still saved. (TC-12)
- The status name is **Accepted**, not "Approved".
- TC-18 and TC-19 were replaced. The shift field only takes a time (HH:MM), so a shift on another day cannot be entered.

The Lambda code (`backend/lambda/index.js`) and its tests (`backend/lambda/test-lambda.js`) were updated to match. Every backend case below was re-run against that code locally with Node on December 2, 2026, at a fixed time of 8:00 AM Central. Cases marked **"Deployed site: re-test after redeploy"** changed behavior and must be re-run on the live site once the updated Lambda is deployed.

The local Express version of the system (`npm start`, see README) uses the same rules through `backend/backend.js`.

## 1. System Information

- Live application: https://main.d1fd7oulthz7lt.amplifyapp.com
- API endpoint: POST https://xp1ld05jfe.execute-api.us-east-1.amazonaws.com/clockin
- Architecture: Frontend hosted on AWS Amplify. The form sends requests through Amazon API Gateway (HTTP API) to an AWS Lambda function that validates input, applies the business rules, and saves Accepted and Flagged clock-ins to DynamoDB.
- Access: No login required.

## 2. How to Run the Tests

1. Open the live application URL in any modern browser.
2. Employee ID: the box starts with EMP- filled in and accepts digits only. Type the 5 digits from the test case (for example, type 10492 for EMP-10492).
3. Select the Department from the dropdown.
4. Enter the Scheduled Shift Start. The clock-in time is recorded automatically by the system, so shift times are written relative to the current time. For example, if it is 2:30 PM, "current time - 16 min" means enter 2:14 PM. Submit within the same minute.
5. Enter a Comment when the case lists one. The form requires a comment when clocking in more than 15 minutes early or late.
6. Click Submit Clock-In and compare the result to the expected status and reason.

Cases marked **Method: direct API call** test the backend rule that the form normally blocks. Send them with curl or a REST client, for example:

```
curl -X POST https://xp1ld05jfe.execute-api.us-east-1.amazonaws.com/clockin \
  -H "Content-Type: application/json" \
  -d '{"employeeId":"EMP-10492","department":"Grocery","scheduledShiftStart":"07:44","clockInComment":""}'
```

Reading results: Results from the backend appear below the buttons as "Status", "Reason" (for Flagged and Rejected), "Recorded at", and "Confirmation Number" (Accepted and Flagged only). Form validation errors appear in red under the field, and the request is not sent.

Time zone: The system uses U.S. Central Time (America/Chicago). "current time - X min" means the shift started X minutes ago (late); "current time + X min" means the shift starts in X minutes (early).

## 3. Test Employees (Mock Data)

| Employee ID | Name | Status | Department |
| --- | --- | --- | --- |
| EMP-10492 | Jen Calderon | Active | Grocery |
| EMP-10577 | Marcus Reed | Active | Front End |
| EMP-20031 | Dana Ortiz | Inactive | Produce |
| EMP-30118 | Sam Patel | Active | Prepared Foods |

The full list is in `backend/lambda/index.js`. An open clock-in is not stored on the employee record; it happens when the same employee already has a saved clock-in for the same day.

## 4. Summary Matrix by Rule

| Rule | Primary Test Cases | Expected Result |
| --- | --- | --- |
| 1. Active Employee | TC-01 to TC-04 vs. TC-05, TC-06 | Active: allowed. Inactive or not found: Rejected. |
| 2. Department Match | TC-01 vs. TC-07 | Match: allowed. Mismatch: Rejected. |
| 3. On-Time Buffer | TC-01, TC-04, TC-08, TC-09 | Within ±15 min (15 exactly included): Accepted. No comment required. |
| 4. Outside the Window (BR-3/4) | TC-02, TC-03, TC-10, TC-11, TC-17 | More than 15 min early or late: Flagged. The form requires a comment; without one the backend still Flags and notes "(no comment provided)". |
| 5. Open Clock-In (BR-5) | TC-12 | Second clock-in by the same employee on the same day: Flagged, still saved. |
| 6. Input Validation | TC-13 to TC-18, TC-20 | Invalid or missing input: form blocked, or Rejected by the backend. |
| 7. Midnight Shifts | TC-19 | Shift and clock-in on opposite sides of midnight: minutes calculated correctly. |

## 5. Test Cases

### TC-01: Standard On-Time Clock-In (Happy Path)
- Category: Happy Path
- Input: EMP-10492 | Grocery | Shift Start: current time - 5 min | Comment: (blank)
- Expected: Accepted. No reason. Confirmation number returned.
- Local result (Lambda code): Accepted, no reason, confirmation number returned. PASS
- Deployed site: PASS (November 2 run)

### TC-02: Early Clock-In with Comment (>15 min early)
- Category: Edge Case / Flagged
- Input: EMP-10577 | Front End | Shift Start: current time + 20 min | Comment: Manager approved early start for truck unloading
- Expected: Flagged. Reason: Clock-in more than 15 minutes early.
- Local result (Lambda code): Flagged, "Clock-in more than 15 minutes early", confirmation number returned. PASS
- Deployed site: PASS (November 2 run)

### TC-03: Late Clock-In with Comment (>15 min late)
- Category: Edge Case / Flagged
- Input: EMP-10492 | Grocery | Shift Start: current time - 20 min | Comment: Flat tire on I-45, notified lead
- Expected: Flagged. Reason: Clock-in more than 15 minutes late.
- Local result (Lambda code): Flagged, "Clock-in more than 15 minutes late", confirmation number returned. PASS
- Deployed site: PASS (November 2 run)

### TC-04: Exact 15-Minute Late Boundary (No Comment Required)
- Category: Boundary
- Input: EMP-10492 | Grocery | Shift Start: current time - 15 min | Comment: (blank)
- Expected: Accepted. Exactly 15 minutes is inside the window.
- Local result (Lambda code): Accepted. PASS
- Deployed site: PASS (November 2 run)

### TC-05: Inactive Employee
- Category: Business Rule / Rejection
- Input: EMP-20031 | Produce | Shift Start: current time | Comment: (blank)
- Expected: Rejected. Reason: Employee is not active and cannot clock in.
- Local result (Lambda code): Rejected, "Employee is not active and cannot clock in.", not saved. PASS
- Deployed site: PASS (November 2 run)

### TC-06: Non-Existent Employee ID
- Category: Business Rule / Rejection
- Input: EMP-99999 | Grocery | Shift Start: current time | Comment: (blank)
- Expected: Rejected. Reason: Employee ID not found.
- Local result (Lambda code): Rejected, "Employee ID not found.", not saved. PASS
- Deployed site: PASS (November 2 run)

### TC-07: Department Mismatch
- Category: Business Rule / Rejection
- Input: EMP-10492 | Prepared Foods | Shift Start: current time | Comment: (blank)
- Expected: Rejected. Reason: Department does not match employee record.
- Local result (Lambda code): Rejected, "Department does not match employee record.", not saved. PASS
- Deployed site: PASS (November 2 run)

### TC-08: Early Within Buffer (15 min early, no comment)
- Category: Boundary
- Input: EMP-10577 | Front End | Shift Start: current time + 15 min | Comment: (blank)
- Expected: Accepted. Exactly 15 minutes early is inside the window.
- Local result (Lambda code): Accepted. PASS
- Deployed site: PASS (November 2 run)

### TC-09: Late Within Buffer (15 min late, no comment)
- Category: Boundary
- Input: EMP-10577 | Front End | Shift Start: current time - 15 min | Comment: (blank)
- Expected: Accepted. Exactly 15 minutes late is inside the window.
- Local result (Lambda code): Accepted. PASS
- Deployed site: PASS (November 2 run)

### TC-10: Early Outside Window Without Comment (16 min early)
- Category: Business Rule / Flagged
- Method: direct API call (the form blocks this and asks for a comment)
- Input: EMP-10577 | Front End | Shift Start: current time + 16 min | Comment: (blank)
- Expected: Flagged. Reason: Clock-in more than 15 minutes early (no comment provided).
- Local result (Lambda code): Flagged, "Clock-in more than 15 minutes early (no comment provided)", confirmation number returned. PASS
- Deployed site: re-test after redeploy

### TC-11: Late Outside Window Without Comment (16 min late)
- Category: Business Rule / Flagged
- Method: direct API call (the form blocks this and asks for a comment)
- Input: EMP-10492 | Grocery | Shift Start: current time - 16 min | Comment: (blank)
- Expected: Flagged. Reason: Clock-in more than 15 minutes late (no comment provided).
- Local result (Lambda code): Flagged, "Clock-in more than 15 minutes late (no comment provided)", confirmation number returned. PASS
- Deployed site: re-test after redeploy

### TC-12: Open Clock-In (second clock-in on the same day)
- Category: Business Rule / Flagged
- Input: EMP-30118 | Prepared Foods | Shift Start: current time | Comment: (blank). Submit once, then submit the same request again the same day.
- Expected: First submit Accepted. Second submit Flagged. Reason: Employee already has an open clock-in. Both are saved with their own confirmation numbers.
- Local result (Lambda code): second submit Flagged, "Employee already has an open clock-in.", confirmation number returned. PASS
- Deployed site: re-test after redeploy

### TC-13: Short Employee ID (<5 digits)
- Category: Form Validation
- Input: EMP-104 | Grocery | Shift Start: current time | Comment: (blank)
- Expected: Form validation error under the field: "Employee ID must be in the format EMP-12345." Submit blocked.
- Deployed site: PASS (November 2 run). Form validation error displayed; API request not sent.

### TC-14: Letters in Employee ID
- Category: Form Validation
- Input: EMP-1049A (typed into box) | Grocery | Shift Start: current time | Comment: (blank)
- Expected: Non-digit keystrokes are ignored.
- Deployed site: PASS (November 2 run). Input box rejects non-digit keystrokes; field stays EMP-1049 until a 5th digit is typed.

### TC-15: Missing Department
- Category: Form Validation
- Input: EMP-10492 | Department: (none selected) | Shift Start: current time | Comment: (blank)
- Expected: Form validation error under the field: "Department is required."
- Deployed site: PASS (November 2 run). Validation error displayed; API request not sent.

### TC-16: Missing Scheduled Shift Start Time
- Category: Form Validation
- Input: EMP-10492 | Grocery | Shift Start: (empty) | Comment: (blank)
- Expected: Form validation error under the field: "Shift Scheduled Time is required."
- Deployed site: PASS (November 2 run). Validation error displayed; API request not sent.

### TC-17: Whitespace-Only Comment When a Comment Is Needed
- Category: Form Validation / Business Rule
- Input: EMP-10492 | Grocery | Shift Start: current time - 20 min | Comment: "   " (spaces)
- Expected (form): Whitespace counts as no comment, so the form shows "A comment is required when clocking in more than 15 minutes early or late." and does not send the request.
- Expected (direct API call): Flagged. Reason: Clock-in more than 15 minutes late (no comment provided).
- Local result (Lambda code, direct call): Flagged, "Clock-in more than 15 minutes late (no comment provided)". PASS
- Deployed site: re-test after redeploy (both the form and the direct call)

### TC-18: Invalid Shift Time Format (replaces "shift more than 24 hours ahead")
- Category: Input Validation
- Method: direct API call (the time picker always sends HH:MM)
- Input: EMP-10492 | Grocery | Shift Start: "8:00" (missing leading zero) | Comment: (blank)
- Expected: Rejected. Reason: Shift Scheduled Time must be in HH:MM format.
- Local result (Lambda code): Rejected, "Shift Scheduled Time must be in HH:MM format.", HTTP 400. PASS
- Deployed site: re-test after redeploy

### TC-19: Shift Crossing Midnight (replaces "shift more than 24 hours ago")
- Category: Edge Case
- Input: EMP-10492 | Grocery | Shift Start: 11:55 PM, clock-in at 12:05 AM | Comment: (blank)
- Expected: Accepted. Calculated as 10 minutes late, not 23 hours 50 minutes early.
- Local result (Lambda code): Accepted, 10 minutes late (automated test "Accepted: 23:55 shift, clock-in at 00:05" in test-lambda.js). PASS
- Deployed site: re-test after redeploy (must be run near midnight)

### TC-20: Maximum Comment Length (250 Characters)
- Category: Boundary / Input Validation
- Input: EMP-10492 | Grocery | Shift Start: current time - 20 min | Comment: 250-character string
- Expected: Flagged. Reason: Clock-in more than 15 minutes late. Full comment saved.
- Local result (Lambda code): Flagged, "Clock-in more than 15 minutes late", confirmation number returned. PASS
- Deployed site: PASS (November 2 run)

## 6. Summary

- Lambda code, run locally on December 2, 2026: every backend case (TC-01 to TC-12 and TC-17 to TC-20) passed against the aligned rules. Automated suite: `npm run test:lambda`.
- Deployed site: TC-01 to TC-09, TC-13 to TC-16, and TC-20 passed on November 2 and are unchanged. TC-10, TC-11, TC-12, TC-17, TC-18, and TC-19 must be re-run after the updated Lambda is deployed.
