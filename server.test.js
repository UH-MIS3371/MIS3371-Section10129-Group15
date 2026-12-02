// server.test.js
// Tests for the local Express server (server.js). Run with: npm run test:server
//
// The business rules are tested in backend/test-backend.js. These tests use a
// small stand-in backend so they only check what the server is responsible for:
// routes, saving, the open clock-in check, lookups, and error responses.

"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createApp, getChicagoDate } = require("./server");

// 8:00 AM Central, December 2, 2026.
const NOW = new Date("2026-12-02T14:00:00Z");

const VALID_REQUEST = {
  employeeId: "EMP-10492",
  department: "Grocery",
  scheduledShiftStart: "08:00",
  clockInComment: ""
};

// Stand-in backend: records what the server passed in and returns a fixed status.
function fakeBackend(status = "Accepted") {
  const calls = [];
  return {
    calls,
    processClockIn(request, context) {
      calls.push({ request, context });
      if (context.hasOpenClockIn) {
        return {
          clockInStatus: "Flagged",
          statusReason: "Employee already has an open clock-in.",
          minutesFromShiftStart: 0,
          clockInTimestamp: "2026-12-02T08:00:00",
          employeeName: "Jen Calderon"
        };
      }
      return {
        clockInStatus: status,
        statusReason: status === "Accepted" ? "" : "Test reason",
        minutesFromShiftStart: 0,
        clockInTimestamp: "2026-12-02T08:00:00",
        employeeName: "Jen Calderon"
      };
    }
  };
}

// Starts the app on a free port, runs the test body, then closes it.
async function withServer(options, run) {
  const app = createApp({ now: () => NOW, ...options });
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await run(base);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

function postClockIn(base, body) {
  return fetch(base + "/api/clockin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body)
  });
}

test("Central Time date helper", () => {
  assert.equal(getChicagoDate(NOW), "2026-12-02");
  // 11:30 PM Central on Dec 2 is already Dec 3 in UTC.
  assert.equal(getChicagoDate(new Date("2026-12-03T05:30:00Z")), "2026-12-02");
});

test("Serves the frontend files", async () => {
  await withServer({ backend: fakeBackend() }, async (base) => {
    for (const file of ["/", "/index.html", "/app.js", "/api.js", "/style.css"]) {
      const response = await fetch(base + file);
      assert.equal(response.status, 200, file);
    }
  });
});

test("Does not serve backend or project files", async () => {
  await withServer({ backend: fakeBackend() }, async (base) => {
    for (const file of ["/backend/backend.js", "/package.json", "/server.js", "/node_modules/express/package.json"]) {
      const response = await fetch(base + file);
      assert.equal(response.status, 404, file);
    }
  });
});

test("POST /api/clockin passes the body and trusted context to backend.js", async () => {
  const backend = fakeBackend();
  await withServer({ backend }, async (base) => {
    const response = await postClockIn(base, VALID_REQUEST);
    assert.equal(response.status, 200);

    assert.equal(backend.calls.length, 1);
    assert.deepEqual(backend.calls[0].request, VALID_REQUEST);
    assert.equal(backend.calls[0].context.now.getTime(), NOW.getTime());
    assert.equal(backend.calls[0].context.hasOpenClockIn, false);
  });
});

test("Accepted clock-in returns 200 with a confirmation number", async () => {
  await withServer({ backend: fakeBackend("Accepted") }, async (base) => {
    const response = await postClockIn(base, VALID_REQUEST);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.clockInStatus, "Accepted");
    assert.equal(body.statusReason, "");
    assert.match(body.confirmationNumber, /^HC-20261202-[0-9A-F]{8}$/);
  });
});

test("Rejected clock-in returns 200, no confirmation number, and is not saved", async () => {
  const backend = fakeBackend("Rejected");
  await withServer({ backend }, async (base) => {
    const body = await (await postClockIn(base, VALID_REQUEST)).json();
    assert.equal(body.clockInStatus, "Rejected");
    assert.equal(body.confirmationNumber, null);

    // Not saved, so a second attempt is not treated as an open clock-in.
    await postClockIn(base, VALID_REQUEST);
    assert.equal(backend.calls[1].context.hasOpenClockIn, false);
  });
});

test("Second clock-in on the same day is sent to backend.js as an open clock-in (Flagged)", async () => {
  const backend = fakeBackend("Accepted");
  await withServer({ backend }, async (base) => {
    await postClockIn(base, VALID_REQUEST);
    const body = await (await postClockIn(base, VALID_REQUEST)).json();

    assert.equal(backend.calls[1].context.hasOpenClockIn, true);
    assert.equal(body.clockInStatus, "Flagged");
    assert.ok(body.confirmationNumber, "Flagged clock-ins are saved");
  });
});

test("Lookup returns a saved clock-in by confirmation number", async () => {
  await withServer({ backend: fakeBackend("Accepted") }, async (base) => {
    const saved = await (await postClockIn(base, { ...VALID_REQUEST, clockInComment: "  hi  " })).json();

    const response = await fetch(base + "/api/clockin/" + saved.confirmationNumber.toLowerCase());
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.transaction.confirmationNumber, saved.confirmationNumber);
    assert.equal(body.transaction.employeeId, "EMP-10492");
    assert.equal(body.transaction.department, "Grocery");
    assert.equal(body.transaction.clockInDate, "2026-12-02");
    assert.equal(body.transaction.clockInStatus, "Accepted");
    assert.equal(body.transaction.clockInComment, "hi");
  });
});

test("Lookup of an unknown confirmation number returns 404 with a message", async () => {
  await withServer({ backend: fakeBackend() }, async (base) => {
    const response = await fetch(base + "/api/clockin/HC-20261202-00000000");
    const body = await response.json();
    assert.equal(response.status, 404);
    assert.ok(body.message);
  });
});

test("Invalid JSON returns 400 with an error", async () => {
  await withServer({ backend: fakeBackend() }, async (base) => {
    const response = await postClockIn(base, "{not json");
    const body = await response.json();
    assert.equal(response.status, 400);
    assert.ok(body.error);
  });
});

test("A crash inside backend.js returns 500 JSON, not an HTML page", async () => {
  const brokenBackend = {
    processClockIn() {
      throw new Error("boom");
    }
  };
  const originalError = console.error;
  console.error = () => {};
  try {
    await withServer({ backend: brokenBackend }, async (base) => {
      const response = await postClockIn(base, VALID_REQUEST);
      const body = await response.json();
      assert.equal(response.status, 500);
      assert.ok(body.error);
    });
  } finally {
    console.error = originalError;
  }
});

test("The real backend/backend.js loads and returns a status", async () => {
  // Uses the team's real module. Whatever the rules decide, the server must
  // return 200 and one of the three statuses.
  await withServer({}, async (base) => {
    const response = await postClockIn(base, VALID_REQUEST);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.ok(["Accepted", "Flagged", "Rejected"].includes(body.clockInStatus));
  });
});
