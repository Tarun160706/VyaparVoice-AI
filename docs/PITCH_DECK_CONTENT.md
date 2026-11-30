# VyaparVoice AI • slide content

### 1. Your voice. Your business. Your language.
Voice-first bookkeeping for small merchants. Wispr Flow — Build for Bharat, Round 2. A spoken sale becomes a reviewed, durable ledger entry.

### 2. The sale happens faster than the paperwork
A vendor weighing rice, receiving payment and serving the next customer has little time to navigate a form. A missed note leaves the closing total uncertain. This counter-side workflow motivates the prototype.

### 3. Start with the person behind the counter
Initial users are Tamil-speaking kirana owners, produce vendors and owner-operated micro-businesses who can describe a transaction aloud. The first pilot should recruit merchants with a microphone-enabled phone or laptop and reliable browser speech support.

### 4. A ledger that listens
Tap once per utterance, speak an item and total, hear a preview and confirm. Ask for sales, expenses or net cash flow at closing. The dashboard and spoken answers share the same confirmed records.

### 5. One sale, one decision
“இன்னைக்கு 5 கிலோ அரிசி 500 ரூபாய்க்கு விற்றேன்.” The preview shows rice, five kilograms and ₹500. The merchant can change the amount or cancel. “சரி” commits the reviewed entry and updates the dashboard.

### 6. Working prototype
Browser speech recognition → Express → Tamil/English grammar → spoken confirmation → SQLite. React presents the ledger. SQL aggregates integer paise by India business date. Optional schema-validated Groq suggestions run on the backend. Docker Compose packages one service.

### 7. Addressable market • a bottom-up hypothesis
Start with owner-operated food retailers in one Tamil-speaking market cluster. Estimate the serviceable segment as reachable shops × share with compatible devices × share needing a daily cash ledger. Estimate the obtainable segment using measured pilot activation and retention. The inputs are unmeasured assumptions. No market-size figure or adoption claim is asserted.

### 8. Dependencies, cost and availability
The default intent engine requires no paid API key. Browser speech availability, connectivity and installed voices affect the live experience. Groq access and pricing depend on the account. A hosted pilot also needs compute, persistent storage and backups. The text fallback preserves access when speech is unavailable.

### 9. Go to market • proposed pilot
Recruit through a local merchant association, onboard each shop using one real sale and observe a week of closing routines. Track first successful voice entry, corrections per confirmed entry and repeat use at closing. Interview merchants who stop using it before expanding recruitment.

### 10. Roadmap and close
First validate Tamil recognition in noisy shops. Then evaluate more dialects, additional languages, private shop accounts and exports. Each is future work. Today's prototype demonstrates the smaller promise: speak a sale, verify the amount and retrieve the day's recorded cash flow.
