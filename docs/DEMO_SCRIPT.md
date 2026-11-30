# Live demo • 2 minutes 45 seconds

Before recording, open localhost in a supported browser. Use a fresh demo volume or set DB_PATH to a new demo file. Select Tamil, allow the microphone and verify a Tamil playback voice on the recording device. Leave GROQ_API_KEY empty. Frame the microphone control, transcript and daily totals. Keep text fallback collapsed.

| Time | Screen and spoken action |
| --- | --- |
| 0:00–0:15 | Show the empty ledger. “When a customer is waiting, a vendor has little time to type. VyaparVoice AI records an entry in the language used at the counter.” |
| 0:15–0:47 | Tap the microphone and actually say “இன்னைக்கு 5 கிலோ அரிசி 500 ரூபாய்க்கு விற்றேன்.” Pause. Let the preview read back the rice, quantity and ₹500 sale. Point out that the sales total is still zero. |
| 0:47–1:04 | Tap **Speak your reply**, say “சரி”, and wait for the success response. Show ₹500 sales and one transaction. |
| 1:04–1:42 | Select English (India). Tap and say “Bought vegetables for 300 rupees.” After the preview, tap and say “Change the amount to 250 rupees.” Let the revised preview finish. Tap and say “Yes, confirm.” |
| 1:42–2:08 | Show two rows, ₹500 sales, ₹250 expenses and ₹250 net cash flow. Tap and ask “How much money is remaining today?” Let the database-derived answer play. |
| 2:08–2:31 | Show the API key-free indicator. “The browser handles speech. The local Tamil and English parser creates a preview. Express writes confirmed transactions to SQLite. Groq is optional and disabled here.” |
| 2:31–2:45 | “For this shopkeeper, closing the day takes one question. Your voice. Your business. Your language.” |

If recognition fails during rehearsal, check site permission, network, speech language and OS microphone input. Resume once genuine recognition works. Identify any typed testing demonstration explicitly.
