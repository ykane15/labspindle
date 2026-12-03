# LabSpindle × Kimi Code — Prompt Pack

How this works: **the Plan-File Loop.** You run Prompt A once — it audits the
whole app and writes `LABSPINDLE-ROADMAP.md`. You review/edit that file once
(this is your entire specification burden). From then on, every session is
just Prompt B ("implement the next unchecked milestone"). After each milestone
you optionally run Prompt C (fresh-session review). You handle all git
commits/pushes yourself — the agent never touches git.

> **CURRENT STATUS (2026-08-16):** Prompt A has already been run.
> `LABSPINDLE-ROADMAP.md` exists in the repo root and is the approved
> source of truth — 13 milestones, M1–M13. Owner decisions are RESOLVED:
> the merged Planner + Career + Meetings section is named **Schedule /
> 日程**, and M11/M12 each begin with a Step-0 verification of the existing
> editor. Do NOT run Prompt A again unless the owner explicitly asks for a
> full re-audit. Every working session now uses Prompt B. If this file and
> LABSPINDLE-ROADMAP.md ever disagree, **the roadmap wins**.

## Owner decisions (add to this list when a session changes product direction)

| Date | Decision |
|------|----------|
| 2026-08-16 | Planner + Career + Meetings merged into one sidebar/route named **Schedule / 日程**. |
| 2026-08-16 | M11/M12 Spreadsheet and Slides hardening each begin with a Step-0 verification of the existing editor. |
| 2026-08-16 | BoxOffice documents can be popped out into detached native OS windows (`doc-<id>`) using Tauri v2 multi-window; detached windows never open their own SQLite database and route all reads/writes through events to the main window. |
| 2026-08-16 | BoxOffice documents can be saved as standalone `.labdoc` JSON files on disk. File-backed docs own their file path, load/save directly from disk in any window (including detached), and keep working when the main window is hidden. Internal DB-backed docs keep existing behavior. |
| 2026-08-17 | BoxOffice Save/Save As produces standard, interoperable file formats (`.docx`, `.pptx`, `.xlsx`, `.md`, `.txt`, `.py`) instead of `.labdoc`. Files written by LabSpindle can be reopened by LabSpindle, and external files in supported formats can be opened in LabSpindle. The project database continues to autosave independently; app-level File → Save/Save As acts on the active BoxOffice document. |
| 2026-08-17 | BoxOffice documents open in a tabbed multi-document workspace: multiple documents can be open simultaneously; a pinned Library tab is always reachable; clicking a tab switches to that document; inactive tabs preserve unsaved state; the active editor fills the BoxOffice workspace edge-to-edge; and each tab can be popped out into an independent resizable native OS window after awaiting the editor's save. |

Session rules (every time):
1. `cd /Volumes/disk2/labspindle/LabSpindle-Complete/labspindle2 && kimi`
2. Paste ONE prompt as the first message.
3. When it says done: `npm run build` must pass, then `npm run tauri:dev`
   and click-test the "VERIFIED WHEN" items yourself.
4. Only then commit/push to GitHub yourself and start the next session.
5. Agent goes in circles → `/clear`, re-paste the prompt, add one line:
   "Last attempt failed because ___ — avoid that."
6. Never run two Kimi sessions on this repo at once.

---

## PROMPT A — Whole-app audit & roadmap (ALREADY RUN — do not re-run)

> Kept below for reference only. The roadmap it produced is approved and
> saved as LABSPINDLE-ROADMAP.md. Re-run ONLY if the owner asks for a full
> re-audit. Note: R2 below is superseded by the resolved decision —
> the merged section includes Meetings and is named **Schedule / 日程**.

```
First, read CONTEXT.md and AGENTS.md in the repo root. Do not skip this.
Do NOT write any application code in this session — your only output file is
LABSPINDLE-ROADMAP.md in the repo root.

TASK: Audit the entire LabSpindle app and create LABSPINDLE-ROADMAP.md — the
permanent engineering roadmap for the whole product.

STEP 1 — AUDIT. Explore all 8 sections (Dashboard, Projects, Meetings,
Planner, Career, Literature, BoxOffice, Settings) and note for each: what
works, what is shallow, what a daily scientific user would miss.

STEP 2 — MANDATORY OWNER REQUIREMENTS. These are decided and must appear as
early, dedicated milestones (not optional, not deferred):

R1. Dashboard welcome screen: remove the "Start Without Saving" button.
    Rewrite the "Where is your data stored?" block as ONE single paragraph
    and shrink the box to fit it. Keep "Create New Project File" and
    "Open Existing File".

R2. Merge the Planner, Career AND Meetings sections into ONE sidebar item
    named "Schedule" / "日程". Combine their content coherently (weekly
    time-block planner + career goals + meeting list), one route
    (/schedule), one page, and remove the three old sidebar entries
    (redirect old /planner, /career, /meetings routes to /schedule).
    Keep all existing data working (time_blocks, goals and meetings
    tables stay untouched).

R3. Literature: REMOVE the Zotero button, import flow, and
    src/plugins/zotero.ts entirely (also remove the Zotero port setting).
    REPLACE it with a built-in citation engine: papers stored in Literature
    become the app's reference library. Specifically:
    - "Insert Citation" button inside the BoxOffice Word editor toolbar:
      opens a searchable picker of Literature papers; inserts a formatted
      in-text citation at the cursor.
    - Citation styles: APA, MLA, Chicago, Vancouver, Nature — user picks
      per document.
    - "References" auto-generator: one click appends a formatted References
      section listing every citation used in the document, in order.
    - Citations stay linked to the Literature entry (store the literature
      id), so updating a paper's metadata can refresh citations.
    This replaces Zotero's role with something simpler and fully integrated.

R4. BoxOffice homepage: all document formats (Word, Spreadsheet, Slides,
    Markdown, Text, Python) must be DIRECTLY VISIBLE as cards on the
    BoxOffice dashboard — no "New Document" click required to see them.
    Clicking a format card creates that document immediately. The existing
    document list stays below.

R5. BoxOffice editors: remove the Title input box from inside every editor
    (Word, Markdown, Text, Python, and later Spreadsheet/Slides). The
    document name is set ONCE when creating the document (small name dialog
    after picking a format card) and can be changed by renaming from the
    document list — never displayed as a field inside the editor.

R6. AI integration: implement the AI INTEGRATION SPEC (included verbatim at
    the bottom of the KIMI-CODE-PROMPTS.md file) as a sequence of milestones:
    migration v4 + provider classes first, then Settings UI, then chat
    interface, then the Literature "Ask AI" and BoxOffice "AI Assist"
    integrations last. The spec's constraints apply (BYOK, SQLite storage,
    OpenAI-compatible providers, lazy-load the chat, minimal new deps).

R7. BoxOffice office-suite expansion: Word, Spreadsheet and Slides editors
    modeled on LibreOffice Writer/Calc/Impress ribbon groups (Home, Insert,
    Layout, Formulas/Data, Review, View), prioritized for scientific work:
    equations (KaTeX), figure captions with auto-numbering, charts with
    error bars, statistics sidebar (t-test, ANOVA, regression), journal
    format presets. Spreadsheet and Slides ALREADY EXIST as shallow,
    lazy-loaded doc types in the BoxOffice format system — harden them,
    and always run the roadmap's Step 0 first: verify the existing editor
    opens, edits, saves and reloads before writing hardening code; if it
    is broken, stop and report instead.

R8. Visual/design overhaul: purely visual milestone(s) — refined component
    layer in index.css, mission-control Dashboard with time-aware greeting,
    stat cards, quick actions; consistent typography hierarchy across all
    sections; all 6 themes keep working; friendly empty states. NO behavior
    changes.

STEP 3 — ROADMAP FORMAT.
- Milestones M1, M2, M3... Each milestone = ONE coherent slice that a single
  session can complete. Never mix sections in one milestone (exception: R3
  and R5 naturally span Literature+BoxOffice — keep each of them as one
  milestone since they are single features).
- Every milestone: checkbox list of concrete features + a "VERIFIED WHEN:"
  line with 3-5 manual tests the owner can perform in the running app.
- Order: R1, R2, R4, R5 first (quick UX wins), then R3 (citation engine),
  then R6 (AI), then R7 (office suite — split into many milestones),
  R8 (design) where it fits best without colliding with structural work.
  Within R7: Word upgrades before Spreadsheet, Spreadsheet before Slides.
- Per milestone: which existing files/patterns it touches, and any
  regression risk to other sections.
- End with a STATUS LOG table (date | milestone | result) that the agent
  updates after each completed milestone.
- Also note in the roadmap: sections not covered above (Projects, and
  Settings beyond R3/R6) stay as-is for now — do not spec them yet.

STEP 4 — Present the full LABSPINDLE-ROADMAP.md content to me for review
BEFORE writing it to disk. Do not run any git commands.
```

---

## PROMPT B — Milestone slice (paste EVERY session from now on)

```
First, read CONTEXT.md, AGENTS.md and LABSPINDLE-ROADMAP.md in the repo root.

TASK: Implement the NEXT milestone in LABSPINDLE-ROADMAP.md — the first
milestone in M1→M13 order whose checkboxes are not all checked off and
which has no STATUS LOG entry yet. Only that milestone — do not touch
later ones. If the milestone contains a "Step 0" verification item, do
that first and follow its stop-and-report rule.

RULES:
- Build it completely, not minimally: every checkbox in the milestone must
  genuinely work.
- Follow existing patterns: Zustand store, SQLite via sql.js (migrations are
  try/catch idempotent), saveFile()/openExternal() from src/lib/tauri.ts for
  all file/export actions, modal dialogs (never window.prompt — unsupported
  in Tauri), bilingual lang==='zh' labels, data-theme CSS vars (no hardcoded
  colors), lazy-load heavy editors with React.lazy.
- npm run build must pass with zero errors before you finish.
- Do not run any git commands — the owner manages version control.
- When done: update LABSPINDLE-ROADMAP.md — check off completed boxes, add a
  STATUS LOG entry, and list honestly any checkbox you could NOT complete
  and why.
- HARD STOP: after updating the roadmap, end your turn immediately. Do not
  start the next milestone, do not "also quickly" fix unrelated things, do
  not ask to continue. The owner will now run the app, test the milestone
  against VERIFIED WHEN, and commit to GitHub personally. You resume only
  when the owner starts a new session.
```

If a "VERIFIED WHEN" test fails, stay in the same session and say:
"M-x fails test N: [what happened]. Fix it."

---

## PROMPT C — Reviewer (optional, fresh session after a milestone passes)

```
First, read CONTEXT.md, AGENTS.md and LABSPINDLE-ROADMAP.md in the repo root.
Do NOT change any code.

TASK: Audit the most recently completed milestone (latest STATUS LOG entry).
1. Read every file it changed (git diff is unavailable to you — use the
   STATUS LOG and the milestone's file list).
2. For each checkbox in that milestone: verify from the actual code whether
   it is truly implemented, partially implemented, or fake/stubbed.
3. Check for regressions: does it break patterns used by other sections
   (saveFile flow, theme vars, store shape, migrations)?
4. Check npm run build passes.
5. Output: a gap list — PASS/FAIL per checkbox with file:line evidence.
   Do not fix anything; report only. Do not run any git commands.
```

---

## PROMPT D0 — Diagnose ONLY: external Office files won't open (run BEFORE Prompt D)

```
First, read these two files by their ABSOLUTE paths. Do not skip this:
- /Volumes/disk2/labspindle/LabSpindle-Complete/labspindle2/CONTEXT.md
- /Volumes/disk2/labspindle/LabSpindle-Complete/labspindle2/LABSPINDLE-ROADMAP.md
(Note: AGENTS.md is referenced in older prompts but does NOT exist in
this repo — skip it. "Repo root" everywhere below means
/Volumes/disk2/labspindle/LabSpindle-Complete/labspindle2/.)

TASK: DIAGNOSIS ONLY. Do NOT change any application code, config, or
documentation. Your only output is a written diagnosis report (in the
chat, not a file).

THE REPORTED ISSUE (from the owner):
LabSpindle cannot read existing files created by external apps such as
Microsoft Word and Excel. Files that LabSpindle itself saved re-open
fine (owner-verified 2026-12-01 with a LabSpindle-saved .docx), but a
.docx created in Microsoft Word fails to open.

CONFIRMATION FILE (real Microsoft Word .docx, use it for confirmation):
- /Volumes/disk2/labspindle/LabSpindle-Complete/labspindle2/experiments/graphicalAbstract_MRR.docx
  (249 KB, created by Word — read-only, do not modify it)
Additional external Word files, also read-only:
- /Volumes/disk2/labspindle/LabSpindle-Beginners-Guide.docx
- /Volumes/disk2/labspindle/prompt-guide.docx

YOUR JOB — audit the actual open-file pipeline and CONFIRM the root
cause with evidence, not guesses:
1. Trace the full path: BoxOffice → Open File… (handleOpenFile /
   readFilePath in src/components/boxoffice/BoxOffice.tsx, ~lines 91
   and 265) → @tauri-apps/plugin-fs readFile → new File([bytes]) →
   readDocumentFile() in src/lib/importFiles.ts → per-format importer
   (mammoth / xlsx / JSZip). Also check the Finder file-association
   path: RunEvent::Opened in src-tauri/src/main.rs → listener in
   src/App.tsx.
2. Check the prime suspect: src-tauri/tauri.conf.json grants
   fs:allow-read-file etc. with NO fs scope. Determine whether Tauri v2
   rejects reads of user-selected paths outside default app dirs
   (~/Documents, /Volumes/disk2) with "forbidden path" — and whether
   this explains why LabSpindle-saved files reopen but external ones
   fail. State clearly if this suspect does NOT hold up.
3. Inspect the confirmation .docx itself (it is a zip: document.xml,
   styles, media). Predict whether mammoth (importDocx) would parse it
   or throw, and why. Note any features it contains (images, text
   boxes, drawings, equations) that mammoth does not support.
4. Check error visibility: when readFilePath throws, what does the
   user actually see? Trace the fileError state and any toast.
5. Check legacy formats: what exactly happens today when a user picks
   a .doc or .ppt (binary, not zip) in the open dialog?
6. If you can run a read-only runtime check (e.g. npm run tauri:dev
   and reproduce the failure without modifying code), do so and quote
   the exact error message. Do not fix anything to make it pass.

REPORT FORMAT (end of your turn):
- CONFIRMED ROOT CAUSE(S): each with file:line evidence.
- RULED-OUT suspects: each with why.
- EXACT ERROR the user sees (or would see) when opening
  graphicalAbstract_MRR.docx.
- WHAT A FIX WOULD NEED TO TOUCH: file list only — no code, no patches.
- Do not run any git commands. Do not update LABSPINDLE-ROADMAP.md.
- HARD STOP after the report. The owner will review your diagnosis and
  decide on the fix separately.
```

---

## PROMPT D — Bug fix: external Office files won't open (use for THIS bug)

```
First, read these two files by their ABSOLUTE paths. Do not skip this:
- /Volumes/disk2/labspindle/LabSpindle-Complete/labspindle2/CONTEXT.md
- /Volumes/disk2/labspindle/LabSpindle-Complete/labspindle2/LABSPINDLE-ROADMAP.md
(Note: AGENTS.md is referenced in older prompts but does NOT exist in
this repo — skip it. "Repo root" everywhere below means
/Volumes/disk2/labspindle/LabSpindle-Complete/labspindle2/.)

TASK: Fix a bug — BoxOffice cannot read existing files created by EXTERNAL
apps (Microsoft Word, Excel, WPS). Files that LabSpindle itself wrote
re-open fine (owner-verified 2026-12-01 with a LabSpindle-saved .docx),
but files created by other tools fail when opened via BoxOffice →
Open File… and via Finder file-association.

REPRODUCE WITH THESE REAL EXTERNAL FILES (do not move or modify them):
- /Volumes/disk2/labspindle/LabSpindle-Complete/labspindle2/experiments/graphicalAbstract_MRR.docx
  (249 KB, created by Microsoft Word — primary confirmation file)
- /Volumes/disk2/labspindle/LabSpindle-Beginners-Guide.docx  (Word)
- /Volumes/disk2/labspindle/prompt-guide.docx                (Word)

KNOWN CODE PATH (start reading here):
- src/components/boxoffice/BoxOffice.tsx — readFilePath() (~line 91):
  readFile() from @tauri-apps/plugin-fs → new File([bytes]) →
  readDocumentFile(); handleOpenFile() (~line 265) catches errors into
  fileError state.
- src/lib/importFiles.ts — importDocx (mammoth), importXlsxFile /
  importCsvFile (xlsx/SheetJS), importPptxFile (JSZip), text fallbacks.
- src/lib/fileFormats.ts — extension → DocType mapping, pickOpenDocument.
- src-tauri/tauri.conf.json — security.capabilities grants fs:allow-*.

SUSPECTED ROOT CAUSES — investigate and fix ALL that apply, in order:
1. Tauri v2 fs SCOPE: the capability grants fs:allow-read-file etc. but
   defines NO scope, so reading user files outside default app dirs
   (~/Documents, ~/Desktop, external volumes like /Volumes/disk2) can be
   rejected as "forbidden path". Add an explicit scope to the capability,
   e.g. a permission object { "identifier": "fs:scope", "allow": [
   { "path": "$HOME/**" }, { "path": "/Volumes/**" } ] } — use the
   narrowest scope that covers real user documents.
2. Legacy binary formats: .doc and .ppt are NOT zip-based OOXML — mammoth
   and the JSZip .pptx importer throw on them. Detect legacy extensions
   and show a clear bilingual error ("Legacy .doc is not supported —
   please save it as .docx first" / 对应中文) instead of a raw exception.
   (.xls via SheetJS may already work — verify and report.)
3. Error visibility: readFilePath failures land only in fileError state —
   make sure the user actually sees the failure via the existing toast
   system, with the real error message, bilingual.
4. Mammoth robustness: verify real Word .docx files containing images,
   tables and styles convert without throwing; if mammoth rejects a valid
   .docx, surface WHICH part failed.
Also confirm the Finder file-association path (RunEvent::Opened in
src-tauri/src/main.rs → frontend listener in src/App.tsx) goes through
the same fixed read path.

RULES:
- Follow existing patterns: saveFile()/openExternal() from
  src/lib/tauri.ts, modal dialogs (never window.prompt), bilingual
  lang==='zh' labels, data-theme CSS vars, lazy-load heavy editors.
- npm run build must pass with zero errors; also run cargo check since
  you are touching src-tauri config.
- Do not run any git commands — the owner manages version control.
- When done: add a STATUS LOG entry in LABSPINDLE-ROADMAP.md describing
  the root cause(s) found, the fix, and honest limitations. Do NOT start
  any roadmap milestone.
- HARD STOP after updating the roadmap. The owner will run the app and
  test against VERIFIED WHEN personally.

VERIFIED WHEN (owner will click-test):
1. BoxOffice → Open File… opens LabSpindle-Beginners-Guide.docx — content
   visible in the Word editor.
2. Same for prompt-guide.docx.
3. An .xlsx created in Excel/WPS opens in the Spreadsheet editor with
   cell data intact.
4. Opening a legacy .doc or .ppt shows a clear bilingual error, not a
   crash or silent failure.
5. Files on the external volume /Volumes/disk2 AND in ~/Documents both
   open successfully.
```

---

## APPENDIX — AI INTEGRATION SPEC (referenced by requirement R6 in Prompt A)

Implement a multi-provider AI integration for LabSpindle that lets users
bring their own API keys and chat with AI models directly inside the app.
Follow the existing codebase patterns (Zustand store, SQLite via sql.js,
Tauri shell/fs/dialog plugins, saveFile/openExternal in src/lib/tauri.ts,
theme system, modal dialogs).

### 1. Database & Migrations
- New migration (v4) creating an `ai_providers` table: id, provider (TEXT:
  'kimi'|'deepseek'), api_key (TEXT, obfuscated — simple XOR or base64, this
  is local-first), base_url (TEXT, default per provider), model (TEXT),
  mode (TEXT: 'chat'|'work'), is_active (INTEGER 0/1), created_at, updated_at.
- Also an `ai_conversations` table: id, provider_id (FK), title, messages
  (JSON TEXT), created_at, updated_at.
- Migration runs in the existing try/catch idempotent migration pipeline.

### 2. Settings → AI Section (expand the existing AI card)
- Provider management UI: add provider (Kimi or DeepSeek); API key input
  (type=password with reveal toggle); base URL prefilled (Kimi:
  https://api.moonshot.cn/v1, DeepSeek: https://api.deepseek.com/v1, editable);
  model dropdown — Kimi: kimi-k3, kimi-k2.6, kimi-k2.6-flash; DeepSeek:
  deepseek-chat, deepseek-reasoner, deepseek-coder; Chat/Work mode toggle;
  Test connection button (minimal "hello" request, success/error toast);
  Delete with confirmation.
- Use the existing modal dialog pattern. Store config in SQLite (NOT plain
  localStorage) so it syncs with .labspindle file export.

### 3. AI Chat Interface
- New route/component `src/components/ai/AIChat.tsx`, sidebar item "AI
  Assistant" between BoxOffice and Settings (sparkle/bot icon), lazy-loaded.
- Chat UI: conversation sidebar (from ai_conversations) with new-chat button;
  message bubbles respecting the data-theme vars; input box with send button
  and provider/model selector (active providers only); Work-mode toggle in
  the chat header.
- Streaming responses via fetch + ReadableStream (Tauri webview compatible).
- Sidebar item hidden until a provider is configured, OR shows a "Set up AI"
  empty state navigating to Settings.

### 4. Chat vs Work Mode
- Chat mode: standard conversational Q&A, minimal friendly system prompt.
- Work mode: system prompt tells the model it lives inside LabSpindle
  (academic project management) and helps with literature analysis, protocol
  writing, career planning; structured, actionable output. Stored per-provider.

### 5. API Client Architecture
- `src/lib/ai/providers.ts` — Provider interface: streamChat(messages,
  onChunk), testConnection(), listModels(). KimiProvider + DeepSeekProvider,
  both OpenAI-compatible.
- `src/lib/ai/storage.ts` — provider configs via the existing store/SQLite.
- `src/lib/ai/encryption.ts` — simple XOR/base64 obfuscation for keys at rest.
- Plain fetch — works in Tauri and browser. Errors: 401 → "Invalid API key"
  toast, 429 → "Rate limited" toast, network → "Check your connection" toast.

### 6. Integrations (after basic chat works)
- Literature: "Ask AI" button per paper — opens chat pre-filled with the
  paper's title/abstract + "Summarize this paper and suggest related topics."
- BoxOffice Markdown editor: "AI Assist" toolbar button — sends document
  content to the AI, streams response into a side panel or replaces selection.

### 7. Constraints
- BYOK, local-first, keys in SQLite, no central billing.
- Match all 6 themes; reuse toast system; no hardcoded colors.
- Minimal new dependencies — native fetch for streaming; justify anything new.
- Do not break existing Settings, Literature, or BoxOffice functionality.
- npm run build (and tauri build) must pass with zero errors.
