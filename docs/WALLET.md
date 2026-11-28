# Investiq wallet rules

These rules are fixed product decisions. The backend must enforce them on the server, not just in the app.

## Two balances

| Balance | App field (prototype) | Shown as |
| --- | --- | --- |
| **Play wallet** | `deposit` | "Play Wallet" |
| **Available to withdraw** | `winnings` | "Available to withdraw" |

## Money flows

| Event | From | To |
| --- | --- | --- |
| Top up | user's bank / card | **Play wallet** |
| Paid spin (₦50 per spin, once the free spins are used) | **Play wallet** | — (house) |
| Genius stake (₦1,000, or ₦800 with a 7-day streak discount) | **Play wallet** | — (held for the round) |
| Genius "close one" refund (stake returned) | — | **Play wallet** |
| Spin win / Genius win | — | **Available to withdraw** |
| Withdrawal | **Available to withdraw** | user's bank |

## Hard rules

1. Every top-up goes to the **Play wallet**.
2. Every withdrawal comes from **Available to withdraw**.
3. Every winning goes to **Available to withdraw**.
4. Every stake (₦50 spins and Genius stakes) comes from the **Play wallet**.
5. **Users cannot stake from Available to withdraw.** There is no transfer from Available to withdraw into the Play wallet. To play with winnings, a user has to withdraw them and top up again. This encourages discipline and stops users from losing their earnings.

## Where this lives in the prototype

- Top up: `src/sheets.tsx` (`deposit + amt`)
- Withdraw: `src/sheets.tsx` (`winnings - a`, capped at `winnings`)
- Spins and Genius stakes: `src/screens/Play.tsx` (`deposit - RULES.spinCost`, `deposit - gs`)
- Wins: `src/screens/Play.tsx` (`winnings + RULES.perWin` / `RULES.geniusWin`)
