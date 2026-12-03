# LabSpindle

Local-first academic workbench for researchers: project management, literature,
a full document office suite, PDF tools, and a real terminal — in one app.

Your data stays on your computer. No cloud account. No subscription. No data mining.

## Download & Install

### macOS (recommended)

**Pre-built DMG:** check the [Releases](../../releases) page. Download the `.dmg`,
open it, and drag `LabSpindle.app` into your Applications folder.
If no release is available yet, build from source below.

**Build from source:**

Requirements — Node.js 18+ and Rust 1.75+:

```bash
node --version
cargo --version
```

Clone and build:

```bash
git clone https://github.com/ykane15/labspindle.git
cd labspindle
npm install
npm run tauri:build
```

The app is built at `src-tauri/target/release/bundle/macos/LabSpindle.app` —
drag it into your Applications folder.

**Prefer a visual interface?** Clone with [GitHub Desktop](https://desktop.github.com)
(File → Clone Repository → URL), then run the same `npm install` and
`npm run tauri:build` in the cloned folder.

### Try it in the browser (no install)

```bash
git clone https://github.com/ykane15/labspindle.git
cd labspindle
npm install
npm run dev
```

Open http://localhost:1420.

> **Warning:** browser mode stores data in localStorage. Clearing browser data
> deletes everything. For real work, use the desktop app and save to a
> `.labspindle` file.

### Windows / Linux

Supported by the build system (Tauri) but not tested yet — no pre-built
installers. Follow the same build steps on your platform.

### iPhone / Android

Not supported. The interface is designed for desktop screens.

## What It Does

### Projects

- Kanban board with 6 stages: Idea, Preparation, Active, Review, Revision, Done
- Drag-and-drop cards, priority levels, deadline countdown badges
- Checklist for project parts (Grant, Experiment, Data Analysis, Manuscript…)

### Literature

- Search papers by DOI — auto-fetches title, authors, journal, year, abstract
- Open-access PDF download, stored locally for re-reading
- Export references as RIS (importable into Zotero and similar tools)
- AI summaries and Q&A on saved papers

### BoxOffice — documents

- Five editors in a tabbed workspace: **Word**, **Markdown**, **Code Editor**
  (scripts, data and bioinformatics formats: FASTA/FASTQ, VCF, BED, GFF, …),
  **Spreadsheet**, **Slides**
- Save As / Cmd+S to real files: `.docx`, `.pptx`, `.xlsx`, `.md`, `.csv`,
  `.py`, and more — files open back losslessly
- Citations and reference lists inside Word and Slides
- Pop any document out into its own native OS window

### PDF Tools

- Merge, split, rotate, reorder pages, watermarks/stamps, deskew scanned pages
- Extract figures/images from PDFs (for slides and grant proposals)

### Terminal

- Real interactive zsh (PTY): ssh, vim, top, conda, CLI tools all work
- Tabs and split panes; sessions survive switching to other tools
- File sidebar follows your ssh session — browse the server, edit remote
  files directly in the Code Editor (Cmd+S writes back over ssh)
- True color, GPU rendering, in-buffer search, paste history, snippets

### Meetings, Planner & Goals

- Meeting scheduler with agenda and action items
- Time-block planner for deep work, writing, meetings, admin
- Skill goals with target dates and output tracking

### Data Storage & Backup

- Local SQLite database; save your workspace as a `.labspindle` file anywhere
- Auto-save writes changes to disk automatically
- Settings → Data Management: export/import a full backup
- Native macOS menu bar: File, Edit, View, Help

### Customization

- 5 themes: Light, Dark, Sepia, Midnight, Forest
- 2 languages: English & 中文
- AI assistant providers: **Kimi (Moonshot)** and **DeepSeek**
  (chat with images/files, web search, paper summaries)

## Contributing

1. Fork this repository
2. Clone your fork
3. Create a branch: `git checkout -b feature/my-feature`
4. Make changes and test with `npm run dev`
5. Commit and push
6. Open a Pull Request

Ideas for contributions:

- Windows / Linux build testing
- BibTeX export (RIS already supported)
- Calendar integration (ICS export)
- Additional academic APIs (PubMed, OpenAlex)

## License

MIT — free to use, modify, and distribute.
