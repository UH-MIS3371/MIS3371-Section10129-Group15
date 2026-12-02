// backend/backend.js
// Trusted clock-in processing logic.
// This file receives a plain JavaScript object. It does NOT use the DOM,
// fetch, or a database, so nothing here is saved. server.js calls it for
// POST /api/clockin, and backend/test-backend.js tests it.
//
// processClockIn(request, context)
//   request = { employeeId, department, scheduledShiftStart, clockInComment }
//   context = { now, hasOpenClockIn }   (both optional)
//     now:            a Date, default new Date(). Tests pass a fixed date.
//     hasOpenClockIn: boolean, default false. server.js sets it to true when
//                     the employee already clocked in today.

// Business rule values kept in named constants (no "magic numbers").
const CLOCK_IN_WINDOW_MINUTES = 15;
const MAX_COMMENT_LENGTH = 250;
const TIME_ZONE = "America/Chicago";

// Mock employee records (same list as backend/lambda/index.js).
// Employment status and department come from here, not from the browser.
const employees = {
  "EMP-10492": { name: "Jen Calderon", department: "Grocery", status: "Active" },
  "EMP-10577": { name: "Marcus Reed", department: "Front End", status: "Active" },
  "EMP-20031": { name: "Dana Ortiz", department: "Produce", status: "Inactive" },
  "EMP-30118": { name: "Sam Patel", department: "Prepared Foods", status: "Active" },
  "EMP-40215": { name: "Ava Nguyen", department: "Produce", status: "Active" },
  "EMP-40388": { name: "Luis Romero", department: "Grocery", status: "Active" },
  "EMP-40512": { name: "Kayla Brooks", department: "Front End", status: "Active" },
  "EMP-40637": { name: "Omar Haddad", department: "Prepared Foods", status: "Active" },
  "EMP-40741": { name: "Grace Kim", department: "Produce", status: "Active" },
  "EMP-40856": { name: "Tyler Jensen", department: "Grocery", status: "Active" },
  "EMP-40963": { name: "Nina Alvarez", department: "Front End", status: "Active" }
};

// Employee ID must be "EMP-" followed by exactly 5 digits (same as app.js).
function isEmployeeIdFormatValid(employeeId) {
  return /^EMP-\d{5}$/.test(employeeId);
}

// Scheduled shift start must be 24-hour HH:MM, for example "08:00".
function isShiftTimeValid(shiftTime) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(shiftTime);
}

// True when a value is missing, not text, or only spaces.
function isBlank(value) {
  return typeof value !== "string" || value.trim() === "";
}

// Formats a Date in Central time. Created once and reused on every call.
const chicagoFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23"
});

// Returns the date (YYYY-MM-DD) and time (HH:MM) of a Date in Central time.
function getChicagoTime(now) {
  const parts = chicagoFormatter.formatToParts(now);

  const values = {};
  for (const part of parts) values[part.type] = part.value;

  return {
    date: values.year + "-" + values.month + "-" + values.day,
    time: values.hour + ":" + values.minute
  };
}

// Converts a 24-hour time string like "08:04" into minutes after midnight.
function timeToMinutes(timeString) {
  const parts = timeString.split(":");
  return Number(parts[0]) * 60 + Number(parts[1]);
}

// Builds the structured result that the rest of the system can read.
// Only Accepted counts as success. Flagged and Rejected need follow up.
function buildResult(clockInStatus, statusReason, minutesFromShiftStart, clockInTimestamp, employeeName) {
  return {
    success: clockInStatus === "Accepted",
    clockInStatus: clockInStatus,
    statusReason: statusReason,
    minutesFromShiftStart: minutesFromShiftStart,
    clockInTimestamp: clockInTimestamp,
    employeeName: employeeName,
    // Created by the system (generated, but NOT stored here).
    requestId: "REQ-" + Date.now()
  };
}

// Main function: one transaction object in, one result object out.
// Rules are checked in order and the first failure wins. Every Rejected
// rule (1 to 9) runs before the Flagged rules (10 and 11), so if more than
// one rule applies, Rejected always wins.
function processClockIn(request, context) {
  const input = request && typeof request === "object" ? request : {};
  const options = context || {};
  const now = options.now instanceof Date ? options.now : new Date();
  const hasOpenClockIn = options.hasOpenClockIn === true;

  // The clock-in time comes from the server clock, in Central time.
  const chicago = getChicagoTime(now);
  const clockInTimestamp = chicago.date + "T" + chicago.time + ":00";
  const reject = (reason, name) =>
    buildResult("Rejected", reason, null, clockInTimestamp, name || "");

  const employeeId = input.employeeId;
  const department = input.department;
  const shiftStart = input.scheduledShiftStart;
  const comment = typeof input.clockInComment === "string" ? input.clockInComment : "";

  // Rules 1 to 3: required fields.
  if (isBlank(employeeId)) return reject("Employee ID is required.");
  if (isBlank(department)) return reject("Department is required.");
  if (isBlank(shiftStart)) return reject("Shift Scheduled Time is required.");

  // Rule 4: Employee ID format.
  if (!isEmployeeIdFormatValid(employeeId)) {
    return reject("Employee ID must be in the format EMP-12345.");
  }

  // Rule 5: the employee must exist in the records.
  const employee = employees[employeeId];
  if (!employee) return reject("Employee ID not found.");

  // Rule 6: the employee must be Active.
  if (employee.status !== "Active") {
    return reject("Employee is not active and cannot clock in.", employee.name);
  }

  // Rule 7: the department must match the employee record.
  if (department !== employee.department) {
    return reject("Department does not match employee record.", employee.name);
  }

  // Rule 8: shift start must be HH:MM.
  if (!isShiftTimeValid(shiftStart)) {
    return reject("Shift Scheduled Time must be in HH:MM format.", employee.name);
  }

  // Rule 9: comment length limit.
  if (comment.length > MAX_COMMENT_LENGTH) {
    return reject("Comment must be 250 characters or fewer.", employee.name);
  }

  // Calculated by the backend, not trusted from the browser.
  // Negative = early, positive = late.
  let minutesFromShiftStart = timeToMinutes(chicago.time) - timeToMinutes(shiftStart);

  // Shifts that cross midnight (for example a 23:55 shift and a 00:05 clock-in).
  if (minutesFromShiftStart > 720) minutesFromShiftStart -= 1440;
  if (minutesFromShiftStart < -720) minutesFromShiftStart += 1440;

  // Rule 10: an open clock-in would create a duplicate, so Flagged (BR-5).
  if (hasOpenClockIn) {
    return buildResult(
      "Flagged",
      "Employee already has an open clock-in.",
      minutesFromShiftStart,
      clockInTimestamp,
      employee.name
    );
  }

  // Rule 11: more than 15 minutes early or late is Flagged (BR-3, BR-4).
  // Exactly 15 minutes is allowed because the rule says "more than".
  // A missing comment never causes Rejected; it is noted in statusReason.
  if (Math.abs(minutesFromShiftStart) > CLOCK_IN_WINDOW_MINUTES) {
    const direction = minutesFromShiftStart < 0 ? "early" : "late";
    let reason = "Clock-in more than 15 minutes " + direction;
    if (comment.trim() === "") reason += " (no comment provided)";
    return buildResult("Flagged", reason, minutesFromShiftStart, clockInTimestamp, employee.name);
  }

  // Rule 12: all rules passed.
  return buildResult("Accepted", "", minutesFromShiftStart, clockInTimestamp, employee.name);
}

// Lets server.js and test-backend.js use this function.
module.exports = { processClockIn };
