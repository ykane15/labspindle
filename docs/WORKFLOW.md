# LabSpindle × Kimi Code — Beginner Workflow

Read this once, then follow it for each milestone (M1→M13).
No guessing needed — every step is literal.

---

## The one-sentence idea

For every milestone: **Prompt B builds it → YOU test it in the app →
Prompt C reviews the code → YOU commit to GitHub.** Then restart for the
next milestone.

## Words you will see (what they actually mean)

| Word | What it means |
|------|---------------|
| **Milestone (M1…M13)** | One job from `LABSPINDLE-ROADMAP.md`. |
| **Session** | One run of the `kimi` program. Quitting `kimi` ends the session; starting `kimi` again = a NEW session. |
| **New session** | NOT a new screen, NOT a new window. Just quit `kimi` (Ctrl+C or `/exit`) and start it again in the SAME terminal window. |
| **Hard stop** | Kimi Code saying "I'm done, waiting." Offers like "Resume when you're ready" are polite filler — IGNORE them. Never let it start the next milestone. |
| **Prompt B** | The builder instruction in `KIMI-CODE-PROMPTS.md`. Contains no task details — it tells Kimi Code to read the roadmap and build the next unchecked milestone. The SAME Prompt B works for every milestone. |
| **Prompt C** | The reviewer instruction in the same file. Fresh-eyes code audit of the last milestone — reports gaps, fixes nothing. |

---

## THE LOOP — 4 beats per milestone, always in this order

### BEAT 1 — Build: new session + paste Prompt B

1. In the project folder, start Kimi Code (or quit the previous one
   first with Ctrl+C / `/exit`, then `kimi` again — same window):
   ```
   cd /Volumes/disk2/labspindle/LabSpindle-Complete/labspindle2
   kimi
   ```
2. Paste the whole Prompt B code block as the FIRST message.
3. Kimi Code reads the roadmap, builds ONE milestone, updates the
   roadmap checkboxes + STATUS LOG, then hard stops.

### BEAT 2 — Test: YOUR eyes in the running app (never skip)

```
npm run tauri:dev
```

Open the roadmap milestone and click-test each "VERIFIED WHEN" item
yourself. Also check Chinese labels (switch language) — fake bilingual
stubs are a known defect pattern.

- **Something fails?** Go back to the SAME session (still open) and type:
  `M-x fails test N: [what you saw]. Fix it.`
  Re-test after. Do NOT proceed to Beat 3 until the app works.
- Quit the app when done testing (Ctrl+C the dev process).

### BEAT 3 — Review: NEW session + paste Prompt C

Quit Kimi Code (Ctrl+C / `/exit`), start it again (`kimi`, same window),
paste Prompt C as the first message.

Why a new session: the session that built the code is grading its own
homework. A fresh session reviews with no bias.

Prompt C outputs a gap list: PASS/FAIL per checkbox with file:line
evidence.

- **Gaps found?** Paste the gap list into a session with:
  `Fix these review findings: [paste list]. Do not start any new milestone.`
  Then re-test (Beat 2) and, for big fixes, re-review (Beat 3).

**When to skip Beat 3:** small, purely visual milestones (like M1) can
skip C if your Beat-2 test passes. ALWAYS run C for the risky ones:
M2 (Schedule merge), M5 (citation engine), M10/M11/M12 (office suite).

### BEAT 4 — Commit: YOU run git (never Kimi Code)

Only after Beats 2 and 3 both pass:

```
cd /Volumes/disk2/labspindle/LabSpindle-Complete/labspindle2
git add -A
git commit -m "M1: welcome screen cleanup"     ← change message per milestone
git push
```

→ Back to BEAT 1 for the next milestone.

---

## Golden rules (never break these)

1. **One milestone per session.** Never say "also do the next one."
2. **Kimi Code saying "done" is a claim, not proof.** Your click-test
   (Beat 2) and the reviewer (Beat 3) are the proof.
3. **You run git, never Kimi Code.**
4. **"Resume when you're ready" = ignore.** Test → review → commit →
   fresh session.
5. **Only one Kimi session at a time** on this project.
6. **Fixes stay in context:** test failures go back to the session that
   built it; review gaps go to a session with the pasted gap list.
7. If a session gets slow or confused: quit it, start fresh, paste the
   relevant prompt with one extra line:
   `Last attempt failed because ___ — avoid that.`
8. If a milestone's VERIFIED WHEN test reveals the roadmap itself was
   wrong (e.g. wrong file listed), correct the roadmap FIRST, then send
   the fix instruction. (Happened on M1 — the correction note is in M1.)

---

## Where you are right now (2026-08-16)

- M1 built, but YOUR test found the wrong screen was edited, and
  Prompt C found fake Chinese button labels in `src/App.tsx`.
- The roadmap's M1 is corrected and reopened; the combined fix
  instruction has been given.
- ⬜ Next: Kimi Code applies the two fixes → you re-test (Dashboard
  empty state: two buttons, one paragraph, EN + ZH) → optional quick
  re-review → commit + push → Beat 1 for M2 (Schedule merge).
