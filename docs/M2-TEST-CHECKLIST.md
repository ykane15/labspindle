# M2 Test Checklist — "Schedule" Merge (Beat 2)

Milestone: merge Planner + Career + Meetings into one **Schedule / 日程** section.
Run this after Kimi Code hard-stops on M2. App: `npm run tauri:dev`.
Estimated time: ~5 minutes. Tick each box. Any FAIL → back to the same
session: "M2 fails: [item]. Fix it."

---

## STEP 0 — Before anything (30 seconds)

Take stock of what you currently have, so you can verify it survives:

- [ ] I have ___ planner time-blocks this week (write the number)
- [ ] I have ___ career goals
- [ ] I have ___ meetings

(If your app is empty, first ADD one time-block, one goal, and one
meeting using the CURRENT build — you need data to test survival.)

---

## 1. Sidebar & navigation

- [ ] Sidebar shows ONE new item: **Schedule** (Chinese: **日程**) — not three.
- [ ] The old **Meetings / 会议**, **Planner / 计划**, **Career / 职业** items are GONE.
- [ ] Clicking Schedule opens the new page; the sidebar item lights up as active.
- [ ] Click every other sidebar item (Dashboard, Projects, Literature,
      BoxOffice, Settings) — each still opens its page and highlights correctly.
- [ ] If you had `/planner`, `/career`, or `/meetings` open or bookmarked,
      old routes redirect to Schedule (no blank/error page).

## 2. Data survival (the scary part — check carefully)

On the new Schedule page:

- [ ] My planner time-blocks from Step 0 are ALL visible (count matches).
- [ ] My career goals from Step 0 are ALL visible, with progress intact.
- [ ] My meetings from Step 0 are ALL visible, with dates/notes intact.
- [ ] Fully quit the app, reopen it — everything is STILL there
      (proves it reads the same SQLite tables, not a copy).

## 3. Everything still works (add / edit / delete)

- [ ] Add a NEW time-block on the Schedule page → appears → survives app restart.
- [ ] Edit an existing time-block (change time or type) → saves.
- [ ] Delete a time-block → disappears, stays gone after restart.
- [ ] Add a NEW career goal with a target date → appears → survives restart.
- [ ] Add a NEW meeting with date/time/notes → appears → survives restart.
- [ ] Edit + delete one meeting → works.

## 4. Page quality

- [ ] All three contents (weekly blocks, goals, meetings) are visible on ONE
      page without errors — scroll down and confirm each section renders.
- [ ] Page title says **Schedule**; switch to Chinese — **日程** appears and
      nothing shows English where Chinese is expected (watch for the
      fake-label pattern: `zh ? 'English' : 'English'`).
- [ ] Switch to Chinese and check the sidebar item too.
- [ ] Try all 6 themes quickly (Settings → theme) — nothing unreadable,
      no white-on-white or broken colors on the Schedule page.
- [ ] Narrow the window (or mobile layout if available) — sidebar/nav
      still works.

## 5. Neighbors untouched

- [ ] Dashboard still opens, stat cards show numbers (it reads meetings &
      deadlines — its "upcoming deadlines/meetings" area should still work).
- [ ] Projects, Literature, BoxOffice, Settings all open normally.

---

## Result

- [ ] ALL boxes ticked → run Prompt C (M2 is on the mandatory-review list),
      then commit: `git commit -m "M2: merge Planner+Career+Meetings into Schedule"`
- [ ] Any FAIL → do NOT commit. Report to the same Kimi session:
      "M2 fails: [exact item and what you saw]. Fix it." then re-run this list.
