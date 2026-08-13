# LabSpindle

**Local-first academic project management for researchers.**

Your data stays on your computer. No cloud account. No subscription. No data mining.

---

## Download & Install

### macOS (Recommended)

> **Pre-built DMG:** Check the [Releases](../../releases) page. Download the `.dmg`, open it, and drag `LabSpindle.app` into your Applications folder.
>
> If no release is available yet, build from source below.

**Build from source — Terminal:**

1. Make sure you have **Node.js** and **Rust** installed:
   ```bash
   node --version    # should be 18 or higher
   cargo --version   # should be 1.75 or higher
   ```

2. Clone the repository and build:
   ```bash
   git clone https://github.com/ykane15/labspindle.git
   cd labspindle
   npm install
   cargo tauri build
   ```

3. The app will be built at:
   ```
   src-tauri/target/release/bundle/macos/LabSpindle.app
   ```

4. Drag `LabSpindle.app` into your **Applications** folder.

**Build from source — GitHub Desktop (alternative):**

If you prefer a visual interface over Terminal:

1. Download [GitHub Desktop](https://desktop.github.com/)
2. File → Clone Repository → URL tab
3. Paste: `https://github.com/ykane15/labspindle.git`
4. Choose a local path, click **Clone**
5. Open Terminal, navigate to the cloned folder:
   ```bash
   cd /path/to/labspindle
   npm install
   cargo tauri build
   ```

> **Note:** Pre-built releases are not available yet. You need to build the app from source (see below), or ask the maintainer for a `.dmg` file.

**To build on your Mac:**

1. Make sure you have **Node.js** and **Rust** installed:
   ```bash
   node --version    # should be 18 or higher
   cargo --version   # should be 1.75 or higher
   ```

2. Clone the repository and build:
   ```bash
   git clone https://github.com/ykane15/labspindle.git
   cd labspindle
   npm install
   cargo tauri build
   ```

3. The app will be built at:
   ```
   src-tauri/target/release/bundle/macos/LabSpindle.app
   ```

4. Drag `LabSpindle.app` into your **Applications** folder.

### Use in Browser (No Install)

If you only want to try it without installing:

```bash
git clone https://github.com/ykane15/labspindle.git
cd labspindle
npm install
npm run dev
```

Then open `http://localhost:1420` in your browser.

> **Warning:** Browser mode stores data in localStorage. Clear your browser data and you lose everything. For real work, use the desktop app and save to a `.labspindle` file.

### Windows

Not tested yet. The build system (Tauri) supports Windows, but no pre-built installer exists. If you have a Windows PC, follow the same build steps above and run `cargo tauri build`.

### Linux

Same as Windows — supported by Tauri but not tested. Build from source.

### iPhone / Android

Not supported. The interface is designed for desktop screens.

---

## What It Does

### Project Management
- Kanban board with 6 stages: Idea, Preparation, Active, Review, Revision, Done
- Drag-and-drop cards between stages
- Priority levels and deadline tracking with countdown badges
- Checklist for project parts (Grant, Experiment, Data Analysis, Manuscript, etc.)

### Literature Management
- Search papers by DOI — auto-fetches title, authors, journal, year, and abstract
- PDF download for open-access papers
- Reading notes per paper

### Protocol Editor
- Split-view Markdown editor (write on left, preview on right)
- Toolbar with formatting options
- Export as HTML or print to PDF
- Step checklist for tracking experimental progress

### Meetings & Planner
- Meeting scheduler with agenda and action items
- Time-block planner for deep work, writing, meetings, admin

### Career Goals
- Skill goals with target dates
- Output tracking

---

## Data Storage & Backup

**Desktop app:**
- Save your work to a `.labspindle` file anywhere on your computer
- Auto-save option writes changes to disk automatically
- Native macOS menu bar: File, Edit, View, Help

**Backup:**
1. Open **Settings** → **Data Management**
2. Click **Export Backup** — saves a `.db` file
3. Store it somewhere safe

**Restore:**
1. Open **Settings** → **Data Management**
2. Click **Import Backup** — select your `.db` file
3. The app reloads with your data restored

---

## Customization

- **5 themes**: Light, Dark, Sepia, Midnight, Forest
- **2 languages**: English & Chinese
- **Collapsible sidebar** — icon-only mode for more workspace
- **AI assistant** integration: OpenAI, Claude, Ollama, Kimi, Tongyi, DeepSeek, Zhipu, ERNIE, Spark

---

## Contributing

1. Fork this repository
2. Clone your fork
3. Create a branch: `git checkout -b feature/my-feature`
4. Make changes and test with `npm run dev`
5. Commit and push
6. Open a Pull Request

Ideas for contributions:
- Windows / Linux build testing
- Additional academic APIs (Europe PMC, PubMed)
- Citation management (BibTeX export)
- Calendar integration (ICS export)

---

## License

MIT — Free to use, modify, and distribute.
