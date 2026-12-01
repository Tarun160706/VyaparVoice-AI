# VyaparVoice AI

**Your voice. Your business. Your language.**

Wispr Flow — Build for Bharat, Round 2 · Livelihoods and small business

A bilingual voice ledger for a shopkeeper trying to record a sale while serving the next customer. A street vendor can speak the item and total, hear the entry back, change a detail and confirm it. At closing time, a spoken question retrieves the day's figures from SQLite.

## Run locally on Windows

Install Node.js 24.x with npm. From the repository root run:

```powershell
npm.cmd ci
npm.cmd run dev
```

Open **http://localhost:3000**. No environment file, account, sample data or API key is required. The dev server runs Express and Vite together. Use Ctrl+C to stop. For the built application:

```powershell
npm.cmd run build
npm.cmd start
```

## Run with Docker Compose

On a machine with a running Docker engine and Compose v2:

```powershell
docker compose up --build
```

Open **http://localhost:3000**. Plain `docker compose up` also builds the service if its image is missing. After source changes use `--build`. The named volume `ledger` survives `docker compose down`, restarts and image rebuilds. Removing the volume erases the ledger.

## Make a voice entry

1. Select **English (India)** or **தமிழ் · Tamil**. Tap **Tap to speak** and allow microphone access. Speak one transaction with its total price.
2. Check the transcript, preview and spoken question. A missing amount or item produces a clarification prompt. Tap the mic for each reply after playback finishes.
3. Say “Change the amount to 600 rupees”, “Change the product to red rice”, “Change quantity to four kilograms” or “Change type to expense”. Review the new preview.
4. Say “Yes, confirm” or “சரி” to save. Say “cancel” or “வேண்டாம்” to discard. The dashboard refreshes after a successful save. Confirm and Cancel controls provide keyboard access.
5. Open **Text input · testing & accessibility** to type the same commands. Typed entries use the same preview and confirmation path.

| Example utterance | Result |
| --- | --- |
| I sold 5 kilograms of rice for 500 rupees. | Rice sale, 5 kilograms, ₹500 |
| Bought vegetables for 300 rupees. | Vegetables expense, ₹300 |
| இன்னைக்கு 5 கிலோ அரிசி 500 ரூபாய்க்கு விற்றேன். | அரிசி sale, 5 கிலோ, ₹500 |
| காய்கறி வாங்க 300 ரூபாய் செலவு செய்தேன். | காய்கறி expense, ₹300 |
| rice 2 kg 240 rupees விற்றேன் | Mixed Tamil/English rice sale, ₹240 |
| I sold five kg of rice. | Prompt for the total amount |

Ask “What are today's total sales?”, “What are today's expenses?”, “How much money is remaining today?”, “Show my recent transactions” or “இன்றைய மொத்த விற்பனை எவ்வளவு?”. Spoken queries use today's Asia/Kolkata business date independently of the dashboard's selected history date. Net cash flow is recorded sales minus recorded expenses.

## Dashboard and architecture

A responsive React/TypeScript dashboard shows sales, expenses, net cash flow, transaction count, relative sales and expense bars, and the most recent 100 entries for the selected date. Recorded money uses integer paise. Voice status, transcript, date and selected language stay visible during review.

Browser microphone → Web Speech recognition → Express intent endpoint → deterministic Tamil/English grammar → preview and speech synthesis → explicit confirmation → SQLite → dashboard and spoken answers. With a configured key, Groq is the preferred semantic parser for each turn, including corrections with pending draft context. The backend validates its JSON, grounds descriptions in the transcript and computes amounts locally. A provider failure returns to local handling.

## Diagnose a microphone turn

Expand **Microphone diagnostics** under the preview. The browser path shows session locale, interim and final words, lifecycle event, error code, intent engine and installed playback voices. If the final transcript is wrong or absent, troubleshoot recognition first. If the final transcript is right but the preview differs, correct the entry and retain the transcript for a parser regression. Intent confidence is a heuristic or model score, not measured recognition accuracy.

A language change during recording ends that session. Tap again to start with the selected locale. A provider rejection such as `language-not-supported` stays visible. Installed Tamil synthesis voices affect playback only. English and Tamil are the supported ledger languages.

With **GROQ_API_KEY** configured on the server, compatible browsers default to **Groq audio · sends microphone clip** using multilingual `whisper-large-v3-turbo`. Tap once to record and again to send. Recording stops at 25 seconds. This provider requires microphone permission, MediaRecorder, a secure context, network access and a supported WebM, MP4 or Ogg encoder. It sends the clip through Express to Groq for transcription and returns final text after upload. The server limits clips to 4 MB and keeps no recording on disk. Configured semantic extraction sends transcripts and pending fields to Groq even when using browser recognition. No key is required for the browser and local parser path. [Groq speech-to-text](https://console.groq.com/docs/speech-to-text) · [Groq models](https://console.groq.com/docs/models)

Try “A customer bought three packets of biscuits for 60 rupees”, “இன்னைக்கு milk விற்று 150 ரூபாய் கிடைத்தது”, “Show my recent sales” or “Tell me today's business summary”. To change a pending product, say “Change the item to red rice”. To abandon it, say “ரத்து செய்”.

## Browser and language support

Use a microphone-enabled browser exposing `SpeechRecognition` or `webkitSpeechRecognition`; desktop Chrome is the intended demo target. Browser, provider, region, installed voices and connectivity determine Tamil/English recognition and playback. Recognition may send audio to a browser-operated service and require internet. Use localhost or HTTPS. Missing voices leave the written response visible. [Web Speech recognition and compatibility](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition)

The grammar handles common English number words, hundred/thousand/lakh, basic Tamil number words, selected Tamil hundreds, Arabic digits, familiar units and mixed-language sale/expense phrases. It cannot cover every dialect or compound Tamil number. Speak one final total; if the preview differs, cancel or correct it. It supports one business, one item per entry and today's spoken queries. There is no inventory, GST, credit ledger, accounting profit calculation, sign-in or user isolation. Review expires after 15 minutes or server restart. A fresh confirmed entry is a new transaction even if its contents match a previous sale.

## Environment

All variables are optional. Copy `.env.example` to `.env` only to override defaults. Keep it out of Git.

| Variable | Default | Purpose |
| --- | --- | --- |
| HOST | 127.0.0.1 | Local npm bind address. Container binds internally to 0.0.0.0. |
| PORT | 3000 | npm listener or Compose host port. Container listens on 3000. |
| DB_PATH | data/ledger.sqlite | Local SQLite file. Compose fixes this to /app/data/ledger.sqlite. |
| GROQ_API_KEY | empty | Server-only optional provider credential. Empty selects fully key-free intent processing. |
| GROQ_MODEL | openai/gpt-oss-20b | Groq chat model for JSON-mode classification. |

## Verification and deployment

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
docker compose config --quiet
```

Deploy the Compose project to a host with persistent storage. The application publishes to loopback by default. For remote demos, use an authenticated HTTPS reverse proxy in front of port 3000 and a dedicated demo ledger. Keep a backup of the volume using SQLite backup tools or stop the service before copying database files. Static-only hosting cannot run this backend.

GitHub Actions installs the locked dependencies, type-checks, tests, builds, starts Compose with no .env, probes the app and health endpoint, and removes its temporary stack. Review the run after pushing.

- [Architecture and API](docs/ARCHITECTURE.md)
- [Local results and microphone checklist](docs/VERIFICATION.md)
- [Under-three-minute demo](docs/DEMO_SCRIPT.md)
- [Ten-slide pitch content](docs/PITCH_DECK_CONTENT.md)
- [Dependencies and risks](docs/DEPENDENCIES_AND_RISKS.md)

MIT licensed. See [LICENSE](LICENSE).
## Tamil playback

Optionally set SARVAM_API_KEY from your Sarvam account in the backend .env and restart. Tamil response text is sent to Sarvam Bulbul V3 for WAV playback. English uses browser synthesis. On network, credit, playback or service failure, the app tries the device Tamil voice and keeps the written response visible. Pay-as-you-go Bulbul V3 is ₹3 per 1,000 characters as checked December 2026. Access depends on account credits, rate limits, connectivity and browser audio permission. [Pricing](https://www.sarvam.ai/api-pricing) · [API](https://docs.sarvam.ai/api-reference/text-to-speech/convert)
## Tamil transcription model comparison

The optional server variable `GROQ_TRANSCRIPTION_MODEL` selects `whisper-large-v3-turbo` (existing default) or `whisper-large-v3`. Set it in the project .env and restart the server, or recreate the Compose service. Tamil recording sends the original MediaRecorder bytes to Groq transcriptions with language `ta` and a short Tamil-script retail vocabulary prompt. The model may still return Latin script.

For accuracy-sensitive evaluation, try full V3 first. To compare, run `node scripts/compare-tamil.mjs "C:\recordings\retail.wav"` from the repository on a machine with Groq access. This sends the same clip twice, incurs transcription usage for both calls, and prints their transcripts locally. Compare the spoken product, transaction direction, quantity and total across several shop recordings before selecting a default. [Groq model comparison](https://console.groq.com/docs/speech-to-text)

The original transcript is retained in the ledger. Spoken rupee amounts are grounded locally. If a product translation cannot be verified, the preview uses the product words from the transcript. Diagnostics display the model decision or rejection reason without its raw response.

