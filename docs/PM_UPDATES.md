# Investiq: PM updates

This is the product manager's feed. Every change to the app or the Figma design is logged here, in the same push as the change. Newest entries are first.

Raw link for ChatGPT: https://raw.githubusercontent.com/MACEAZY/Invest-iQ-App/main/docs/PM_UPDATES.md
Decisions from the PM go in [`PM_DECISIONS.md`](PM_DECISIONS.md).

---

## Current state (as of 2026-11-28)

**Investiq** is a mobile app for Nigerian university students. Students upload their lecture notes, practise with AI questions on them, and earn cash rewards on a spin-the-dial trivia game.

- **Stage:** a clickable front-end prototype (Expo / React Native, tested on iPhone via Expo Go). The Figma design and the app are in sync.
- **Not real yet:** there is no backend. AI note reading, OTP, payments, top-ups, withdrawals and the leaderboard are simulated, and data lives on the phone.
- **Domain:** investiq.study
- **Repos:** the app is `MACEAZY/Invest-iQ-App` (`mobile/` is the Expo app). The waitlist site is its own repo, `MACEAZY/investiq-Website`, with a preview-then-approve release rule.
- **Tabs:** Study · Spin to Earn · Leaderboard · Play Wallet.
- **Money:** two balances, the Play wallet and Available to withdraw. The rules are in [`WALLET.md`](WALLET.md).
- **Pricing:**
  - Pro is ₦1,500 a month, and free users get 1 free upload.
  - Each day starts with 4 free spins, then each spin costs ₦50, and a right answer pays ₦200.
  - Spin winnings are capped at ₦1,500 a day.
  - Genius rounds cost ₦1,000 to enter (₦800 on a 7-day study streak) and pay ₦1,500 for 3 of 3 right.
- **Next phase:** backend integration. That covers accounts and OTP, the wallet ledger, payments, the game server, the study AI, the leaderboard and notifications.

### Open decisions for the PM

- [ ] How is Pro paid: by card or from the Play wallet? It can never be paid from Available to withdraw.
- [ ] Should the daily spin cap stay at ₦1,500? It isn't a multiple of the ₦200 win, so the alternatives are ₦1,400 or ₦1,600.
- [ ] When the balance is under ₦1,000, should Withdraw be faded and disabled, or always active with the minimum explained?
- [ ] What number should "Top up · ₦…" show on Wallet History: the Play wallet balance, another number, or none?
- [ ] The Withdraw Reward button was removed from the Play screen, so withdrawals now happen from Play Wallet or Profile. Is that intended?
- [ ] Is there a Pro free trial, and do invites earn a reward? Banners promise neither today.
- [ ] Legal position on paid spins and Genius stakes in Nigeria: are they a skill game, or do they need a gaming licence?
- [ ] What does "ahead of X% of students" compare against: all users, the same university, or the same course?

---

## Log

### 2026-12-04 01:05 · App updated to the new Figma "New User" section: onboarding, splash, login as a modal

- **Login is now a modal.** It opens over the onboarding screen (card with "Study. Answer Questions. Get Rewarded.", a pill phone field with a +234 country chip, a password field, Continue, "New here? Create an account", and the terms line). Continue stays pale until a 10-digit phone and a password are entered. The old full-screen login was removed.
- **Returning users** (already onboarded, logged out) land on onboarding with the login modal already open. "Create an account" closes it and goes to sign-up.
- **Onboarding** rebuilt to match Figma: new photos and copy for all 3 slides (new Slide 3 photo), progress bar above the headline, gold Next / Create Account button, a "Not New? Login Here" button under it, Skip on slides 1 and 2, and the new floating cards (Accuracy, Study Reward payout, quiz question and leader chip).
- **Splash** now uses the lavender background with the faint brain pattern.
- **New phone field** (`PhoneField`) is used by the login modal. Sign-up still uses the old phone input because its Figma component did not change.
- **Screens affected:** Splash, Onboarding, Login (modal), the app entry flow. No wallet or money logic touched.
- **Decisions raised:** the Figma password field has no show/hide eye, so it was left out. Should it come back? Slide 1's text block sits 8px left of slides 2 and 3 in Figma; the app aligns all three at 24.

### 2026-12-02 16:10 · Website split into its own repo; app repo keeps mobile/ (branch only)

- The waitlist site now lives in `MACEAZY/investiq-Website` (PR #1 merged: release rule and preview flow). The `website/` copy was removed from the app branch.
- The app branch `chore/organize-investiq` holds the move of the Expo app into `mobile/`, with no app code change. Not merged.
- Decision for Israel: set the `investiq-app` Vercel Root Directory to `mobile` before merging.

### 2026-12-02 14:40 · Repo reorganized into website/ and mobile/ (branch only, superseded)

- On branch `chore/organize-investiq`: the Expo app moved into `mobile/`, and the waitlist site (from the investiq-coming-soon repo, with its full history) now lives in `website/`.
- No screen, copy or behavior changed in either project. Every file is identical to what was live before the move.
- Not merged and not deployed. investiq.study is untouched.
- Decision for Israel: merging needs one Vercel setting first (the app project's Root Directory set to `mobile`), and a choice on whether investiq.study should deploy from this repo.

### 2026-12-02 13:30 · App now live on the web (mobile browser)
- The Expo app now exports to web (`npx expo export -p web`) and is live at https://investiq-app-xi.vercel.app — same screens, same code, no install needed. Tested at a 390×844 mobile viewport: onboarding, skip-to-login, no console errors.
- New Vercel project **investiq-app**, linked to this GitHub repo's `main` branch, so every future push auto-deploys the web build.
- Not yet on investiq.study — that domain already serves Israel's own actively-maintained "coming soon" waitlist site (separate repo, `MACEAZY/investiq-coming-soon`), so this deploy deliberately didn't touch it. If a subdomain like `app.investiq.study` should point here, that needs Israel (I don't have access to manage that domain from here — `get_domain` came back 403, it's outside this Vercel scope).
- Nothing about the app changed — this is only a new place to run the existing build.

### 2026-12-02 13:19 · Domain acquired: investiq.study
- No code change yet. Israel's secured the domain https://investiq.study/ for the project.
- Not wired into anything yet — app.json has no associated domains, universal links, or web config pointing at it. Worth deciding what the domain is for first (marketing site, app download/deep-link page, or both) before building against it.

### 2026-12-02 12:50 · Figma file: cleaned up into per-flow sections
- No app/code change — this is a Figma-organization pass, done at Israel's request to match how the KD-Ride reference file sections its screens (one named section per flow, screens laid out left-to-right inside it).
- The old single 27-child "Spin to Play — Screens" section was split into 9 named sections: Login, Play to Earn, Genius mode, Wallet, Notifications, Choose category, Leaderboard, Profile, Paid spins.
- "Study feature — Screens" renamed to **Study feature**; "New User" renamed to **Onboarding — Welcome rewards**.
- Stray duplicate frames (a loose extra "01 · Login", three orphaned "Generated Image" frames, one misplaced duplicate of "S7 · Reading your notes" sitting inside the Onboarding section, one duplicate "00.1 · Onboarding — Rewarding intelligence" inside the New User section) were moved into the existing **Trash** section, not deleted, and Trash was resized to enclose everything in it.
- **Flagged, not touched:** the "Onboarding" section still has 5 near-identical copies of "S1 · Setup — University" (ids 30:2665, 49:5243, 49:5458, 49:5640, 49:5754). Couldn't tell which is the final version without risking deleting the right one — worth Israel picking the keeper and the rest can go to Trash.

### 2026-11-28 14:20 · Navigation: new tab bar
- The tabs are now **Study · Spin to Earn · Leaderboard · Play Wallet**. "Spin & Earn" was renamed, and the History tab became Play Wallet, with a wallet icon. It still opens Wallet History.
- The new bar style from Figma: 12px corners, a thin border, a softer shadow, 4 evenly spaced tabs, and an active pill that grows from 40 to 56px.
- Note for design: the "Active4" variant of the Figma Tab Bar still has two tabs labelled "Study" and no Play Wallet tab.

### 2026-11-28 11:03 · Study home: Study streak wording
- The heading now reads "🔥 Start Study streak" (or "4-day Study streak" once started), at 24px as in Figma.

### 2026-11-28 10:52 · Wallet History redesign
- The screen is titled "Wallet History". Play Wallet and Available to withdraw sit side by side.
- A "Won · Last 7 days" box shows the trend against the previous week; this replaced the 30-day Won/Lost boxes.
- A gold "↑ Withdraw" button and "Top up · ₦…" sit under the balances.
- Filters: All, Winnings, Deposits, Withdrawals, Losses. "Processing" shows in gold.

### 2026-11-28 10:46 · Wallet rules documented
- The wallet rules are written down for the backend in `docs/WALLET.md`:
  - Top-ups go to the Play wallet.
  - All stakes come from the Play wallet.
  - Wins go to Available to withdraw.
  - Withdrawals come from Available to withdraw.
  - Users can never stake from Available to withdraw.
- The app already followed these rules.

### 2026-11-28 10:30 · Play screen: "Play wallet"
- "Wallet Balance" was renamed to **Play wallet**, with a wallet icon, in both Figma and the app. It shows the Play wallet balance.
- The "Earned Reward" label and its Withdraw button were removed from the Play screen to match Figma.

### 2026-11-28 10:10 · Banners matched to the adjusted Figma designs
- A flat gem icon is now the single premium marker everywhere.
- Banner buttons are 40px tall with 12px corners.
- Copy and sizing updates across all banners. Three banners came back into the rotation: Pro teaser, Spin ready and Next free spin.

### 2026-11-28 09:40 · Banners: swipe carousel and illustrated designs
- The rotating banners became a swipeable carousel. It still auto-advances every 5 minutes, and the dots show the position.
- Pinned (must-do) banners can be swiped left to snooze them until tomorrow.
- Nine new illustrated designs, based on the owner's reference images: Spin & Earn promo, Invite friends, Exam prep, Go Pro, two compact upgrade/free-spin strips, Rank card, Weekly leaderboard, and Correct answers stat.

### 2026-11-28 09:03 · Smart banner system on Study home
- One banner slot now reacts to what the student needs to do next.
- Must-do banners stay pinned until done or snoozed with "Do this later": Add courses, Check-in due, Streak at risk after 6pm, and First upload.
- Upgrade, reward and tip banners rotate every 5 minutes.

### 2026-11-28 08:43 · Study home: upload card, courses, upload screen
- The upload card gained "Do this later", which slides it out to the left for the day.
- Courses show as horizontal cards, with "See All" leading to a full list.
- The upload button names what is being uploaded: Upload PDF, Upload Slides or Upload Photos.
- A premium note sits above the upload button: "1 free upload left · Pro unlocks unlimited".

### 2026-11-27 · Investiq app added to the repo
- The first full prototype was pushed: rebrand, onboarding, Create Account flow, Study feature, Spin to Earn, Leaderboard, History and Profile.
