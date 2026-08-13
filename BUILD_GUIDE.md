# LabSpindle 3.0 — Build Guide for Beginners

This guide explains what LabSpindle is, how it is built, and how you can build it yourself or contribute improvements.

---

## 1. What is LabSpindle?

LabSpindle is a **local-first academic project management tool** for researchers. Your data stays on your computer — no cloud subscription, no data mining, no monthly fees.

### What it does
- **Projects**: Kanban board to track research projects through stages (Idea → Preparation → Active → Review → Revision → Done)
- **Meetings**: Schedule meetings, set agendas, track action items
- **Planner**: Time-block your week for deep work, writing, meetings
- **Career**: Set goals and track progress
- **Literature**: Import papers by DOI, auto-fetch abstracts, track reading notes
- **Protocols**: Write detailed experimental protocols with Markdown, export to HTML/PDF
- **Settings**: 5 themes, Chinese & English language, AI assistant integration

### Tech stack (simple explanation)
| Technology | What it does | Why we use it |
|-----------|--------------|---------------|
| **Vite** | Builds the web app | Fast, modern, easy to configure |
| **React** | UI framework | Component-based, widely known |
| **TypeScript** | Typed JavaScript | Catches errors before running |
| **Tailwind CSS** | Styling | Utility classes, fast to style |
| **sql.js** | SQLite in browser | Stores all your data locally |
| **Zustand** | State management | Simple store for React |
| **Tauri** | Desktop app wrapper | Turns web app into .app / .exe |

---

## 2. Prerequisites

Before building, you need these installed on your computer:

### Required
1. **Node.js** (v18 or higher) — runs the web app
   - Check: `node --version`
   - Install: https://nodejs.org

2. **npm** — comes with Node.js
   - Check: `npm --version`

3. **Rust** — needed only for the desktop app (.app / .exe)
   - Check: `cargo --version`
   - Install: https://rustup.rs (run the command shown on the website)

### Optional (for development)
- **Git** — for version control and GitHub
  - Check: `git --version`
  - Install: https://git-scm.com

---

## 3. Project Structure

```
labspindle/
├── index.html                 # Entry HTML file
├── package.json               # Node dependencies & scripts
├── tailwind.config.js         # Tailwind CSS configuration
├── vite.config.ts             # Vite build configuration
├── tsconfig.json              # TypeScript configuration
├── src/
│   ├── main.tsx               # React app entry point
│   ├── App.tsx                # Main app component (routes, theme)
│   ├── index.css              # Global styles + 5 theme definitions
│   ├── stores/
│   │   └── index.ts           # Zustand store (all app state)
│   ├── types/
│   │   └── index.ts           # TypeScript types (Project, Meeting, etc.)
│   ├── db/
│   │   ├── index.ts           # sql.js database layer
│   │   └── persistence.ts     # File System Access API (save to disk)
│   ├── lib/
│   │   ├── utils.ts           # Helper functions
│   │   └── markdown.ts        # Markdown → HTML renderer
│   ├── plugins/
│   │   ├── ai.ts              # AI provider configs
│   │   ├── literature.ts      # DOI lookup (CrossRef + Semantic Scholar)
│   │   ├── pdf.ts             # PDF discovery (Unpaywall)
│   │   └── zotero.ts          # Zotero integration
│   └── components/
│       ├── layout/Layout.tsx  # Sidebar + main content wrapper
│       ├── dashboard/         # Dashboard page
│       ├── projects/          # Projects kanban page
│       ├── meetings/          # Meetings page
│       ├── planner/           # Time blocking page
│       ├── career/            # Career goals page
│       ├── literature/        # Literature management page
│       ├── protocols/         # Protocol editor page
│       └── settings/          # Settings page
└── src-tauri/                 # Desktop app (Rust + Tauri)
    ├── Cargo.toml             # Rust dependencies
    ├── tauri.conf.json        # Tauri configuration
    ├── build.rs               # Rust build script
    ├── src/
    │   └── main.rs            # Rust entry point
    └── icons/                 # App icons
```

---

## 4. Step-by-Step: Build the Web App

Open your terminal and run these commands:

```bash
# 1. Go to the project folder
cd /Volumes/disk2/labspindle/LabSpindle-Complete/labspindle

# 2. Install Node dependencies (one-time)
npm install

# 3. Start the development server
npm run dev
```

The app will open in your browser at `http://localhost:1420`.

### Build for production (creates `dist/` folder)
```bash
npm run build
```

---

## 5. Step-by-Step: Build the Desktop App

The desktop app is a native `.app` (macOS) or `.exe` (Windows) that wraps the web app.

```bash
# 1. Make sure you are in the labspindle folder
cd /Volumes/disk2/labspindle/LabSpindle-Complete/labspindle

# 2. Install Tauri CLI (one-time)
cargo install tauri-cli --version "^2.0.0"

# 3. Build the desktop app
cargo tauri build
```

### Output files
- **macOS app**: `src-tauri/target/release/bundle/macos/LabSpindle.app`
- **macOS installer**: `src-tauri/target/release/bundle/dmg/LabSpindle_3.0.0_aarch64.dmg`

To use the app, drag `LabSpindle.app` to your Applications folder, or open the `.dmg` and drag from there.

---

## 6. How Data Works (Local-First)

LabSpindle stores everything in **SQLite** running inside your browser via `sql.js`.

### Where is my data?
- **Browser mode**: Stored in your browser's `localStorage` as a binary blob
- **Desktop app**: Same, plus you can save to a `.labspindle` file on disk
- **File mode**: Use Settings → Data → Export/Import to save `.labspindle` files

### Backup your data
1. Open Settings
2. Click "Export Backup"
3. Save the `.db` file somewhere safe

### Restore your data
1. Open Settings
2. Click "Import Backup"
3. Select your `.db` file

---

## 7. How to Customize or Add Features

### Add a new page
1. Create a new folder under `src/components/yourpage/`
2. Create `YourPage.tsx` with your component
3. Add a route in `src/App.tsx`
4. Add a nav item in `src/components/layout/Layout.tsx`

### Change the theme colors
1. Open `src/index.css`
2. Find the `[data-theme="your-theme"]` block
3. Edit the CSS variables (`--bg-page`, `--primary`, etc.)

### Add a new AI provider
1. Open `src/plugins/ai.ts`
2. Add the provider configuration
3. Add the option in `src/components/settings/Settings.tsx`

### Change the database schema
1. Open `src/db/index.ts`
2. Add a new migration to the `MIGRATIONS` array
3. The migration runs automatically on first load

---

## 8. Common Issues

| Problem | Solution |
|---------|----------|
| `npm: command not found` | Install Node.js from https://nodejs.org |
| `cargo: command not found` | Install Rust from https://rustup.rs |
| `cargo tauri build` fails with icon error | Run `cd src-tauri/icons && python3 gen_icons.py` |
| Build fails with TypeScript errors | Run `npm run build` to see exact errors, fix unused imports |
| Blank white screen | Check browser console (F12) for errors |
| Data disappeared | Check if browser cleared localStorage, restore from backup |

---

## 9. Pushing to GitHub

```bash
# 1. Initialize Git (if not already done)
git init

# 2. Add all files
git add .

# 3. Commit
git commit -m "LabSpindle 3.0 initial release"

# 4. Add your GitHub repository
git remote add origin https://github.com/YOUR_USERNAME/labspindle.git

# 5. Push
git push -u origin main
```

---

## 10. License

MIT License — free to use, modify, and distribute.

Built for researchers, by researchers.
