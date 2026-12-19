# Investiq: PM updates

This is the product manager's feed. Every change to the app or the Figma design is logged here, in the same push as the change. Newest entries are first.

Raw link for ChatGPT: https://raw.githubusercontent.com/MACEAZY/Invest-iQ-App/main/docs/PM_UPDATES.md
Decisions from the PM go in [`PM_DECISIONS.md`](PM_DECISIONS.md).

---

## Current state (as of 2026-12-19)

**Investiq** is a mobile app for Nigerian university students. Students upload their lecture notes, practise with AI questions on them, and earn cash rewards on a spin-the-dial trivia game.

- **Stage:** the app (Expo / React Native) now runs on a real backend (Supabase). Accounts, both wallets, spins, Genius rounds, study rewards, history and the leaderboard are on the server. See [`BACKEND.md`](BACKEND.md).
- **Study AI (new):** built, currently in **mock mode** (no AI credit used; set `AI_MODE=live` to switch). Uploads are read by Claude (Haiku 5.5) on the server: topics, questions, flashcards, a study guide and a tutor that cites pages. Answers are checked on the server. Cost cap $2/day total; free students get 3 uploads and 30 tutor questions a day.
- **Not real yet:** OTP (any 4 digits pass), payments (top-ups are test money), payouts (withdrawals stay pending), Pro payment, and notifications.
- **Domain:** investiq.study
- **Repos:** the app is `MACEAZY/Invest-iQ-App` (`mobile/` is the Expo app). The waitlist site is its own repo, `MACEAZY/investiq-Website`, with a preview-then-approve release rule.
- **Tabs:** Study · Spin to Earn · Leaderboard · Play Wallet.
- **Money:** two balances, the Play wallet and Available to withdraw. The rules are in [`WALLET.md`](WALLET.md).
- **Pricing:**
  - Pro is ₦1,500 a month, and free users get 3 free uploads a day.
  - Each day starts with 4 free spins, then each spin costs ₦50, and a right answer pays ₦200.
  - Spin winnings are capped at ₦1,500 a day.
  - Genius rounds cost ₦1,000 to enter (₦800 on a 7-day study streak) and pay ₦1,500 for 3 of 3 right.
- **Next phase:** a payment provider for top-ups and payouts, and an SMS provider for OTP.

### Open decisions for the PM

- [ ] Course Notes tab: needs its own Figma design (built in the Study home style for now).
- [ ] Profile → Best streak: the design shows a chevron; what should it open?
- [ ] Study AI limits: free students get 3 uploads, 30 tutor questions, 3 study guides and 3 "more questions" a day; the whole app is capped at $2 of AI a day. Are these right? (Change them in `app_config.ai`, no release needed.)
- [ ] Original files are deleted once the notes are read (only the text is kept). Keep that, or keep files until the student deletes the deck?
- [ ] New screens with no Figma design yet: Flashcards, Study guide, Ask your notes (tutor), and the reading-progress view on a new upload.
- [ ] Privacy notice: students' notes are sent to Anthropic (Claude) to be read. This needs a line in the privacy policy before launch (Nigeria Data Protection Act).


- [ ] SMS provider for codes: password reset shows a test code on screen until one is connected (`sandbox_otp`), and sign-up still accepts any 4 digits.

- [ ] Payment and SMS providers: which ones (e.g. Paystack for money, Termii or Twilio for OTP)? Both are needed before real users.
- [ ] Bonus spins from studying are capped at 3 a day on the server, because practice questions are still checked on the phone. Is 3 right?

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

### 2026-12-19 · Mock AI mode (no AI credit used)
- **All study AI now runs in mock mode by default.** Uploads, topics, questions, answer explanations, flashcards, the study guide, the tutor and the new recommendations all work, but the answers are made on our server from the student's own notes. No request goes to Anthropic, and it costs nothing.
- Mock answers have exactly the same shape as real AI answers, so the app works the same and nothing changes when we switch.
- Mock can't read PDFs or photos, so those get sample study pages (marked "mock"). Word, PowerPoint and text files use their real text.
- **To go live:** add the Edge Function secret `AI_MODE` = `live` in Supabase (and add Anthropic credit first). Removing it, or any other value, goes back to mock.
- Every AI call is logged with its mode (`ai_usage.mode`), so we can see that mock calls cost $0.
- **New: "What to study next" card** on the Study home. Once a student has notes ready, it suggests up to 3 topics (weakest or not yet practised first) and opens practice, flashcards or the guide. Limits: free 5 a day, Pro 30.
- Tutor: in mock mode it says "your notes don't seem to cover that" for questions unrelated to the notes, like the real tutor.
- Tested: every feature in mock mode on the test server; 22 mock calls, $0, no new Anthropic requests.
- **Open decision:** the "What to study next" card has no Figma design yet; it uses the existing card style. Design it in Figma if you want a different look.
- Note: Maceazy's uploaded POS 101 PDF was read in mock mode, so it shows sample pages. Delete and re-upload it once AI is live.

### 2026-12-19 · AI key connected; waits if the AI account has no credit
- The Anthropic key is saved in Supabase and accepted. The Anthropic account has no credit yet, so no notes can be read until credit is added.
- If the AI account runs out of credit, uploads now wait and retry every 30 minutes (the student sees "paused for a moment") instead of failing.
- A test deck "AI test notes" (CSC 101) is queued on the test account to prove the pipeline end to end once credit is added; it will be deleted after.
- **Affects:** Deck screen messages only.

### 2026-12-19 · Study AI is live (Claude on the server)
- **Uploads are real now.** PDF, Word, text, PowerPoint (.pptx) or up to 12 photos, 15 MB / 60 pages max. The file goes to private storage; the server reads it (scans and handwriting too), finds the topics and pages, and writes about 20 questions and flashcards. Original files are deleted once read.
- **Deck screen:** shows live progress while the notes are read, then topics with pages, Flashcards, Study guide, Ask about these notes, More questions, and Delete.
- **Practice on real notes:** multiple choice, true/false, fill-in-the-gap and short answers. Each answer is checked on the server, then the right answer, explanation and page are shown. Answer keys never reach the phone.
- **Rewards fixed:** spins now come only from answers the server checked, on first tries at multiple choice, true/false and fill-in. Retakes and short answers don't earn spins. Each set pays once, with an audit record. (Sample decks on the phone still use the old claim until the merge; then the old claim is switched off.)
- **New screens:** Flashcards, Study guide, Ask your notes (answers only from the student's notes, with page links).
- **Limits and cost:** Haiku 5.5 only; free: 3 uploads / 30 tutor questions / 3 guides a day; $2 a day total cap with an off switch. Every AI call is logged with tokens and cost (`ai_usage`).
- **Affects:** Upload, Deck, Practice, Revision check-in, Course Notes, Study home, Profile ("free today"), banners.
- **Decisions raised:** see the four new open decisions (limits, keeping files, Figma for new screens, privacy notice).

### 2026-12-19 · New Study home, new bottom navigation, Profile links (Figma 216:8427, 216:8916)

- **Study home (rebuilt to the new design):** "Welcome Back" + name and course line, a ring showing study progress this month, an upload banner with a + button, a "Today's focus" card (deck, short description, questions · topics, Start practice, time estimate, Next Up topic), a Monday–Sunday streak strip (flame = studied, red × = missed, blue dot = today, grey dot = coming up), and My courses.
- **Bottom navigation (everywhere):** Study · Course Notes · Spin & Earn · My Profile, in the new rounded style.
  - **Course Notes** is a new tab: uploads grouped by course, revision check-ins (moved off the Study home) and an upload button. There is no Figma frame for it yet, so it follows the Study home's style.
  - **Leaderboard** and **Wallet History** are no longer tabs. They open from Profile.
- **Profile:** is now the My Profile tab. **All-time rank** has a chevron and opens the Leaderboard. **Total earned** has a chevron and opens Wallet History. The blue card now says "Current Rank".
- **How the numbers work:** "progress this month" = days with a practice session this month ÷ days in the month. The streak strip uses the practice days saved on the phone plus the current streak from the server.
- **Removed from the Study home:** the dark streak card, the smart banners and the Recent uploads list (uploads are in Course Notes).
- **Decisions raised:** (1) the Course Notes tab needs a Figma design; (2) the Profile design shows a chevron on Best streak too, but nothing is linked to it yet.

### 2026-12-19 · App switched to the new brand blue; "Login Here" on Create Account

- **Brand colour:** the app now uses the new primary #3542D5 and its family (lighter/darker blues, deep #141F71, night #090E39, tints), the same as the Figma variables. This covers buttons, links, tabs, gradients, banners and shadows. The colour change in Figma did not reach the app by itself; app colours live in `mobile/src/theme.ts`.
- **Create Account, phone step (Figma 125:6384):** new "Already have an account? **Login Here**" link above Send OTP. It opens the login card.
- **Splash:** uses the final friends illustration supplied by Israel.
- **Onboarding slides:** now move to the next slide by themselves every 8 seconds, looping back to the first. A swipe restarts the timer; it pauses while the login card is open.
- **Not changed yet:** the app icon image files are still the old purple artwork.
- **Screens affected:** all screens (colour), Create Account, splash.

### 2026-12-19 · New splash screen and onboarding slides (Figma "New User", 125:6233)

- **Splash:** light grey screen with the Investiq wordmark, the line "Rewarding academic commitment", and the three-friends illustration along the bottom. It replaces the lavender splash.
- **Onboarding:** three swipeable slides replace the photo slides: "Study. Learn. Earn Rewards", "Challenge Your Brain To Work" and "Free Spins Every Day". Each has a hand-drawn illustration on top and a dark rounded panel with the copy, a pager and a **Get Started** button.
- **Get Started** (on every slide) opens the normal Create Account flow (phone number → OTP → password …).
- **Login:** returning students still get the login card automatically. (A "Login Here" link on Create Account followed in the next update.)
- **Screens affected:** splash and onboarding. Old onboarding photos removed from the app.

### 2026-12-17 · Forget Password flow, and Remember Me on login

- **Login card (Figma 178:5720):** adds a "Remember Me" checkbox (on by default) and a "Forget Password" link between the password field and Continue. When Remember Me is off, the student is signed out the next time the app opens.
- **Forget Password (Figma 176:5457):** phone number → Enter OTP (4 circles, checked as soon as the 4th digit is in, resend after 30s) → Reset Password (new + re-enter, show/hide on the first) → signed in with the new password.
- **Server:** new `auth-reset` function. The code is random, only its hash is stored, it expires in 10 minutes, and wrong tries are limited. The reset ticket works once.
- **Test mode:** no SMS provider yet, so the code is shown on the OTP screen ("Test mode, no SMS yet"). Switch `sandbox_otp` off before launch.
- **Screens affected:** login card, plus three new screens (Forget Password, Enter OTP, Reset Password).
- **Decision raised:** the SMS provider (under Open decisions).

### 2026-12-17 16:45 · Two branches: live and test; test accounts cleared

- **Workflow:** each repo (app and website) now has only `main` (live) and `test` (test site). Changes go straight to `test`; when Israel says "merge", a pull request from `test` to `main` is opened for him to merge.
- **Links:** live app https://investiq-app-xi.vercel.app, test app https://investiq-app-test.vercel.app, live site https://investiq.study, test site https://test.investiq.study.
- **Backend:** all test accounts and their test money were deleted. The database starts empty, and the 30 trivia questions are kept.
- **Decision raised:** live and test share one database. A separate test database (Supabase branching, paid) is worth it before real users.

### 2026-12-17 · Backend live on Supabase; the app now uses it

- **New backend:** Supabase project for Investiq. Database tables, money functions and a sign-up function are in `supabase/`, and the details are in [`BACKEND.md`](BACKEND.md).
- **Accounts:** sign-up and login are real (phone + password). The OTP step is still simulated.
- **Wallets:** both balances live on the server, and every movement is logged in a ledger. The `WALLET.md` rules are enforced there, including "no money from Available to withdraw into the Play wallet".
- **Spins and Genius:** the server picks each question, checks the answer and the 8-second limit, and pays wins. The answers are no longer in the app, so they can't be looked up. A Genius round survives a reload, and leaving mid-question counts as a miss.
- **Daily cap:** the ₦1,500 cap is exact. After seven ₦200 wins (₦1,400), the eighth right answer pays ₦100.
- **Top-up:** test money only, behind a switch (`sandbox_payments`) that must be turned off before real money.
- **Withdraw:** students add a payout account (bank, 10-digit number, name), and only the last 4 digits are stored. The ₦1,000 minimum is enforced. Requests show as Pending, because no payout provider is connected yet.
- **Leaderboard and Profile ranks:** real players only. The sample players and made-up numbers (#212, 18,400 players, "▲ 3 places") are gone. With few testers the board will look empty.
- **Study:** bonus spins and the study streak are granted by the server, capped at 3 bonus spins a day. Notes, decks and practice questions are still the samples on the phone.
- **Removed:** the sample money, history and sample notifications that new installs used to start with. Testers start at ₦0.
- **Tested:** in SQL as a signed-in user, then live from the preview in a browser. The browser test caught a permissions bug that blocked sign-up, and it's fixed.
- **Also:** carried over the responsive onboarding-card fix that missed the last merge, and added an ESLint config so `npm run lint` works.
- **Screens affected:** Login, Sign-up, Play (spin and Genius), Play Wallet/History, Leaderboard, Profile, Practice results, Revision check-in, top-up and withdraw sheets.
- **Decisions raised:** the payment and SMS providers, and the study bonus cap (both under Open decisions).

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
