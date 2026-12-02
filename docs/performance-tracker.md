# Team Performance Tracker

HALLE Clock-In System | MIS 3371, Section 10129, Group 15
Maintained by: Leo G. (team leader). Updated whenever a task is assigned, a PR is opened, or a PR is merged.

Status key: Not started | In progress | PR open | Merged | Blocked

## Current round: TA feedback fixes (assigned December 2, 2026)

| Member | Task | Files owned | Branch / PR | Status | Notes |
|---|---|---|---|---|---|
| Leo G. | Local Express server (`POST /api/clockin`, lookup route), server tests, point api.js at the local server, README run instructions, API contract, align the Lambda and AWS test cases with the rules, this tracker | `server.js`, `server.test.js`, `package.json`, `.gitignore`, `api.js`, `README.md`, `docs/api-contract.md`, `docs/performance-tracker.md`, `backend/lambda/*`, `Documents/AWS_Checkpoint_Test_Cases.md` | `leo/express-server` | PR open | Needs a Lambda redeploy, then re-run AWS cases TC-10, 11, 12, 17, 18, 19 |
| Hadi | Make the rules document, data dictionary, and backend.js match `docs/api-contract.md`; update the backend tests; replace `docs/week8-backend-testing.md` with real test cases and observed results | `backend/backend.js`, `backend/test-backend.js`, `Documents/business-rules.docx`, `Documents/data-dictionary.md`, `docs/week8-backend-testing.md` | `hadi/rules-backend-alignment` | Not started | |
| Leo | Frontend cleanup: remove dead code and console test loops from app.js, add `showConnectionError()`, keep the form validation matching the contract, delete stray files | `app.js`, `index.html`, `style.css`, stray files | `leo2/frontend-cleanup` (PR #2) | Merged | Merged December 2, 2026 |
| Andres | Not assigned this round | | | | |
| Elizabeth | Not assigned this round | | | | |

Merge order: Leo (app.js, PR #2) is merged. Next Leo G. (server), then Hadi (backend.js). Final end-to-end check after all three are merged.

## Rules for every member

- Work on your own branch and open a pull request into `main`. No direct pushes to `main`.
- Commit from your own GitHub account in small steps with clear messages, so your work is visible.
- Only edit the files you own. If another file needs a change, message the team leader.

## Completed work log

| Date | Member | What was done | PR / commit |
|---|---|---|---|
| December 2, 2026 | Leo | Removed dead code and console test loops from app.js, added showConnectionError(), styled connection errors, removed the stray Responsibility note file | PR #2 |
