// server.js
// HALLE Clock-In System, MIS 3371 Group 15
//
// Local Express server for the three-tier flow:
//   Browser (index.html, app.js, api.js)
//     -> POST /api/clockin  (this file)
//       -> backend/backend.js processClockIn()  (business rules)
//     <- JSON result
//
// Run it with:  npm install   then   npm start
// Then open:    http://localhost:3000
//
// Data tier: clock-ins are kept in memory while the server runs, so a
// restart clears them. The deployed AWS version (backend/lambda) saves
// to DynamoDB instead.

"use strict";

const crypto = require("node:crypto");
const path = require("node:path");
const express = require("express");

const PORT = Number(process.env.PORT) || 3000;
const TIME_ZONE = "America/Chicago";

// Only these files are served to the browser. Everything else in the repo
// (backend/, node_modules/, Documents/, package.json) stays private.
const FRONTEND_FILES = ["index.html", "app.js", "api.js", "style.css"];

// Today's date in Central Time, as YYYY-MM-DD.
// Used to decide whether an employee already has an open clock-in today.
function getChicagoDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(now);

  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

// Example: HC-20261202-7F3A9C2B (same format as the AWS version).
function generateConfirmationNumber(clockInDate) {
  const random = crypto.randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase();
  return `HC-${clockInDate.replace(/-/g, "")}-${random}`;
}

// Builds the Express app. Options let the tests pass in a fixed clock or a
// stand-in backend; normal use needs no options.
function createApp(options = {}) {
  const backend = options.backend || require("./backend/backend.js");
  const getNow = options.now || (() => new Date());

  // In-memory transaction log: confirmationNumber -> saved record.
  const clockIns = new Map();

  function hasOpenClockIn(employeeId, clockInDate) {
    for (const record of clockIns.values()) {
      if (record.employeeId === employeeId && record.clockInDate === clockInDate) {
        return true;
      }
    }
    return false;
  }

  const app = express();
  app.use(express.json({ limit: "10kb" }));

  // ---------- Frontend files ----------
  app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "index.html"));
  });

  for (const file of FRONTEND_FILES) {
    app.get("/" + file, (req, res) => {
      res.sendFile(path.join(__dirname, file));
    });
  }

  // ---------- POST /api/clockin ----------
  // Body: { employeeId, department, scheduledShiftStart, clockInComment }
  // Always answers 200 with the backend's result when the request was
  // processed, including Rejected results. Non-200 means the server itself
  // had a problem, which the browser shows as a connection error.
  app.post("/api/clockin", (req, res) => {
    const request = req.body && typeof req.body === "object" && !Array.isArray(req.body)
      ? req.body
      : {};

    const now = getNow();
    const clockInDate = getChicagoDate(now);
    const employeeId = typeof request.employeeId === "string" ? request.employeeId.trim() : "";

    // Trusted context from the server, never from the browser.
    const context = {
      now,
      hasOpenClockIn: employeeId !== "" && hasOpenClockIn(employeeId, clockInDate)
    };

    const result = backend.processClockIn(request, context);

    // Accepted and Flagged clock-ins are saved and get a confirmation number.
    // Rejected clock-ins are not saved.
    let confirmationNumber = null;
    if (result.clockInStatus === "Accepted" || result.clockInStatus === "Flagged") {
      confirmationNumber = generateConfirmationNumber(clockInDate);
      clockIns.set(confirmationNumber, {
        confirmationNumber,
        employeeId,
        employeeName: result.employeeName || "",
        department: request.department,
        scheduledShiftStart: request.scheduledShiftStart,
        clockInComment: typeof request.clockInComment === "string" ? request.clockInComment.trim() : "",
        clockInDate,
        clockInTimestamp: result.clockInTimestamp,
        clockInStatus: result.clockInStatus,
        statusReason: result.statusReason,
        minutesFromShiftStart: result.minutesFromShiftStart,
        createdAt: now.toISOString()
      });
    }

    res.status(200).json({ confirmationNumber, ...result });
  });

  // ---------- GET /api/clockin/:confirmationNumber ----------
  // Looks up a saved clock-in (used by "Find Your Clock-In Transaction").
  app.get("/api/clockin/:confirmationNumber", (req, res) => {
    const confirmationNumber = String(req.params.confirmationNumber || "").trim().toUpperCase();
    const transaction = clockIns.get(confirmationNumber);

    if (!transaction) {
      return res.status(404).json({ message: "No clock-in was found for that confirmation number." });
    }

    return res.status(200).json({ transaction });
  });

  // Unknown API routes answer with JSON, not an HTML page.
  app.use("/api", (req, res) => {
    res.status(404).json({ error: "Not found" });
  });

  // Bad JSON body or an unexpected error inside the backend.
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err.type === "entity.parse.failed") {
      return res.status(400).json({ error: "Request body must be valid JSON." });
    }
    console.error("Server error:", err);
    return res.status(500).json({ error: "The clock-in server had a problem. Please try again." });
  });

  return app;
}

// Start listening only when run directly (npm start), not when the tests load this file.
if (require.main === module) {
  createApp().listen(PORT, () => {
    console.log(`HALLE Clock-In running at http://localhost:${PORT}`);
  });
}

module.exports = { createApp, getChicagoDate, generateConfirmationNumber };
