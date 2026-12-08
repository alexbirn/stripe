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

## Next

1. Commit G2 (6 files, `BULU-7: …`) and `fly deploy`.
2. U2: the sandbox name still shows as "Bulu sandbox" in Checkout. Check where the name is set.
3. U3: one live 4242 payment. U4: rehearse switching a payment method off and on.
4. V2: final live check, then `/story-check BULU-7` and `/story-pr BULU-7`.
