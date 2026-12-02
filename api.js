// api.js
// Sends clock-in requests from the form to the local Express server
// (server.js, POST /api/clockin), which runs backend/backend.js, and passes
// the result to showResult() in app.js.
//
// Load this file BEFORE app.js in index.html:
//   <script src="api.js" defer></script>
//   <script src="app.js" defer></script>

// Same-origin path: works when the page is opened from `npm start`
// (http://localhost:3000).
const API_URL = "/api/clockin";

// Deployed AWS version (API Gateway + Lambda), kept for reference.
// To use it instead of the local server, swap the line above for this one:
// const API_URL = "https://xp1ld05jfe.execute-api.us-east-1.amazonaws.com/clockin";

const CONNECTION_ERROR_MESSAGE =
  "Connection error: couldn't reach the clock-in server. Please try again.";

// Shows a connection problem. This is NOT a clock-in result, so it never says
// "Rejected". app.js provides showConnectionError(); the fallback below is only
// used if app.js does not have it yet.
function reportConnectionError(message) {
  if (typeof showConnectionError === "function") {
    showConnectionError(message);
    return;
  }

  const box = document.querySelector("#responseMessage");
  if (box) {
    box.className = "status-connection-error";
    box.textContent = message;
  }
}

// data = { employeeId, department, scheduledShiftStart, clockInComment }
// The clock-in time is NOT sent; the server records it.
async function submitClockIn(data) {
  const submitButton = document.querySelector('button[type="submit"]');
  if (submitButton) submitButton.disabled = true; // prevents double submits

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });

    // The server answers 200 for every processed clock-in, including Rejected.
    // Anything else means the server had a problem.
    if (!response.ok) {
      throw new Error("Server responded with HTTP " + response.status);
    }

    const result = await response.json();
    showResult(result.clockInStatus, result.statusReason, result);
  } catch (error) {
    // Server not running, network failure, or a server error
    console.error("Clock-in request failed:", error);
    reportConnectionError(CONNECTION_ERROR_MESSAGE);
  } finally {
    if (submitButton) submitButton.disabled = false;
  }
}

// Retrieve a saved clock-in by confirmation number.
// Resolves with { transaction } or throws an Error with a message to show.
async function lookupClockIn(confirmationNumber) {
  const url = API_URL + "/" + encodeURIComponent(confirmationNumber);

  let response;
  try {
    response = await fetch(url, {
      method: "GET",
      headers: { "Accept": "application/json" }
    });
  } catch (error) {
    console.error("Lookup request failed:", error);
    throw new Error(CONNECTION_ERROR_MESSAGE);
  }

  let result = {};
  try {
    result = await response.json();
  } catch (error) {
    // Body was not JSON; fall through to the status check below.
  }

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error(result.message || "Unable to find this transaction.");
    }
    throw new Error(CONNECTION_ERROR_MESSAGE);
  }

  return result;
}
