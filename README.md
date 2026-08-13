# 🧪 LabSpindle 3.0

> **Local-first academic project management for researchers.**
> Your data belongs to you. No cloud. No subscription. No data mining.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Built with Tauri](https://img.shields.io/badge/Built%20with-Tauri-24C8D8?logo=tauri)](https://tauri.app)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react)](https://react.dev)

---

## 📸 What It Looks Like

LabSpindle features a clean, app-like interface with a collapsible sidebar, 5 color themes, and intuitive layouts for every workflow.

| Dashboard | Projects Kanban | Literature |
|-----------|-----------------|------------|
| Stats, deadlines, upcoming events | 2×3 grid, drag-and-drop stages | DOI auto-fetch, abstract, PDF download |

| Protocol Editor | Settings |
|-----------------|----------|
| Split-view Markdown editor with live preview | 5 themes, AI config, data export |

---

## ✨ Features

### 📊 Project Management
- **Kanban board** with 6 stages: Idea → Preparation → Active → Review → Revision → Done
- **Drag-and-drop** cards between stages
- **Priority levels**: Low, Medium, High
- **Deadline tracking** with countdown badges
- **Project parts** checklist (Grant, Experiment, Data Analysis, Manuscript, Presentation, Other)
- **Notes** with print/export to PDF

### 📚 Literature Management
- **DOI lookup**: Auto-fetches title, authors, journal, year, and **abstract**
- **Multi-source abstract resolution**: CrossRef + Semantic Scholar fallback
- **PDF download**: Opens open-access PDFs directly from Unpaywall
- **Zotero import**: Connect to your local Zotero library
- **Reading notes** per paper

### 🧪 Protocol Editor
- **Large split-view Markdown editor** — write on the left, preview on the right
- **Toolbar**: Bold, italic, headings, lists, tables, code blocks
- **Export**: Download as HTML or print to PDF
- **Step checklist**: Track progress through experimental steps

### 📅 Meetings & Planner
- **Meeting scheduler** with agenda and action items
- **Time-block planner** for deep work, writing, meetings, admin

### 🎯 Career Goals
- **Skill goals** with target dates
- **Output tracking**

### ⚙️ Customization
- **5 themes**: Light, Dark, Sepia, Midnight, Forest
- **2 languages**: English & 中文
- **Collapsible sidebar** — icon-only mode for maximum workspace
- **AI assistant** integration: OpenAI, Claude, Ollama, Kimi, Tongyi, DeepSeek, Zhipu, ERNIE, Spark

### 🔒 Data Privacy
- **100% local storage** — SQLite database runs in your browser via sql.js
- **No account required** — no login, no cloud sync
- **Export/Import** `.db` backups anytime from Settings
- **File System Access API** — optionally save to a `.labspindle` file on disk

---

## 🚀 Quick Start

### Option 1: Desktop App (Recommended)

1. Download `LabSpindle.app` (macOS) from the [Releases](../../releases) page
2. Drag it to your **Applications** folder
3. Open it — your data stays on your machine

> **Windows & Linux**: Build from source (see below) or request a build via Issues.

### Option 2: Browser (No Install)

```bash
git clone https://github.com/YOUR_USERNAME/labspindle.git
cd labspindle
npm install
npm run dev
```

Then open `http://localhost:1420` in your browser.

---

## 🛠️ Build from Source

### Prerequisites

| Tool | Version | Check Command |
|------|---------|---------------|
| Node.js | ≥ 18 | `node --version` |
| npm | ≥ 9 | `npm --version` |
| Rust | ≥ 1.75 | `cargo --version` |

### Web App Only

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build
```

### Desktop App (macOS .app)

```bash
# Install Tauri CLI (one-time)
cargo install tauri-cli --version "^2.0.0"

# Build the desktop app
cargo tauri build
```

Output:
- `src-tauri/target/release/bundle/macos/LabSpindle.app`
- `src-tauri/target/release/bundle/dmg/LabSpindle_3.0.0_aarch64.dmg`

---

## 📁 Project Structure

```
labspindle/
├── src/
│   ├── components/          # Page components (Dashboard, Projects, etc.)
│   ├── db/                  # SQLite database layer (sql.js)
│   ├── lib/                 # Utilities & Markdown renderer
│   ├── plugins/             # AI, DOI lookup, PDF, Zotero
│   ├── stores/              # Zustand state management
│   ├── types/               # TypeScript type definitions
│   ├── App.tsx              # Main app with routing & themes
│   └── main.tsx             # Entry point
├── src-tauri/               # Rust desktop wrapper (Tauri)
├── BUILD_GUIDE.md           # Detailed build instructions
└── README.md                # This file
```

---

## 🧬 Tech Stack

- **Frontend**: React 18 + TypeScript + Vite
- **Styling**: Tailwind CSS + CSS custom properties (themes)
- **State**: Zustand
- **Database**: sql.js (SQLite in WebAssembly)
- **Desktop**: Tauri v2 (Rust)
- **No backend server required** — everything runs locally

---

## 💾 Data & Backup

Your data is stored in your browser's `localStorage` as a SQLite binary blob. To backup:

1. Open **Settings** → **Data Management**
2. Click **Export Backup** — saves a `.db` file
3. Store it somewhere safe (Dropbox, USB drive, etc.)

To restore:
1. Open **Settings** → **Data Management**
2. Click **Import Backup** — select your `.db` file
3. The app reloads with your data restored

---

## 🤝 Contributing

We welcome contributions from researchers and developers!

### How to Contribute

1. **Fork** this repository
2. **Clone** your fork: `git clone https://github.com/YOUR_USERNAME/labspindle.git`
3. **Create a branch**: `git checkout -b feature/my-feature`
4. **Make changes** and test with `npm run dev`
5. **Commit**: `git commit -m "Add: my feature"`
6. **Push**: `git push origin feature/my-feature`
7. **Open a Pull Request**

### Ideas for Contributions
- [ ] Windows / Linux build testing
- [ ] Additional academic APIs (Europe PMC, PubMed)
- [ ] Citation management (BibTeX export)
- [ ] Calendar integration (ICS export)
- [ ] Additional themes
- [ ] Mobile responsiveness improvements

---

## 📄 License

[MIT](LICENSE) — Free to use, modify, and distribute.

Built for researchers, by researchers. 🔬

---

## 🙏 Acknowledgments

- [CrossRef](https://www.crossref.org/) — DOI metadata
- [Semantic Scholar](https://www.semanticscholar.org/) — Abstracts
- [Unpaywall](https://unpaywall.org/) — Open-access PDF discovery
- [Tauri](https://tauri.app/) — Desktop app framework
- [sql.js](https://sql.js.org/) — SQLite in the browser

---

## 📬 Contact

- **Issues & Bugs**: [GitHub Issues](../../issues)
- **Feature Requests**: [GitHub Discussions](../../discussions)
- **Email**: your-email@example.com

---

<p align="center">
  <strong>Star ⭐ this repo if you find it useful for your research!</strong>
</p>
