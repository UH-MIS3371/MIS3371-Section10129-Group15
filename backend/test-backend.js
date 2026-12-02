// backend/test-backend.js
// Runs processClockIn() against a named set of test requests.
// Run locally with: npm run test:backend   (or: node backend/test-backend.js)
// Every test uses a fixed time, so results are the same on any day.
// Each test lists the expected status and reason, then compares them to the
// actual result. The script exits with code 1 if any test fails.

const { processClockIn } = require("./backend.js");

// Fixed test time: 2026-12-02 at 8:00 AM Central (14:00 UTC).
const NOW = new Date("2026-12-02T14:00:00Z");

// A valid starting request. Each test copies it and changes only what it needs.
// EMP-10492 is Jen Calderon, Active, Grocery.
const baseRequest = {
  employeeId: "EMP-10492",
  department: "Grocery",
  scheduledShiftStart: "08:00",
  clockInComment: ""
};

// Test types: valid, boundary, business rule, invalid.
const tests = [
  // VALID cases
  {
    id: "T-01", type: "valid", name: "On time (shift 08:00, clock-in 08:00)",
    request: { ...baseRequest },
    expectedStatus: "Accepted", expectedReason: ""
  },
  {
    id: "T-02", type: "valid", name: "Exactly 250-character comment is not rejected for length",
    request: { ...baseRequest, clockInComment: "A".repeat(250) },
    expectedStatus: "Accepted", expectedReason: ""
  },

  // BOUNDARY cases (around the 15 minute window)
  {
    id: "T-03", type: "boundary", name: "Exactly 15 min late (shift 07:45)",
    request: { ...baseRequest, scheduledShiftStart: "07:45" },
    expectedStatus: "Accepted", expectedReason: ""
  },
  {
    id: "T-04", type: "boundary", name: "16 min late with comment (shift 07:44)",
    request: { ...baseRequest, scheduledShiftStart: "07:44", clockInComment: "Traffic delay" },
    expectedStatus: "Flagged", expectedReason: "Clock-in more than 15 minutes late"
  },
  {
    id: "T-05", type: "boundary", name: "Exactly 15 min early (shift 08:15)",
    request: { ...baseRequest, scheduledShiftStart: "08:15" },
    expectedStatus: "Accepted", expectedReason: ""
  },
  {
    id: "T-06", type: "boundary", name: "16 min early with comment (shift 08:16)",
    request: { ...baseRequest, scheduledShiftStart: "08:16", clockInComment: "Covering an early delivery" },
    expectedStatus: "Flagged", expectedReason: "Clock-in more than 15 minutes early"
  },
  {
    id: "T-07", type: "boundary", name: "Shift crosses midnight (shift 23:55, clock-in 00:05)",
    request: { ...baseRequest, scheduledShiftStart: "23:55" },
    context: { now: new Date("2026-12-03T06:05:00Z") },
    expectedStatus: "Accepted", expectedReason: "", expectedMinutes: 10
  },

  // BUSINESS RULE cases
  {
    id: "T-08", type: "business rule", name: "16 min late with no comment (Flagged, not Rejected)",
    request: { ...baseRequest, scheduledShiftStart: "07:44" },
    expectedStatus: "Flagged", expectedReason: "Clock-in more than 15 minutes late (no comment provided)"
  },
  {
    id: "T-09", type: "business rule", name: "16 min late with a comment of only spaces counts as no comment",
    request: { ...baseRequest, scheduledShiftStart: "07:44", clockInComment: "   " },
    expectedStatus: "Flagged", expectedReason: "Clock-in more than 15 minutes late (no comment provided)"
  },
  {
    id: "T-10", type: "business rule", name: "Employee already has an open clock-in",
    request: { ...baseRequest },
    context: { now: NOW, hasOpenClockIn: true },
    expectedStatus: "Flagged", expectedReason: "Employee already has an open clock-in."
  },
  {
    id: "T-11", type: "business rule", name: "Inactive employee (EMP-20031, Produce)",
    request: { ...baseRequest, employeeId: "EMP-20031", department: "Produce" },
    expectedStatus: "Rejected", expectedReason: "Employee is not active and cannot clock in."
  },
  {
    id: "T-12", type: "business rule", name: "Department does not match record (EMP-10492, Produce)",
    request: { ...baseRequest, department: "Produce" },
    expectedStatus: "Rejected", expectedReason: "Department does not match employee record."
  },
  {
    id: "T-13", type: "business rule", name: "Inactive AND open clock-in (Rejected wins)",
    request: { ...baseRequest, employeeId: "EMP-20031", department: "Produce" },
    context: { now: NOW, hasOpenClockIn: true },
    expectedStatus: "Rejected", expectedReason: "Employee is not active and cannot clock in."
  },

  // INVALID cases
  {
    id: "T-14", type: "invalid", name: "Unknown employee ID (EMP-99999)",
    request: { ...baseRequest, employeeId: "EMP-99999" },
    expectedStatus: "Rejected", expectedReason: "Employee ID not found."
  },
  {
    id: "T-15", type: "invalid", name: "ID format: digits only (10492)",
    request: { ...baseRequest, employeeId: "10492" },
    expectedStatus: "Rejected", expectedReason: "Employee ID must be in the format EMP-12345."
  },
  {
    id: "T-16", type: "invalid", name: "ID format: too few digits (EMP-123)",
    request: { ...baseRequest, employeeId: "EMP-123" },
    expectedStatus: "Rejected", expectedReason: "Employee ID must be in the format EMP-12345."
  },
  {
    id: "T-17", type: "invalid", name: "ID format: lowercase prefix (emp-10492)",
    request: { ...baseRequest, employeeId: "emp-10492" },
    expectedStatus: "Rejected", expectedReason: "Employee ID must be in the format EMP-12345."
  },
  {
    id: "T-18", type: "invalid", name: "Missing employee ID",
    request: { ...baseRequest, employeeId: "" },
    expectedStatus: "Rejected", expectedReason: "Employee ID is required."
  },
  {
    id: "T-19", type: "invalid", name: "Missing department",
    request: { ...baseRequest, department: "" },
    expectedStatus: "Rejected", expectedReason: "Department is required."
  },
  {
    id: "T-20", type: "invalid", name: "Missing shift start time",
    request: { ...baseRequest, scheduledShiftStart: "" },
    expectedStatus: "Rejected", expectedReason: "Shift Scheduled Time is required."
  },
  {
    id: "T-21", type: "invalid", name: "Shift start not HH:MM (8:00)",
    request: { ...baseRequest, scheduledShiftStart: "8:00" },
    expectedStatus: "Rejected", expectedReason: "Shift Scheduled Time must be in HH:MM format."
  },
  {
    id: "T-22", type: "invalid", name: "251-character comment",
    request: { ...baseRequest, clockInComment: "A".repeat(251) },
    expectedStatus: "Rejected", expectedReason: "Comment must be 250 characters or fewer."
  }
];

let passedCount = 0;

for (const test of tests) {
  const result = processClockIn(test.request, test.context || { now: NOW });
  const passed = result.clockInStatus === test.expectedStatus &&
    result.statusReason === test.expectedReason &&
    (test.expectedMinutes === undefined || result.minutesFromShiftStart === test.expectedMinutes);
  if (passed) passedCount++;

  console.log("\n--- " + test.id + " " + test.name + " [" + test.type + "] ---");
  console.log("Expected: " + test.expectedStatus + " | " + (test.expectedReason || "(none)"));
  console.log("Actual:   " + result.clockInStatus + " | " + (result.statusReason || "(none)"));
  console.log("Minutes from shift start: " + result.minutesFromShiftStart);
  console.log("Result: " + (passed ? "PASS" : "FAIL"));
}

console.log("\n=== " + passedCount + " of " + tests.length + " tests passed ===");
if (passedCount !== tests.length) process.exitCode = 1;
