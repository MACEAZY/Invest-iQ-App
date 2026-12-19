# Investiq backend (Supabase)

The app's server is the Supabase project **wsktoyatskfgoimgchyf** (organisation Maceazy Technologies, region eu-west-1). Every rule that touches money runs in the database. The app only calls the functions below and shows what they return.

- Database migrations: [`supabase/migrations/`](../supabase/migrations/), in the order they were applied.
- Edge functions: [`auth-signup`](../supabase/functions/auth-signup/index.ts) and [`auth-reset`](../supabase/functions/auth-reset/index.ts).
- App client: [`mobile/src/api.ts`](../mobile/src/api.ts). The URL and publishable key in it are public by design. Access is controlled by row-level security and function permissions.

## Switches (table `app_config`)

| Key | Now | Meaning |
| --- | --- | --- |
| `sandbox_payments` | **true** | Top-ups are credited **without a real payment** (test money). Set to `false` before any real money is involved. |
| `sandbox_otp` | **true** | No SMS provider yet: the password-reset code is sent back to the app and shown as a test code. Set to `false` (and connect SMS) before launch, or anyone with a phone number could reset that account. |
| `rules` | see below | The game numbers. Change them here, not in the app. |

`rules`: 4 free spins a day, ₦50 a paid spin, ₦200 a right answer, ₦1,500 daily spin cap, Genius stake ₦1,000 (₦800 on a 7-day study streak), Genius win ₦1,500, ₦1,000 minimum withdrawal, 16 seconds to answer from the moment a spin starts (the dial animation plus the 8-second timer and a margin for slow networks), at most 3 bonus spins a day from studying.

The app has its own copy of these numbers (`mobile/src/data.ts`) for labels only. The server's copy is the one that decides.

## Accounts

- Sign-up goes through the `auth-signup` edge function: `check` (is this phone taken?) and `create`.
- OTP is still simulated: any 4 digits pass. No SMS provider is connected yet.
- Accounts are keyed to a placeholder email built from the phone number (`2348012345678@phone.investiq.study`), and login uses phone + password. When an SMS provider is added, switch to Supabase phone auth.

## Forget Password (edge function `auth-reset`)

- `send {phone}`: makes a random 4-digit code (only its hash is stored), valid for 10 minutes. You can resend after 30 seconds, at most 5 times an hour. Gives `no_account` if the number isn't registered.
- `verify {phone, code}`: allows 5 tries, then gives a one-time reset ticket valid for 15 minutes.
- `reset {phone, reset_token, password}`: sets the new password. The ticket works once, and the app then signs in with the new password.
- Table `password_resets` is server-only.

## Remember me

When it's unticked at login, the app signs the student out the next time it starts.

## Functions the app calls (signed-in users only)

| Function | Does |
| --- | --- |
| `get_state()` | Profile, both balances, today's spins and results, bonus spins, streak, lifetime stats, open Genius round, payout account. |
| `get_history(limit)` | Wallet history from the ledger, with friendly titles. |
| `get_leaderboard(period)` | `today`, `week` or `all`: first names, avatars, winnings, accuracy, plus the caller's own rank. |
| `start_spin(cat)` | Uses a free spin, then a bonus spin, then charges ₦50. Picks the question and the dial number. Never returns the answer. |
| `answer_spin(spin_id, choice)` | Checks the answer and the time limit, then pays the win (within the daily cap). |
| `start_genius()` | Takes the stake from the Play wallet, or resumes the open round. |
| `genius_question(round_id)` | Next question. Asking again for a question that has timed out counts it as a miss, so a reload can't dodge a loss. |
| `answer_genius(round_id, choice)` | Records the answer. Two misses lose the stake, 3 of 3 wins ₦1,500, 2 of 3 refunds the stake to the Play wallet. |
| `claim_practice_rewards(correct, answered)` | Study streak, bonus spins (one per 5 correct), the streak bonus, and the daily cap. |
| `sandbox_top_up(amount)` | Test top-up, only while `sandbox_payments` is on. |
| `add_bank_account(bank, number, name)` | Saves a payout account. Only the last 4 digits are kept. |
| `request_withdrawal(amount)` | From Available to withdraw only, ₦1,000 minimum, to the default account. |

Server-only, for the future payment webhooks: `record_top_up` (idempotent on the provider reference) and `mark_withdrawal_failed` (returns the money to Available to withdraw).

## What is guaranteed

- Balances can only change through `_post()`, which writes a ledger line for every movement. The two wallet balances always equal the sum of their ledger lines.
- The ledger refuses any movement from Available to withdraw into the Play wallet (WALLET.md rule 5).
- Trivia answers live in `trivia_questions`, which the app can't read. The answer is revealed only after the student answers.
- Users can't write to wallets, the ledger, rounds, or the server-owned profile fields (Pro, streak, bonus spins, stats).

## Study AI (Claude)

- **Model and limits** live in `app_config.ai` (model `claude-haiku-5-5`, per-tier daily limits, `daily_budget_usd` = 2, `enabled` off switch, file limits). Change them there; no redeploy.
- **Key:** `ANTHROPIC_API_KEY` is an Edge Function secret. It never reaches the app.
- **Mode switch:** Edge Function secret `AI_MODE`. Only `live` calls Claude; unset or any other value is **mock** (the default). Mock (`_shared/mock.ts`) builds answers from the notes in the same JSON shapes, waits 0.6–1.5 s, sends no network request and logs `ai_usage.mode = 'mock'` at $0. Function logs print `[ai:mock]` or `[ai:live]`; the `study` action `mode` returns the current mode, and the app logs it in development builds.
- **Edge functions:**
  - `study` (login required): `create` (checks type, size and quota, makes the deck, returns signed upload URLs), `finish` (checks the uploaded bytes, queues reading), `delete`, `tutor`, `guide`, `more`, `recommend` (up to 3 next topics from `study_topic_stats`), `mode`.
  - `study-worker` (no login; takes no input, only runs queued jobs): read → outline → questions (one topic per run) → flashcards. pg_cron calls it every minute while jobs wait. Free plan limit is 150 s per run, so each step is short.
  - Shared code: `_shared/claude.ts` (the only Claude caller: retries, timeouts, JSON schema output, cost logging) and `_shared/mock.ts` (mock answers), `_shared/study.ts` (prompts, schemas, output checks, Word/PowerPoint/text readers).
- **Tables (server-only):** `deck_pages`, `deck_topics`, `deck_chunks` (full-text search; room for vectors later), `deck_questions` + `deck_answers` (answers never leave the server), `flashcards`, `study_guides`, `tutor_threads`/`tutor_messages`, `practice_sessions`/`practice_responses`, `study_reward_log`, `ai_jobs`, `ai_usage`, `ai_quota`. Storage bucket `notes` is private (paths `{user}/{deck}/…`).
- **Functions the app calls:** `list_decks`, `get_deck`, `start_practice` (no answers), `answer_practice` (checks one answer, then reveals it), `finish_practice` (rewards once, audit row), `get_flashcards`, `get_guide`, `my_ai_allowance`.
- **Rewards:** only first tries at mcq / true-false / fill-in count, through the same rules as before (1 spin per 5 correct, streak bonus, 3 a day). Claude never touches money.
- **Prompt injection:** notes always go in as documents or search results with a system rule that they are material, not instructions; outputs must match a schema and are checked before saving.
- **Before merge:** revoke `claim_practice_rewards` from the app once the new build is live (it still trusts phone counts).

## Not on the server yet

- **Payments:** top-ups are sandbox money. Real top-ups need a provider (e.g. Paystack) whose webhook calls `record_top_up`.
- **Payouts:** withdrawals are recorded as `pending`, and nobody pays them out yet.
- **Pro:** the paywall still sets Pro on the phone only.
- **Profile photo:** it stays on the phone.
- **Notifications:** none yet.
