# Architecture

React renders the ledger. The browser performs live recognition in en-IN or ta-IN and returns interim text and final results. The app passes the final transcript to Express after recognition ends. Recognition remains disabled during synthesis. Reopening the microphone requires a tap, including for confirmation. No raw audio is stored by this application.

Web Speech uses a fresh instance per turn, cumulative final/interim buffers, deadlines and detached handlers before parsing. A missing end event can still deliver a captured final exactly once. Silence and interim-only sessions surface errors. Playback listens for device voice changes and has its own release deadline. The optional audio provider uses MediaRecorder with a separate backend transcription request. Language changes discard the active recording and preserve the pending preview.

## Conversation

| Current state | Event | Next state |
| --- | --- | --- |
| IDLE or a stable reply state | Tap microphone | LISTENING |
| LISTENING | Final transcript, recognition ended | PROCESSING |
| Any stable state | Submit typed text | PROCESSING |
| PROCESSING | Missing amount or description | CLARIFICATION |
| PROCESSING | Complete proposal or correction | AWAITING_CONFIRMATION |
| PROCESSING | Explicit confirmation of complete preview | SAVING |
| SAVING | Commit or idempotent replay | SUCCESS |
| PROCESSING | Query answer | SUCCESS or previous review context |
| PROCESSING | Cancellation | IDLE |
| LISTENING, PROCESSING or SAVING | Failure | ERROR |

The transition table in src/machine.ts guards state changes. The microphone and request locks guard side effects. The server holds bounded, short-lived previews. Corrections replace the preview ID and preserve the original transcript, language and timestamp. Cancel invalidates the preview. A confirmed ID becomes the primary key. Retrying the same confirmation returns the committed row. Separate real sales can have equal amounts.

## Intent extraction

Normalize case, punctuation and known number words. Match anchored commands and query grammar, then extract type, currency-tagged total, quantity and unit. Remove matched transaction language to obtain an item description. English “for 500” and standalone amounts in clarification are supported. Ambiguous currency totals and unsupported unit-price expressions request clarification. The engine never multiplies quantity by a guessed price. When configured, Groq receives each transcript, its locale and the pending transaction fields, with a five-second timeout. The backend validates typed JSON suggestions, grounds amounts locally and checks explicit confirmation independently. Unusable suggestions fall back to the deterministic result. Financial answers come from SQLite.

## Storage

Node 24's built-in SQLite driver opens a strict table in WAL mode. Quantity and monetary checks, transaction type and language checks, a primary idempotency key and a day/time index protect the ledger. UTC timestamps are projected onto Asia/Kolkata at insert. Parameterized SQL computes daily totals, count and net cash flow. The history view is limited to 100 rows per day; recent voice queries read the latest five. Storage is synchronous within one low-volume Node process. Run one instance for this prototype.

## HTTP interface

All amounts, including summary totals, are integer paise. JSON body size is limited. A request with invalid JSON or fields receives HTTP 400. Use server-issued UUIDs for drafts.

| Method | Endpoint | Input and result |
| --- | --- | --- |
| GET | /api/health | Database probe, returns ok |
| GET | /api/providers | Local engine and Groq configuration; no key returned |
| POST | /api/transcribe?language=ta-IN | Raw audio/webm, audio/mp4 or audio/ogg. Returns final text. Accepts en-IN or ta-IN, requires configured Groq. |
| POST | /api/intent | text, language, optional draftId. Returns draft and completeness, confirm, cancel, query with answer, or unknown |
| POST | /api/transactions | draftId and confirmed=true. New commit 201; replay 200 with duplicate=true |
| GET | /api/transactions | Optional date=YYYY-MM-DD. Recent rows for that day |
| GET | /api/summary | Same date filter. Returns sales, expenses, net, count and day |
| POST | /api/query | query in sales/expenses/net/recent/recentSales/summary and optional language. Returns today's answer |

An expired draft returns 410. Incomplete saves return 422. An unexpected storage error returns 503. A malformed startup storage path must be corrected before server startup. Provider status distinguishes configured from disabled; it does not probe credential validity.

## Deployment boundary

The multistage image builds Vite assets, removes dev dependencies and runs Express under the non-root node user. One origin serves JSON and assets. The named volume retains confirmed records. Runtime drafts stay in memory. The prototype expects a trusted single-shop environment.
