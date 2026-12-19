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

## Not on the server yet

- **Payments:** top-ups are sandbox money. Real top-ups need a provider (e.g. Paystack) whose webhook calls `record_top_up`.
- **Payouts:** withdrawals are recorded as `pending`, and nobody pays them out yet.
- **Study AI:** note reading and practice questions are still the sample sets on the phone. So `claim_practice_rewards` trusts the counts it is sent, within its caps.
- **Pro:** the paywall still sets Pro on the phone only.
- **Profile photo:** it stays on the phone.
- **Notifications:** none yet.
