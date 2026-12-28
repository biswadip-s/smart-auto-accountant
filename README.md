# LedgerFlow — Smart Invoice & Receipt Auto-Accountant

A full-stack financial document processing and double-entry bookkeeping application built with **Next.js (TypeScript)**, **Prisma**, **PostgreSQL**, and **Gemini multimodal structured output** (`@google/genai`).

Instead of blindly trusting LLM output, LedgerFlow pairs AI extraction with a **deterministic verification layer** (`decimal.js` arithmetic reconciliation, SHA-256 + fuzzy deduplication, vendor category memory) and routes exceptions to a **Split-Pane Human-in-the-Loop Reviewer** before posting **immutable, balanced double-entry journal entries**.

---

## Architecture

```mermaid
flowchart LR
    U[Next.js Responsive UI] -->|Upload PNG/JPG/WEBP/PDF| API[Upload API Route]
    API -->|SHA-256 Check + 15MB Limit| Store[UUID Safe Storage]
    Store --> Ext{DocumentExtractor}
    Ext -->|GEMINI_API_KEY set| Gem[GeminiExtractor: gemini-helium]
    Ext -->|Zero-key demo| Mock[MockExtractor]
    Gem --> Val[Deterministic Validator + Fuzzy Dedupe]
    Mock --> Val
    Val -->|All checks pass| Ledger[Balanced Double-Entry Ledger]
    Val -->|Flagged issues| Queue[Split-Pane Review Queue]
    Queue -->|Edit & Approve| Ledger
    Ledger --> Export[Currency-Grouped Dashboard + CSV/JSON]
```

---

## Key Engineering Decisions

- **Zero Floating-Point Money Bugs:** Uses `decimal.js` in TypeScript and `NUMERIC(14, 2)` in PostgreSQL end-to-end.
- **Deterministic Trust Gate:** Self-reported AI confidence is only a soft warning; `subtotal + tax + tip - discount == total` (`±0.02` tolerance), line-item math, ISO currency validity, and duplicate checks govern auto-posting.
- **Immutable Double-Entry Bookkeeping:** Every posted `JournalEntry` guarantees `SUM(debit) == SUM(credit)` inside a PostgreSQL transaction and blocks edits once posted.
- **Multi-Currency Integrity:** Dashboard metrics group strictly by currency (`USD`, `EUR`, etc.) rather than mixing currencies without FX rates.
- **Zero-Key Reviewer Demo:** Works out of the box with `EXTRACTOR_PROVIDER=auto` (automatically using `MockExtractor` when `GEMINI_API_KEY` is blank).
- **Security Hardening:** UUID storage keys with path-traversal protection, `15 MB` + MIME allowlist enforcement, and spreadsheet formula-injection escaping (`=`, `+`, `-`, `@`) on CSV exports.

---

## Quick Start (2 Minutes, No API Key Required)

1. **Start PostgreSQL:**
   ```powershell
   docker compose up -d db
   ```
2. **Configure environment:**
   Copy `.env.example` to `.env` (leave `GEMINI_API_KEY=""` for Mock mode, or add your Gemini API key for live extraction).
3. **Install, migrate, and seed:**
   ```powershell
   npm install
   npx prisma migrate dev
   npx tsx prisma/seed.ts
   ```
4. **Run the app:**
   ```powershell
   npm run dev
   ```
   Open `http://localhost:3000`.

---

## Testing & Evaluation

```powershell
npm test        # Vitest unit tests (validator, dedupe, ledger, CSV safety, extractors)
npm run eval    # Run extraction + deterministic gate benchmark
npm run lint    # ESLint checks
npm run build   # TypeScript + Next.js production build
```
