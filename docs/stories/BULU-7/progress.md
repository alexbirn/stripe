# BULU-7: Polish pass + submission — progress

- **Key:** BULU-7 · **Title:** Polish pass + submission · **Roadmap:** M3 (submission)
- **Started:** 2026-12-08 · **Branch:** `feature/BULU-7-polish-submission`, cut from `Develop` (45551db; matches `main` and origin)
- **Spec:** `spec.md`, Approved 2026-12-08 · **New decisions:** D-32, D-33 (appended to `docs/decisions.md`)

## Decisions made in /story-start (question → answer)

1. Where does the submission note live? → **Outside the repo**, in a gitignored `submission/note.md` (D-32).
2. Is the demo script committed? → **No, kept private** in `submission/demo-script.md` (D-32).
3. Stripe test data before the meeting? → **Keep the history** as demo material (D-33).

## Constraint

The test payments in the whole-flow check run on a local production build (localhost), because card entry on the fly.dev host isn't allowed for the agent. The live URL is checked read-only, and the user makes one live 4242 payment.

## Open questions

- ~~A1~~ **Settled** (docs.stripe.com/testing, 2026-12-08): `4242…` succeeds, `4000 0000 0000 0002` declines, `4000 0025 0000 3155` asks for 3D Secure.
- A4: the sandbox has been renamed by the user (F-1). The portal header and Checkout line are re-checked in V2.

## /story-plan (2026-12-08)

- `BULU-7.plan.md` was **approved by the user on 2026-12-08**. No `design.md`.
- **Groups:**
  - **G1, find:** my whole-flow check (V1) and the user's `/code-review` (CR).
  - **G2, fix and write (plinth-no-java):** accepted fixes, README, `.gitignore`, `architecture.md`.
  - **G3, private documents (me):** the note and the demo script.
  - **G4, live (user, then me):** deploy, sandbox rename, one live payment, a payment-method rehearsal, then my final check.

## G1 · V1 whole-flow check (2026-12-08)

**Live (bulu-demo.fly.dev, read-only):**
- **Pages:** `/` (monthly and annual: `home-live.jpg`, `home-annual-live.jpg`), `/checkout` for three plans (`checkout-live.jpg`, which also shows F-1 and F-4), `/return` with a paid session and with `abc`, a bad-plan `/checkout`, and an unknown path.
- **Results:** no console errors on any page. At 375 px, all seven pages have no horizontal overflow (`scrollWidth` 360 inside a 375 frame with a scrollbar).
- **Health:** `/api/health` is ok.

**Local production build (localhost:4455, same test account):**
- Premium monthly with `4000 0000 0000 0002` → Stripe's inline "Your credit card was declined" (`decline-local.jpg`).
- Retried in the same form with 4242 → `/return` "You're subscribed · Bulu Premium · $19.99 billed monthly · Next payment January 8, 2027".
- Manage subscription → portal → the browser's back button → the button is ready again (the `pageshow` reset works).
- No console errors.

**Findings:**

| # | Finding | Proposal |
|---|---|---|
| F-1 | Checkout's authorization line ("you authorize **Bulu sandbox** to charge you") and the portal both show the sandbox name | **No code.** U2: rename the sandbox |
| F-2 | `/checkout` with a bad plan ("That plan isn't available") and the 404 page use the bare message layout, while every `/return` outcome uses the card | **Fix now:** give both the same card as `/return` (markup and CSS only) |
| F-3 | Mobile `/checkout`: our order summary, with its full feature list, stacks above Stripe's own summary ("Subscribe to Bulu Basic $89.99 per year"). The plan is shown twice, and the payment form starts about 600 px down | **Fix now:** below the two-column breakpoint, hide the feature list in our summary and keep the name, price, savings line and Change plan |
| F-4 | Desktop `/checkout` shows our summary beside Stripe's header summary | **No change:** Stripe's header is part of Embedded Checkout. Our card adds the features and Change plan. Mention it in the demo script |

**User's decisions (2026-12-08):**
1. F-1: done by the user (sandbox renamed).
2. F-2: fix.
3. F-3: fix.
4. F-4: no change.

F-2 and F-3 go into G2 · T1.

## G1 · CR code review (2026-12-08)

- `/code-review` covered the branch diff, which is docs only, so it found no code bugs.
- **User's decision:** skip a whole-app review. BULU-2 to BULU-6 were each reviewed story by story.

| # | Finding | Decision |
|---|---|---|
| R-1 | A4 was still listed as open after the sandbox rename | **Fixed:** marked as renamed, to be re-checked in V2 |
| R-2 | AC-1's payment flow wasn't run at 375 px | **Logged as covered.** At 375 px, the success card and the Manage subscription button were checked in BULU-6 (`cancels-375.png`); today all 7 live pages render with no overflow. The card form is Stripe's own UI. No new run |
| R-3 | The spec header left out D-33 | **Fixed** |
| R-4 | Commit `d20036e` isn't in `BULU-7: …` form | **Left as is.** No history rewrite; `BULU-7: …` from now on |
| R-5 | Three screenshots weren't referenced | **Fixed:** each is cited in V1 |
| R-6 | "Four commands" was miscounted | **Fixed:** "a `.env` file and three commands" |

## G2: implemented (2026-12-08)

- **Implemented** via plinth-tech-lead → plinth-no-java, T1–T4.
- **Checks re-run by the main session:** typecheck ✔, 197/197 tests ✔, build ✔. `git check-ignore` confirms `submission/` is ignored.
- **Local visual check:**
  - "That plan isn't available" and the 404 now sit in the `/return` card.
  - Mobile `/checkout` shows only the name, price, savings and Change plan, with no overflow at 375.
  - Desktop is unchanged.
- **Extra one-line fixes accepted in `architecture.md`**, all corrections to facts that had gone stale: PayPal → Cash App Pay (D-26), the summary expand and shape, the test line, and the 404 route.
- **Still open:**
  - Checkout's authorization line still says **"Bulu sandbox"** after the rename (seen locally on 2026-12-08). To recheck in V2.
  - `architecture.md` lists "Accounts v2 customer objects", which isn't on the roadmap's parked list. Kept as a real "with more time" item.

## G3: drafted (2026-12-08)

- `submission/note.md` (about 1,100 words, under the four headings, each claim citing D-n) and `submission/demo-script.md` (setup, flow, Dashboard examples, payment-method toggle, questions and answers).
- Both are gitignored (D-32). The user edits the note's voice and adds the repo URL.

## G4 · V2 final live check (2026-12-08)

- **Deploy:** the live CSS asset `index-27KmV9pU.css` matches the local build of the committed G2 code. `/api/health` is ok.
- **Live, at 1280 px:**
  - "That plan isn't available" (`bad-plan-live.jpg`) and the 404 (`404-live.jpg`) render in the card.
  - The console has no errors.
- **Live, at 375 px** (`mobile-375-live.png`): `/`, `/checkout` (Premium annual), `/return` with an existing paid session, and the 404.
  - `scrollWidth` is 360 on every page.
  - `/checkout` hides the feature list.
  - `/return` shows "Your Bulu Premium plan won't renew · Cancels on December 8, 2027".
- **U2 / F-1:** **cosmetic, accepted by the user.** Checkout's authorization line and the portal keep the sandbox's name ("Bulu sandbox"). No change.
- **U3** (live 4242 payment) and **U4** (payment-method toggle rehearsal) are the user's own manual steps. The local payment run in V1 covers the payment path for AC-1.
- **Hygiene (AC-6):**
  - `git ls-files` contains nothing from `submission/`, and `git check-ignore` confirms both drafts are ignored.
  - The only full-length key in tracked files is the publishable `pk_test_` key in `fly.toml` (D-13). Every other match is placeholder text.

## /story-check (2026-12-08)

**Scope:**
- The story diff runs from BULU-6 (`45551db`) to the working tree. `main`, `Develop` and the feature branch are all at `6db4a2c`, and `Develop` is 3 commits ahead of `origin/Develop`.
- It covers 15 files, all in the plan's checklist. The code change is small (72 lines, markup and CSS only).
- **Uncommitted:** this log and 3 V2 screenshots.

**Checks:**
- **Build:** typecheck ✔ · tests 197/197 ✔ · build ✔.
- **Secrets:** none in the diff, and no `STRIPE_SECRET_KEY` in `src/client`.
- **Code hygiene:** the only `console.log` is the server's startup line, which is intended. No TODOs, and no placeholder copy in the README or the client.
- **Tracked files:** nothing from `dist/`, `.env` or `submission/`.

**AC evidence:**

| AC | Result | Evidence |
|---|---|---|
| AC-1 | Pass | V1, run locally: the decline shows inline, 4242 → success, and portal → back works. Live at 1280 and 375: every page renders with no overflow and no console errors. 375 px payment run: logged as covered (R-2) |
| AC-2 | Pass | R-1 to R-6 each have a decision; the accepted fixes pass the checks. The user chose to skip a whole-app review (the stories were reviewed one by one) |
| AC-3 | Pass | README: live URL → try-it → cards → what's inside (D-n) → `.env` and 3 commands → deploy → links. No placeholder |
| AC-4 | Pass | `submission/note.md`: 4 headings, about 980 words, claims cite D-n, ignored by git |
| AC-5 | Pass | `submission/demo-script.md`: flow, Dashboard examples ($185.00 proration invoice, pending cancel), Cash App Pay toggle, portal, questions and answers; ignored by git |
| AC-6 | Pass | Only the `pk_test_` key in `fly.toml` is tracked; no private files are tracked |
| AC-7 | Pass, with an accepted exception | The live site matches the README's steps. "Bulu sandbox" stays as a cosmetic issue the user accepted (F-1) |

**Open:** none that block. U3 (live 4242 payment) and U4 (toggle rehearsal) are optional rehearsals for the user.

## PR text (2026-12-08)

**Commit message** (for the remaining uncommitted change):

```text
BULU-7: Record final live check and story check

V2 evidence (live at 1280 and 375 px, hygiene) and the /story-check result, with three live screenshots.
```

**PR title:** `BULU-7: Polish pass, reviewer-first README and submission prep`

**PR description:**

```markdown
## Summary
The demo is ready to submit. The error pages match the rest of the flow, mobile checkout gets to the payment form sooner, and the README
tells a reviewer within a minute what to click and which test card to use.

## Changes
- **Client:**
  - "That plan isn't available" and the 404 page use the same card as the success page.
  - On narrow screens, the checkout summary hides its feature list (Stripe's own summary sits right below it).
  - Markup and CSS only. The unused `.message-page` styles are removed.
- **Docs:**
  - README rewritten reviewer-first: live URL, a try-it path, test cards (success, decline, 3D Secure), what's inside (with D-n), run
    locally, deploy, repo guide.
  - `docs/architecture.md` brought up to date: the portal flow, the live subscription read, the seed configures the portal, Cash App
    Pay instead of PayPal, the 404 route, and the not-built list.
  - `.gitignore` ignores the private `submission/` folder.
  - The BULU-7 story folder: spec, plan, progress log, screenshots.

## Decisions
- [D-32](docs/decisions.md): the submission note and the demo script are private working files in a gitignored `submission/` folder.
- [D-33](docs/decisions.md): the Stripe test data is kept as demo material (a proration invoice, a scheduled downgrade, a pending cancel).

## How to test
- Live: https://bulu-demo.fly.dev
  - `/checkout?plan=bad&interval=weekly` and `/no-such-page` show the card.
  - `/checkout?plan=premium&interval=annual` at 375 px shows a compact summary.
- Local: create `.env` as described in the README, then `npm install && npm run seed && npm run dev` → http://localhost:5173.
  - Pick a plan and pay with 4242 4242 4242 4242 (any future date, CVC and ZIP) → success page → Manage subscription → back.
- `npm run typecheck && npm test && npm run build` (197 tests).

## Acceptance criteria
- [x] AC-1 Whole-flow check: V1 locally (decline, 4242, portal → back) and live at 1280 and 375 px; findings F-1 to F-4 decided.
- [x] AC-2 Code review: R-1 to R-6 decided and fixed where accepted.
- [x] AC-3 Reviewer-first README with no placeholder: read through, and every command exists in `package.json`.
- [x] AC-4 Submission note draft: four headings, about 980 words, citing D-n; gitignored (`git check-ignore`).
- [x] AC-5 Demo script: the flow, the Dashboard examples, the payment-method toggle, the portal, questions and answers; gitignored.
- [x] AC-6 Repo hygiene: only the `pk_test_` key in `fly.toml` is tracked; no private files.
- [x] AC-7 The live site matches the README. "Bulu sandbox" in Checkout and the portal is accepted as cosmetic (F-1).

## Screenshots
`docs/stories/BULU-7/screenshots/`: `bad-plan-live.jpg`, `404-live.jpg`, `mobile-375-live.png`, `decline-local.jpg`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```

### Note material

- **Built:** a polish pass driven by a whole-flow walk at desktop and 375 px, not by guesswork.
  - It found the error pages lagging behind the redesigned success card.
  - It found the plan shown twice on mobile checkout, which pushed the payment form about 600 px down.
  - Both were fixed in markup and CSS only.
- **Judgment calls:**
  - The note and demo script stay private (D-32), and the test data stays as demo material (D-33).
  - "Bulu sandbox" was accepted as a cosmetic issue rather than worked around.
  - A whole-app code review was skipped, because every story had already been reviewed on its own diff.
- **AI use:**
  - The main session ran the browser walk (local payments, live read-only checks, and 375 px checks in same-origin iframes because the
    window wouldn't resize).
  - plinth-tech-lead → plinth-no-java built the fixes and the README.
  - The main session drafted the note and script from the decision log and each story's note material.
  - `/code-review` on the docs-only diff found six consistency issues: four were fixed, one was logged as covered, and one (a commit-message
    format slip) was left alone instead of rewriting history.

## Next

1. Commit this log and the screenshots (message above). Push `Develop`.
2. Before submitting: add the repo URL to `submission/note.md` and edit its voice. Optionally rehearse U3 and U4.
