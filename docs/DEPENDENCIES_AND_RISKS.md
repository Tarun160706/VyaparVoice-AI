# Dependencies and risks

| Dependency | Role | Cost, availability and response |
| --- | --- | --- |
| Browser Web Speech recognition | Real microphone transcription in ta-IN or en-IN | The app needs no speech API key. A browser may forward audio to its service. Network, permissions, dialect, background noise and provider support affect results. Show the transcript, ask for confirmation, offer labeled text entry. |
| Speech synthesis and OS voices | Preview, query and completion playback | Language packs differ by device. Missing matching voices produce a visible message. Mic activation waits for synthesis to finish. |
| Deterministic grammar | Default intent extraction | No external service or per-request charge. Grammar and number vocabulary are bounded. Ask for clarification and repeat one transaction at a time. |
| Groq chat completions | Preferred semantic extraction when configured | Sends each transcript, language and pending fields to Groq. Credentials stay server-side. Limits, model access and pricing depend on the account. Timeout, invalid schema or service failure restores local handling. |
| Groq Whisper via MediaRecorder | Optional selectable microphone provider | A short clip is uploaded through the backend. Requires a supported encoder, network and account access. No live interim results. Silence detection and multilingual accuracy are imperfect. A failed upload leaves the preview available for retry. |
| Node 24 and SQLite | HTTP API and durable bookkeeping | SQLite ships with this Node runtime. A writable filesystem and backups are needed. Local disk or volume loss can destroy records. Single-process drafts expire on restart. |
| npm, GitHub Actions and Docker | Installation and verification | First clean build needs registry access. Hosted CI and remote hosting depend on provider availability and quotas. The runtime image omits dev tools. |

The first release serves one trusted shop. Anyone with access to the app can view and record entries. Use an isolated demo dataset for judging. Validate field accuracy with actual merchants before relying on entries in business operations.

Primary references: [browser recognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition), [speech voices](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis/getVoices), [Groq structured output](https://console.groq.com/docs/structured-outputs), [Node SQLite](https://nodejs.org/api/sqlite.html).
