# Verification record

## Executed locally • Windows • 30 November 2026

| Check | Observed result |
| --- | --- |
| Runtime | Node v24.13.0, npm 11.6.2. No WSL used. |
| Dependencies | Direct npm registry installation returned EACCES in this environment. A public-registry lockfile was resolved offline using existing local package metadata. Local checks used corresponding installed npm packages. A fresh online npm ci remains a CI check. |
| TypeScript | npm.cmd run typecheck passed. |
| Vitest | npm.cmd test passed 114 tests in six files. Includes parser, corrections, state transitions, provider failure cases, HTTP API validation, concurrent duplicate confirmation, date boundary and SQLite persistence. |
| Frontend | npm.cmd run build passed and emitted HTML, JavaScript and CSS in dist. |
| Development server | npm.cmd run dev started with no .env. The main HTML, transformed React module, health, provider and summary endpoints returned HTTP 200. |
| Production smoke | Ran scripts/smoke.mjs against the production entry point with a disposable in-memory database and no key. Built JS/CSS served, Tamil sale and English expense confirmed, duplicate saves returned the original entries, and the daily net increased by ₹200. |
| Docker Compose | docker compose config --quiet passed without .env. Docker CLI could not reach the engine. Image build, runtime health and volume behavior await a Docker-enabled runner. |
| Live speech and visual QA | Browser access host was unavailable. Headless Chrome and Edge exited before running the built UI fixture. Vitest recognition and playback tests used mocks. Physical microphone capture, device speech synthesis, screen layout and browser permission prompts remain manual checks. |
| Groq | Mocked response, timeout, missing-key and invalid-schema paths tested. Live provider credentials were not used. |

## Reproduce

From a fresh clone use Node 24. Run npm ci, npm run typecheck, npm test and npm run build. Use npm.cmd on Windows if PowerShell restricts npm.ps1. In GitHub, open **Actions → Verify prototype** for the commit being submitted. CI builds the Docker image, starts Compose without .env, probes health and HTML, runs the bilingual HTTP smoke test on its disposable volume, then tears down the stack. Capture the run URL only after it passes.

For a local production smoke test, use a disposable ledger. In PowerShell run these lines in one terminal:

```powershell
$env:DB_PATH = ':memory:'
$env:PORT = '3097'
npm.cmd start
```

In a second terminal run `node scripts/smoke.mjs http://127.0.0.1:3097`. The script creates two confirmed test rows. Close the disposable server with Ctrl+C.

## Manual microphone acceptance

1. Start an empty demo ledger. Open http://localhost:3000 in desktop Chrome, enable sound, connect a working mic and check the **Key-free mode** footer. Note browser/OS version and installed Tamil voice.
2. Select Tamil. Tap the mic, grant site permission and speak “இன்னைக்கு 5 கிலோ அரிசி 500 ரூபாய்க்கு விற்றேன்.” Verify the listening indicator, actual transcript, ₹500 rice preview and audible Tamil prompt. Totals should still be zero. Remain silent for a moment to check playback cannot self-confirm.
3. Wait for playback to end. Tap **Speak your reply**, say “சரி”, and check for a success response, one row and ₹500 sales. Repeat “சரி” without a pending preview. The count should remain one.
4. Select English. Say “Bought vegetables for 300 rupees”. Review, then speak “Change the amount to 250 rupees”. Confirm the revised preview aloud. Expect two rows, ₹250 expenses and ₹250 net cash flow.
5. Ask “How much money is remaining today?” Confirm that the app displays and speaks ₹250 on this clean dataset. Ask for recent transactions and check both descriptions.
6. Say “I sold five kilograms of rice.” Verify that quantity is present and the app asks for a total. Reply “two hundred rupees”. After the preview, say “cancel” and check the count stays at two.
7. Filter to another date and back. Refresh the page, restart the server and verify both confirmed rows persist on a file-backed ledger. For Compose use docker compose down followed by docker compose up, keeping the volume.
8. Deny microphone permission and retry. Verify an actionable error. Test on a browser without recognition and verify the labeled text fallback. If Tamil synthesis is missing, verify the visible message and repeat the audio acceptance test on a device with Tamil playback.
9. At phone width check that the mic, date filter, preview and keyboard-accessible buttons are reachable. Record real microphone audio for the submission video.

Record date, device, browser, selected languages, microphone permission, observed transcript, audible response and pass/fail for each step. Leave untested steps marked pending.
