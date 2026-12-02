const CLOCK_IN_WINDOW_MINUTES = 15;

// Employee IDs are EMP- followed by exactly 5 digits (for example EMP-12345).
function isEmployeeIdValid(id) {
  return /^EMP-\d{5}$/.test(String(id).trim());
}

// Scheduled Shift Start is required (HTML time input uses HH:MM).
function isScheduledShiftStartValid(timeValue) {
  return String(timeValue || "").trim() !== "";
}

// Negative minutes = early; positive minutes = late.
function isWithinClockInWindow(minutesFromShiftStart) {
  return Number.isInteger(minutesFromShiftStart) &&
    Math.abs(minutesFromShiftStart) <= CLOCK_IN_WINDOW_MINUTES;
}

// ==========================================
// Page Behavior
// ==========================================

// The HTML loads this script with defer.
const form = document.querySelector("#clockInForm");
const employeeId = document.querySelector("#employeeId");
const departmentSelect = document.querySelector("#department");
const scheduledShiftStart = document.querySelector("#scheduledShiftStart");
const clockInTime = document.querySelector("#clockInTime");
const clockInComment = document.querySelector("#clockInComment");
const formMessage = document.querySelector("#formMessage");
const responseMessage = document.querySelector("#responseMessage");

// ==========================================
// Employee ID Live Validation
// ==========================================

const EMPLOYEE_ID_PREFIX = "EMP-";

function digitsOnly(value) {
  return String(value).replace(/\D/g, "");
}

function withEmployeeIdPrefix(raw) {
  const value = String(raw);
  const upper = value.toUpperCase();

  if (upper === "" || EMPLOYEE_ID_PREFIX.startsWith(upper) || "EMP".startsWith(upper)) {
    return EMPLOYEE_ID_PREFIX;
  }

  let rest;
  if (upper.startsWith(EMPLOYEE_ID_PREFIX)) {
    rest = value.slice(EMPLOYEE_ID_PREFIX.length);
  } else if (upper.startsWith("EMP")) {
    rest = value.slice(3);
  } else {
    rest = value;
  }

  return EMPLOYEE_ID_PREFIX + digitsOnly(rest);
}

function applyEmployeeIdPrefix() {
  const previous = employeeId.value;
  const start = employeeId.selectionStart;
  const next = withEmployeeIdPrefix(previous);

  if (next === previous) {
    return;
  }

  employeeId.value = next;
  const inserted = next.length - previous.length;
  const caret = Math.max(EMPLOYEE_ID_PREFIX.length, (start ?? next.length) + inserted);
  employeeId.setSelectionRange(caret, caret);
}

if (employeeId) {
  employeeId.addEventListener("focus", () => {
    if (employeeId.value.trim() === "") {
      employeeId.value = EMPLOYEE_ID_PREFIX;
      employeeId.setSelectionRange(EMPLOYEE_ID_PREFIX.length, EMPLOYEE_ID_PREFIX.length);
    }
  });

  employeeId.addEventListener("keydown", (event) => {
    const start = employeeId.selectionStart;
    const end = employeeId.selectionEnd;
    const hasSelection = start !== end;
    const prefixLength = EMPLOYEE_ID_PREFIX.length;
    const usingShortcut = event.ctrlKey || event.metaKey || event.altKey;

    if (event.key === "Backspace" && !hasSelection && start <= prefixLength) {
      event.preventDefault();
      return;
    }

    if (event.key === "Delete" && !hasSelection && start < prefixLength) {
      event.preventDefault();
      return;
    }

    if ((event.key === "Backspace" || event.key === "Delete") && hasSelection && start < prefixLength) {
      event.preventDefault();
      employeeId.value = EMPLOYEE_ID_PREFIX + digitsOnly(employeeId.value.slice(Math.max(end, prefixLength)));
      employeeId.setSelectionRange(prefixLength, prefixLength);
      return;
    }

    if (!usingShortcut && event.key.length === 1 && !/^\d$/.test(event.key)) {
      event.preventDefault();
    }
  });

  employeeId.addEventListener("input", () => {
    applyEmployeeIdPrefix();

    const id = employeeId.value.trim();

    if (!id || id === EMPLOYEE_ID_PREFIX) {
      setFieldError(employeeId, "Employee ID is required.");
    } else if (!isEmployeeIdValid(id)) {
      setFieldError(employeeId, "Employee ID must be in the format EMP-12345.");
    } else {
      setFieldError(employeeId, "");
    }
  });
}

// Auto-fill "EMP-" as soon as the page opens
if (employeeId && employeeId.value.trim() === "") {
  employeeId.value = EMPLOYEE_ID_PREFIX;
}

// ==========================================
// AWS Checkpoint: live clock, validation, result display
// ==========================================

// Shows the current time in the read-only Clock-In Time box and returns
// that moment, so the submitted clockInTime matches what the employee saw.
function updateClockDisplay() {
  const now = new Date();
  if (!clockInTime) return now;

  clockInTime.value = now.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit"
  });
  return now;
}

// ISO 8601 with the local timezone offset, for example
// 2026-12-02T08:04:00-06:00 (the API contract's clockInTime format).
function toIsoWithOffset(date) {
  const pad = (value) => String(Math.floor(Math.abs(value))).padStart(2, "0");
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? "+" : "-";

  return date.getFullYear() + "-" +
    pad(date.getMonth() + 1) + "-" +
    pad(date.getDate()) + "T" +
    pad(date.getHours()) + ":" +
    pad(date.getMinutes()) + ":" +
    pad(date.getSeconds()) +
    sign + pad(offsetMinutes / 60) + ":" + pad(offsetMinutes % 60);
}

updateClockDisplay();                       // show it right away
setInterval(updateClockDisplay, 60 * 1000); // then refresh every minute

// Whole minutes between the clock-in moment and the shift start.
// Negative = early, positive = late. Exactly 15 is allowed; 16 is not.
function getMinutesFromShiftStart(shiftValue, now = new Date()) {
  const [shiftHour, shiftMinute] = shiftValue.split(":").map(Number);
  let diff = (now.getHours() * 60 + now.getMinutes()) - (shiftHour * 60 + shiftMinute);

  // Handle shifts that cross midnight (for example 11:55 PM vs 12:05 AM).
  if (diff > 720) diff -= 1440;
  if (diff < -720) diff += 1440;
  return diff;
}

// Shows (or clears) the red message under one box.
// Each box has a matching <p id="...Error"> in the HTML, for example employeeIdError.
function setFieldError(input, message) {
  if (!input) return;

  const errorBox = document.querySelector("#" + input.id + "Error");
  if (errorBox) {
    errorBox.textContent = message;
  }

  input.classList.toggle("input-error", message !== "");
  input.setAttribute("aria-invalid", message !== "" ? "true" : "false");
}

// Returns a list of problems, each with the box it belongs to and its message.
// An empty list means the form is valid.
// This only checks the form. It never decides Accepted, Flagged, or Rejected;
// that status always comes from the server response.
function validateClockIn(clockInMoment) {
  const errors = [];
  const id = employeeId.value.trim();
  const comment = clockInComment.value.trim();

  // Employee ID: required, then EMP- plus 5 digits
  if (id === "" || id === EMPLOYEE_ID_PREFIX) {
    errors.push({ field: employeeId, message: "Employee ID is required." });
  } else if (!isEmployeeIdValid(id)) {
    errors.push({ field: employeeId, message: "Employee ID must be in the format EMP-12345." });
  }

  // Department: the empty first option means nothing was chosen
  if (!departmentSelect || departmentSelect.value === "") {
    errors.push({ field: departmentSelect, message: "Department is required." });
  }

  // Shift start, then rule 3: more than 15 minutes early or late needs a
  // comment before submitting. A missing comment is a field error under the
  // comment box, not a status. The backend will mark the clock-in Flagged.
  if (!isScheduledShiftStartValid(scheduledShiftStart.value)) {
    errors.push({ field: scheduledShiftStart, message: "Shift Scheduled Time is required." });
  } else if (
    !isWithinClockInWindow(getMinutesFromShiftStart(scheduledShiftStart.value, clockInMoment)) &&
    comment === ""
  ) {
    errors.push({
      field: clockInComment,
      message: "Please add a comment explaining why you're clocking in more than 15 minutes early or late."
    });
  }

  // Comment length (maxlength also blocks typing; this is the safety net)
  if (clockInComment.value.length > 250) {
    errors.push({ field: clockInComment, message: "Comment must be 250 characters or fewer." });
  }

  return errors;
}

// Clears every box's message, then shows each new one under its own box.
function showFormErrors(errors) {
  [employeeId, departmentSelect, scheduledShiftStart, clockInComment].forEach((field) => {
    setFieldError(field, "");
  });

  errors.forEach((error) => {
    setFieldError(error.field, error.message);
  });

  // Short note under the buttons when anything needs fixing.
  formMessage.textContent = errors.length > 0 ? "Please fix the errors above and try again." : "";
}

// Clear a box's message as soon as the person changes that box.
if (departmentSelect) {
  departmentSelect.addEventListener("change", () => setFieldError(departmentSelect, ""));
}
if (scheduledShiftStart) {
  scheduledShiftStart.addEventListener("input", () => setFieldError(scheduledShiftStart, ""));
}
if (clockInComment) {
  clockInComment.addEventListener("input", () => setFieldError(clockInComment, ""));
}

// Shows a neutral banner when the request could not be completed (the
// server is not running, fetch failed, or the response was not 2xx).
// This is not a clock-in result, so it is never labeled "Rejected".
function showConnectionError() {
  responseMessage.textContent = "";
  responseMessage.className = "status-connection";

  const line = document.createElement("p");
  const strong = document.createElement("strong");
  strong.textContent = "Connection error: ";
  line.appendChild(strong);
  line.appendChild(document.createTextNode(
    "couldn't reach the clock-in server. Please try again."
  ));
  responseMessage.appendChild(line);
}

// Shows the backend result. app.js never picks the status itself.
// status: "Accepted", "Flagged", or "Rejected" (clockInStatus from the server)
// reason: statusReason from the server (empty when Accepted)
// details: the rest of the response body; extra fields are ignored except
//          the optional clockInTimestamp and confirmationNumber
function showResult(status, reason, details) {
  // A body without a known status is not a real result, so it is shown as
  // a connection problem instead of being relabeled "Rejected".
  if (!["Accepted", "Flagged", "Rejected"].includes(status)) {
    showConnectionError();
    return;
  }

  responseMessage.textContent = "";
  responseMessage.className = "status-" + status.toLowerCase();

  const statusLine = document.createElement("p");
  const strong = document.createElement("strong");
  strong.textContent = "Status: " + status;
  statusLine.appendChild(strong);
  responseMessage.appendChild(statusLine);

  if (reason) {
    const reasonLine = document.createElement("p");
    reasonLine.textContent = "Reason: " + reason;
    responseMessage.appendChild(reasonLine);
  }

  // The backend sets the official time, so show it if it was returned.
  if (details && details.clockInTimestamp) {
    const timeLine = document.createElement("p");
    timeLine.textContent = "Recorded at: " + details.clockInTimestamp;
    responseMessage.appendChild(timeLine);
  }

  // Show the confirmation number so the employee can look up this clock-in later.
  if (details && details.confirmationNumber) {
    const confirmationLine = document.createElement("p");
    confirmationLine.textContent = "Confirmation Number: " + details.confirmationNumber;
    responseMessage.appendChild(confirmationLine);
  }
}

// ==========================================
// Clock-In Form Submission
// ==========================================

if (form && employeeId) {

  // Allows JavaScript to show validation messages.
  form.noValidate = true;

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const clockInMoment = updateClockDisplay(); // the time of this submit
    responseMessage.textContent = "";
    responseMessage.className = "";

    const errors = validateClockIn(clockInMoment);
    showFormErrors(errors);
    if (errors.length > 0) {
      return; // stop here: do not call the backend with bad data
    }

    // Exactly the four fields in the API contract. Scheduled shift start is
    // only used above for the comment check; the backend looks up the shift.
    const data = {
      employeeId: employeeId.value.trim(),
      department: departmentSelect.value,
      clockInTime: toIsoWithOffset(clockInMoment),
      clockInComment: clockInComment.value.trim()
    };

    if (typeof submitClockIn === "function") {
      submitClockIn(data);
    } else {
      console.log(data); // fallback if api.js did not load
    }
  });

  // ==========================================
  // Reset Form
  // ==========================================

  form.addEventListener("reset", () => {
    // Native reset clears form inputs; clear our messages after the
    // browser finishes resetting.
    setTimeout(() => {
      formMessage.textContent = "";
      responseMessage.textContent = "";
      responseMessage.className = "";
      showFormErrors([]);   // clears every box's message
      employeeId.value = EMPLOYEE_ID_PREFIX; // a native reset empties the ID box
      updateClockDisplay(); // a native reset empties the clock box
    }, 0);
  });

 // ==========================================
 // Milestone 4: Retrieve Clock-In Transaction
 // ==========================================

 const lookupForm = document.querySelector("#lookupForm");
 const lookupResult = document.querySelector("#lookupResult");
 const lookupButton = document.querySelector("#lookupButton");
 const confirmationInput = document.querySelector("#confirmationNumber");
 
 if (lookupForm && lookupResult && confirmationInput) {
   lookupForm.addEventListener("submit", async (event) => {
     event.preventDefault();
 
     const confirmationNumber = confirmationInput.value.trim();
 
     lookupResult.textContent = "";
     lookupResult.className = "";
 
     if (!confirmationNumber) {
       lookupResult.textContent = "Please enter a confirmation number.";
       lookupResult.className = "status-rejected";
       return;
     }
 
     if (lookupButton) lookupButton.disabled = true;
     lookupResult.textContent = "Searching for transaction...";
 
     try {
       const result = await lookupClockIn(confirmationNumber);
       const transaction = result.transaction;
 
       if (!transaction) {
         throw new Error("No transaction data was returned.");
       }
 
       lookupResult.textContent = "";
 
       const fields = [
         ["Confirmation Number", transaction.confirmationNumber],
         ["Employee ID", transaction.employeeId],
         ["Department", transaction.department],
         ["Clock-In Date", transaction.clockInDate],
         ["Clock-In Time", transaction.clockInTimestamp],
         ["Status", transaction.clockInStatus],
         ["Reason", transaction.statusReason]
       ];
 
       fields.forEach(([label, value]) => {
         if (value === undefined || value === null || value === "") {
           return;
         }
 
         const line = document.createElement("p");
         const strong = document.createElement("strong");
 
         strong.textContent = label + ": ";
         line.appendChild(strong);
         line.appendChild(document.createTextNode(String(value)));
 
         lookupResult.appendChild(line);
       });
 
       lookupResult.className = "status-" +
         String(transaction.clockInStatus || "accepted").toLowerCase();
 
     } catch (error) {
       lookupResult.textContent = error.message ||
         "Unable to retrieve the transaction.";
       lookupResult.className = "status-rejected";
     } finally {
       if (lookupButton) lookupButton.disabled = false;
     }
   });
 }
}
