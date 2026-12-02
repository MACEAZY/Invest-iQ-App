# Investiq

Study your own lecture notes, get rewarded for every right answer.

Investiq is a mobile app for Nigerian university students. Students upload lecture PDFs, slides or photos of their notes; the app turns them into practice questions, shows the source page for each answer, and schedules check-ins on weak topics. Practising earns spins on **Spin & Earn**, a trivia dial that pays ₦200 per correct answer, with a Genius level for higher stakes.

> The AI note reading, payments and OTP are simulated in this prototype. Data is stored on the device only.

## Repository layout

| Folder | What it is | Live at |
| --- | --- | --- |
| [`website/`](website/) | Public waitlist site (static HTML, CSS, JS), desktop and mobile layouts | https://investiq.study |
| [`mobile/`](mobile/) | Expo student app for iOS, Android and web | https://investiq-app-xi.vercel.app (web) |
| [`docs/`](docs/) | Product updates, decisions and wallet rules | |

## Run the website

```bash
cd website
python3 -m http.server 8080   # or: npx serve .
# open http://localhost:8080
```

No install or build step. Vercel serves the folder as is.

## Run the app

Expo SDK 58 · React Native 0.88 · TypeScript · runs in **Expo Go** (no custom native code).

```bash
cd mobile
npm install
npx expo start      # scan the QR code with the Camera app (iOS) or Expo Go (Android)
npx expo start -c   # same, clearing the bundler cache
npx expo start --web
```

Web build: `npx expo export -p web --output-dir dist` (from `mobile/`).

## What's in the app (`mobile/`)

| Area | Where |
| --- | --- |
| Splash, onboarding, login | `src/screens/Splash.tsx`, `Onboarding.tsx`, `Login.tsx` |
| Create account (phone → OTP → password → username → study setup) | `src/screens/SignUp.tsx` |
| Study tab: uploads, AI reading, practice, notes viewer, results, check-ins, paywall | `src/study/` |
| Spin & Earn, leaderboard, history, profile | `src/screens/` |
| Bottom sheets (withdraw, top up, categories, rules) | `src/sheets.tsx` |
| Design tokens and the Typography scale | `src/theme.ts` |
| Shared UI (Input, Button, Icon, sheets, keyboard handling) | `src/ui.tsx` |
| Investiq logo and icon set | `src/brand.tsx`, `src/icons.json` |
| Game rules (spin cost, rewards, caps) | `src/data.ts` → `RULES` |
| Study rules (free uploads, streaks, spins per correct answer) | `src/study/content.ts` → `STUDY` |

## Design

The source of truth is the Figma file **Spin-to-Play** (Investiq): screens, the Input Field component, DM Sans Typography styles, color variables and the Mobile grid (4 columns, 16px margins).

## Product updates

For the product manager: what changed and when is in [`docs/PM_UPDATES.md`](docs/PM_UPDATES.md); decisions and requests go in [`docs/PM_DECISIONS.md`](docs/PM_DECISIONS.md). Wallet rules: [`docs/WALLET.md`](docs/WALLET.md).
