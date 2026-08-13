import fs from "node:fs";
import path from "node:path";
import {
  AlignmentType,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImportedXmlComponent,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  BorderStyle,
  convertInchesToTwip,
} from "docx";

const outputPath = process.argv[2];
if (!outputPath) throw new Error("Usage: node create-guide.js /absolute/path/output.docx");

const outputDir = path.dirname(outputPath);

// Color palette
const palette = {
  dark: "1a237e",
  primary: "3949ab",
  secondary: "5c6bc0",
  light: "c5cae9",
  accent: "ff7043",
  fill: "e8eaf6",
  border: "c5cae9",
  white: "FFFFFF",
  darkText: "212121",
  green: "43a047",
  amber: "ffb300",
  teal: "00897b",
  purple: "7e57c2",
  red: "e53935",
};

const font = {
  ascii: "Calibri",
  hAnsi: "Calibri",
  cs: "Calibri",
  eastAsia: "SimSun",
};

const run = (text, options = {}) => new TextRun({ text, font, size: 22, ...options });
const para = (children, options = {}) => new Paragraph({
  spacing: { after: 160, line: 300 },
  ...options,
  children: Array.isArray(children) ? children : [children],
});

const p = (text, options = {}) => para(run(text), { indent: { firstLine: convertInchesToTwip(0.33) }, ...options });
const h1 = (text) => para(run(text, { bold: true, size: 32, color: palette.dark }), {
  heading: HeadingLevel.HEADING_1,
  spacing: { before: 360, after: 180 },
});
const h2 = (text) => para(run(text, { bold: true, size: 28, color: palette.primary }), {
  heading: HeadingLevel.HEADING_2,
  spacing: { before: 280, after: 140 },
});
const h3 = (text) => para(run(text, { bold: true, size: 24, color: palette.secondary }), {
  heading: HeadingLevel.HEADING_3,
  spacing: { before: 200, after: 100 },
});

const codePara = (text) => para(run(text, { font: { ascii: "Consolas", hAnsi: "Consolas", cs: "Consolas", eastAsia: "SimSun" }, size: 20, color: palette.darkText }), {
  shading: { type: ShadingType.CLEAR, fill: "f5f5f5" },
  spacing: { before: 80, after: 80 },
  indent: { left: 360 },
});

const tipBox = (title, text) => [
  para(run(title, { bold: true, size: 22, color: palette.accent }), {
    shading: { type: ShadingType.CLEAR, fill: "fff3e0" },
    spacing: { before: 200, after: 60 },
    indent: { left: 240, right: 240 },
  }),
  para(run(text, { size: 20, color: palette.darkText }), {
    shading: { type: ShadingType.CLEAR, fill: "fff3e0" },
    spacing: { after: 200 },
    indent: { left: 240, right: 240 },
  }),
];

const xmlEscape = (value) => String(value)
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;");

const toc = (entries) => {
  const cached = entries.map(({ title, level, page }) => {
    const indent = Math.max(0, level - 1) * 360;
    return `<w:p><w:pPr><w:pStyle w:val="TOC${level}"/>
      <w:tabs><w:tab w:val="right" w:leader="dot" w:pos="9000"/></w:tabs>
      <w:ind w:left="${indent}"/></w:pPr>
      <w:r><w:t>${xmlEscape(title)}</w:t></w:r><w:r><w:tab/></w:r><w:r><w:t>${page}</w:t></w:r></w:p>`;
  }).join("");

  return ImportedXmlComponent.fromXmlString(`<w:sdt xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
    <w:sdtPr><w:alias w:val="Table of Contents"/></w:sdtPr>
    <w:sdtContent>
      <w:p><w:r><w:fldChar w:fldCharType="begin" w:dirty="true"/>
        <w:instrText xml:space="preserve"> TOC \\o &quot;1-3&quot; \\h \\z \\u </w:instrText>
        <w:fldChar w:fldCharType="separate"/></w:r></w:p>
      ${cached}
      <w:p><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>
    </w:sdtContent>
  </w:sdt>`).root[0];
};

const cell = (text, options = {}) => new TableCell({
  children: [para(run(text, { size: 20 }), { alignment: AlignmentType.CENTER })],
  margins: { top: 100, bottom: 100, left: 100, right: 100 },
  verticalAlign: "center",
  ...options,
});

const cellL = (text, options = {}) => new TableCell({
  children: [para(run(text, { size: 20 }), { alignment: AlignmentType.LEFT })],
  margins: { top: 100, bottom: 100, left: 100, right: 100 },
  ...options,
});

// ===== GRAPHICAL ABSTRACT: TECH STACK ARCHITECTURE =====
const techStackDiagram = () => {
  const w = 2400;
  const header = (text, bg) => cell(text, {
    shading: { type: ShadingType.CLEAR, fill: bg },
    width: { size: w, type: WidthType.DXA },
  });
  const body = (text) => cellL(text, {
    width: { size: w, type: WidthType.DXA },
  });

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    columnWidths: [w, w, w, w],
    rows: [
      // Title row
      new TableRow({ children: [
        new TableCell({
          children: [para(run("LABSPINDLE TECH STACK ARCHITECTURE", { bold: true, size: 24, color: palette.white }), { alignment: AlignmentType.CENTER })],
          shading: { type: ShadingType.CLEAR, fill: palette.dark },
          margins: { top: 140, bottom: 140 },
          columnSpan: 4,
        }),
      ] }),
      // Desktop Layer
      new TableRow({ children: [
        header("Tauri v2 (Rust)", palette.teal),
        header("Vite + React 18", palette.primary),
        header("Tailwind CSS", palette.purple),
        header("TypeScript", palette.amber),
      ] }),
      new TableRow({ children: [
        body("Desktop wrapper\\nNative .app/.exe"),
        body("Build tool + UI framework\\nComponent-based"),
        body("Utility-first styling\\n5 theme system"),
        body("Type-safe code\\nCatch errors early"),
      ] }),
      // Data Layer
      new TableRow({ children: [
        header("sql.js (SQLite)", palette.green),
        header("Zustand", palette.secondary),
        header("localStorage", palette.red),
        header("File System API", palette.accent),
      ] }),
      new TableRow({ children: [
        body("In-browser database\\nWebAssembly powered"),
        body("State management\\nSimple & fast"),
        body("Binary blob storage\\nPersistent sessions"),
        body("Save .labspindle files\\nDirect to disk"),
      ] }),
    ],
  });
};

// ===== GRAPHICAL ABSTRACT: APP ARCHITECTURE =====
const appArchitectureDiagram = () => {
  const w = 3200;
  const sectionHeader = (text, bg) => new TableCell({
    children: [para(run(text, { bold: true, size: 22, color: palette.white }), { alignment: AlignmentType.CENTER })],
    shading: { type: ShadingType.CLEAR, fill: bg },
    margins: { top: 120, bottom: 120 },
    width: { size: w, type: WidthType.DXA },
  });
  const featureCell = (icon, title, desc) => new TableCell({
    children: [
      para(run(icon, { size: 28 }), { alignment: AlignmentType.CENTER }),
      para(run(title, { bold: true, size: 20, color: palette.dark }), { alignment: AlignmentType.CENTER, spacing: { before: 60 } }),
      para(run(desc, { size: 18, color: palette.darkText }), { alignment: AlignmentType.CENTER, spacing: { after: 60 } }),
    ],
    margins: { top: 80, bottom: 80, left: 80, right: 80 },
    width: { size: w, type: WidthType.DXA },
  });

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    columnWidths: [w, w, w],
    rows: [
      // Title
      new TableRow({ children: [
        new TableCell({
          children: [para(run("LABSPINDLE APPLICATION ARCHITECTURE", { bold: true, size: 24, color: palette.white }), { alignment: AlignmentType.CENTER })],
          shading: { type: ShadingType.CLEAR, fill: palette.dark },
          margins: { top: 140, bottom: 140 },
          columnSpan: 3,
        }),
      ] }),
      // Section: Management
      new TableRow({ children: [
        sectionHeader("PROJECT MANAGEMENT", palette.primary),
        sectionHeader("RESEARCH TOOLS", palette.teal),
        sectionHeader("PRODUCTIVITY", palette.purple),
      ] }),
      // Features row 1
      new TableRow({ children: [
        featureCell("📊", "Kanban Board", "6-stage pipeline\\n2×3 grid layout"),
        featureCell("📚", "Literature", "DOI auto-fetch\\nAbstract + PDF"),
        featureCell("📅", "Meetings", "Agenda + actions\\nSchedule tracking"),
      ] }),
      // Features row 2
      new TableRow({ children: [
        featureCell("📝", "Protocols", "Markdown editor\\nExport HTML/PDF"),
        featureCell("🤖", "AI Assistant", "9 providers\\nOpenAI + Chinese AIs"),
        featureCell("🎯", "Planner", "Time-blocking\\nWeekly schedule"),
      ] }),
      // Features row 3
      new TableRow({ children: [
        featureCell("🎓", "Career", "Goal tracking\\nSkill development"),
        featureCell("⚙️", "Settings", "5 themes\\nCollapsible sidebar"),
        featureCell("💾", "Data", "Local-first\\nExport/Import .db"),
      ] }),
    ],
  });
};

// ===== DATA FLOW DIAGRAM =====
const dataFlowDiagram = () => {
  const w = 4800;
  const flowCell = (text, bg, color = "FFFFFF") => new TableCell({
    children: [para(run(text, { bold: true, size: 20, color }), { alignment: AlignmentType.CENTER })],
    shading: { type: ShadingType.CLEAR, fill: bg },
    margins: { top: 120, bottom: 120 },
    width: { size: w, type: WidthType.DXA },
  });
  const arrowCell = (text) => new TableCell({
    children: [para(run(text, { size: 24 }), { alignment: AlignmentType.CENTER })],
    margins: { top: 60, bottom: 60 },
    width: { size: 800, type: WidthType.DXA },
  });

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    columnWidths: [w, 800, w],
    rows: [
      new TableRow({ children: [
        new TableCell({
          children: [para(run("DATA FLOW: USER ACTION TO PERSISTENCE", { bold: true, size: 24, color: palette.white }), { alignment: AlignmentType.CENTER })],
          shading: { type: ShadingType.CLEAR, fill: palette.dark },
          margins: { top: 140, bottom: 140 },
          columnSpan: 3,
        }),
      ] }),
      new TableRow({ children: [
        flowCell("User Interface\\n(React + Tailwind)", palette.primary),
        arrowCell("⬇️"),
        flowCell("Zustand Store\\n(In-memory state)", palette.secondary),
      ] }),
      new TableRow({ children: [
        arrowCell("⬆️"),
        new TableCell({ children: [], width: { size: 800, type: WidthType.DXA } }),
        arrowCell("⬇️"),
      ] }),
      new TableRow({ children: [
        flowCell("UI Re-render\\n(Real-time updates)", palette.purple, palette.white),
        arrowCell("⬅️"),
        flowCell("sql.js Database\\n(SQLite in WASM)", palette.teal),
      ] }),
      new TableRow({ children: [
        arrowCell("⬆️"),
        new TableCell({ children: [], width: { size: 800, type: WidthType.DXA } }),
        arrowCell("⬇️"),
      ] }),
      new TableRow({ children: [
        flowCell("File Export\\n(.labspindle / .db)", palette.green, palette.white),
        arrowCell("⬅️"),
        flowCell("localStorage\\n(Browser persistence)", palette.amber, palette.darkText),
      ] }),
    ],
  });
};

// ===== SECTIONS DATA =====
const sections = [
  { title: "Graphical Abstract: Tech Stack", level: 1, page: 3 },
  { title: "Graphical Abstract: App Architecture", level: 1, page: 4 },
  { title: "Graphical Abstract: Data Flow", level: 1, page: 5 },
  { title: "Chapter 1: What is LabSpindle?", level: 1, page: 6 },
  { title: "1.1 Core Philosophy", level: 2, page: 6 },
  { title: "1.2 Feature Overview", level: 2, page: 7 },
  { title: "Chapter 2: Prerequisites", level: 1, page: 8 },
  { title: "2.1 Node.js & npm", level: 2, page: 8 },
  { title: "2.2 Rust (for Desktop App)", level: 2, page: 9 },
  { title: "2.3 Git (for Version Control)", level: 2, page: 9 },
  { title: "Chapter 3: Step-by-Step Build Guide", level: 1, page: 10 },
  { title: "3.1 Project Initialization", level: 2, page: 10 },
  { title: "3.2 Installing Dependencies", level: 2, page: 11 },
  { title: "3.3 Database Layer Setup", level: 2, page: 12 },
  { title: "3.4 Core Features Implementation", level: 2, page: 13 },
  { title: "3.5 Theming & Styling", level: 2, page: 15 },
  { title: "3.6 Desktop App with Tauri", level: 2, page: 16 },
  { title: "Chapter 4: Feature Deep Dive", level: 1, page: 17 },
  { title: "4.1 Project Kanban", level: 2, page: 17 },
  { title: "4.2 Literature Management", level: 2, page: 18 },
  { title: "4.3 Protocol Editor", level: 2, page: 19 },
  { title: "4.4 AI Integration", level: 2, page: 20 },
  { title: "4.5 Settings & Customization", level: 2, page: 21 },
  { title: "Chapter 5: Data & Backup", level: 1, page: 22 },
  { title: "Chapter 6: Troubleshooting", level: 1, page: 23 },
  { title: "Chapter 7: GitHub & Contributing", level: 1, page: 24 },
  { title: "Appendix: Complete Command Reference", level: 1, page: 25 },
];

// ===== BUILD DOCUMENT =====
const children = [];

// COVER PAGE
children.push(para(run("LABSPINDLE", { bold: true, size: 72, color: palette.dark }), {
  alignment: AlignmentType.CENTER,
  spacing: { before: 2400, after: 200 },
}));
children.push(para(run("Beginner's Development Guide", { size: 40, color: palette.primary }), {
  alignment: AlignmentType.CENTER,
  spacing: { after: 400 },
}));
children.push(para(run("From Zero to Academic Project Management Tool", { size: 26, color: palette.secondary, italics: true }), {
  alignment: AlignmentType.CENTER,
  spacing: { after: 600 },
}));

// Cover decorative line
children.push(new Table({
  width: { size: 60, type: WidthType.PERCENTAGE },
  alignment: AlignmentType.CENTER,
  columnWidths: [5000],
  rows: [
    new TableRow({ children: [
      new TableCell({
        children: [],
        shading: { type: ShadingType.CLEAR, fill: palette.accent },
        margins: { top: 40, bottom: 40 },
      }),
    ] }),
  ],
}));

children.push(para(run("Version 3.0", { size: 24, color: palette.light }), {
  alignment: AlignmentType.CENTER,
  spacing: { before: 600, after: 200 },
}));
children.push(para(run("Local-First | Open Source | Research-Ready", { size: 22, color: palette.darkText }), {
  alignment: AlignmentType.CENTER,
  spacing: { after: 1200 },
}));

// Subtitle box
children.push(new Table({
  width: { size: 80, type: WidthType.PERCENTAGE },
  alignment: AlignmentType.CENTER,
  columnWidths: [8000],
  rows: [
    new TableRow({ children: [
      new TableCell({
        children: [
          para(run("A comprehensive step-by-step guide for researchers and developers who want to understand, build, and contribute to LabSpindle.", { size: 20, italics: true, color: palette.darkText }), {
            alignment: AlignmentType.CENTER,
            spacing: { before: 120, after: 120 },
          }),
        ],
        shading: { type: ShadingType.CLEAR, fill: palette.fill },
        margins: { top: 160, bottom: 160, left: 200, right: 200 },
      }),
    ] }),
  ],
}));

// PAGE BREAK before TOC
children.push(new Paragraph({ children: [], pageBreakBefore: true }));

// TABLE OF CONTENTS
children.push(h1("Table of Contents"));
children.push(para(run("Right-click the table below and select 'Update Field' to refresh page numbers.", { italics: true, size: 20, color: palette.light })));
children.push(toc(sections.map(({ title, level, page }) => ({ title, level, page }))));

// PAGE BREAK before Graphical Abstracts
children.push(new Paragraph({ children: [], pageBreakBefore: true }));

// ===== GRAPHICAL ABSTRACT 1: TECH STACK =====
children.push(h1("Graphical Abstract: Tech Stack Architecture"));
children.push(p("This diagram shows the complete technology stack used to build LabSpindle. Each layer serves a specific purpose in creating a fast, local-first desktop application."));
children.push(techStackDiagram());
children.push(para(run("Key Insight: ", { bold: true }), { spacing: { before: 200 } }));
children.push(p("LabSpindle combines the speed of a web app (React + Vite) with the persistence of a desktop app (Tauri + SQLite). Your data never leaves your machine."));

// PAGE BREAK
children.push(new Paragraph({ children: [], pageBreakBefore: true }));

// ===== GRAPHICAL ABSTRACT 2: APP ARCHITECTURE =====
children.push(h1("Graphical Abstract: Application Architecture"));
children.push(p("LabSpindle is organized into three core domains: Project Management, Research Tools, and Productivity. Each domain contains focused modules that work together."));
children.push(appArchitectureDiagram());
children.push(para(run("Design Principle: ", { bold: true }), { spacing: { before: 200 } }));
children.push(p("Every feature is self-contained yet interconnected. The Kanban board links to literature references; protocols can cite papers; meetings can reference projects."));

// PAGE BREAK
children.push(new Paragraph({ children: [], pageBreakBefore: true }));

// ===== GRAPHICAL ABSTRACT 3: DATA FLOW =====
children.push(h1("Graphical Abstract: Data Flow"));
children.push(p("Understanding how data flows through LabSpindle is essential for debugging and customization. This diagram traces a user action from the UI to persistent storage."));
children.push(dataFlowDiagram());
children.push(para(run("Local-First Guarantee: ", { bold: true }), { spacing: { before: 200 } }));
children.push(p("Even without internet, all features work. The database runs entirely in your browser via WebAssembly. Internet is only needed for DOI lookups and AI chat."));

// PAGE BREAK
children.push(new Paragraph({ children: [], pageBreakBefore: true }));

// ===== CHAPTER 1: WHAT IS LABSPINDLE? =====
children.push(h1("Chapter 1: What is LabSpindle?"));
children.push(p("LabSpindle is a local-first academic project management tool designed specifically for researchers, graduate students, and lab teams. Unlike cloud-based tools that require subscriptions and store your data on remote servers, LabSpindle keeps everything on your computer."));

children.push(h2("1.1 Core Philosophy"));
children.push(p("The design of LabSpindle is guided by four principles:"));

// Philosophy table
const philW = [2400, 5600];
children.push(new Table({
  width: { size: 100, type: WidthType.PERCENTAGE },
  columnWidths: philW,
  rows: [
    new TableRow({ children: [
      cell("Principle", { shading: { type: ShadingType.CLEAR, fill: palette.fill }, width: { size: philW[0], type: WidthType.DXA } }),
      cell("Description", { shading: { type: ShadingType.CLEAR, fill: palette.fill }, width: { size: philW[1], type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("Local-First", { width: { size: philW[0], type: WidthType.DXA } }),
      cellL("All data stays on your machine. No cloud required, no subscription, no data mining.", { width: { size: philW[1], type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("Zero-Cost", { width: { size: philW[0], type: WidthType.DXA } }),
      cellL("Built entirely on open-source technologies. Free to use, modify, and distribute.", { width: { size: philW[1], type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("Research-Native", { width: { size: philW[0], type: WidthType.DXA } }),
      cellL("Features map directly to academic workflows: literature review, protocol writing, manuscript tracking.", { width: { size: philW[1], type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("Extensible", { width: { size: philW[0], type: WidthType.DXA } }),
      cellL("Modular architecture makes it easy to add new features, AI providers, or data sources.", { width: { size: philW[1], type: WidthType.DXA } }),
    ] }),
  ],
}));

children.push(h2("1.2 Feature Overview"));
children.push(p("LabSpindle 3.0 includes the following modules:"));

const featureW = [2200, 3200, 2600];
children.push(new Table({
  width: { size: 100, type: WidthType.PERCENTAGE },
  columnWidths: featureW,
  rows: [
    new TableRow({ children: [
      cell("Feature", { shading: { type: ShadingType.CLEAR, fill: palette.fill }, width: { size: featureW[0], type: WidthType.DXA } }),
      cell("What It Does", { shading: { type: ShadingType.CLEAR, fill: palette.fill }, width: { size: featureW[1], type: WidthType.DXA } }),
      cell("Key Benefit", { shading: { type: ShadingType.CLEAR, fill: palette.fill }, width: { size: featureW[2], type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("Project Kanban", { width: { size: featureW[0], type: WidthType.DXA } }),
      cellL("Track research projects through 6 stages with drag-and-drop cards", { width: { size: featureW[1], type: WidthType.DXA } }),
      cellL("Visual pipeline, never lose track of progress", { width: { size: featureW[2], type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("Literature", { width: { size: featureW[0], type: WidthType.DXA } }),
      cellL("Import papers by DOI, auto-fetch abstracts, download PDFs", { width: { size: featureW[1], type: WidthType.DXA } }),
      cellL("Centralized paper library with notes", { width: { size: featureW[2], type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("Protocols", { width: { size: featureW[0], type: WidthType.DXA } }),
      cellL("Write experimental protocols in Markdown, export to HTML/PDF", { width: { size: featureW[1], type: WidthType.DXA } }),
      cellL("Reproducible, shareable methods", { width: { size: featureW[2], type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("Meetings", { width: { size: featureW[0], type: WidthType.DXA } }),
      cellL("Schedule meetings, set agendas, track action items", { width: { size: featureW[1], type: WidthType.DXA } }),
      cellL("Structured lab meetings, accountability", { width: { size: featureW[2], type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("Planner", { width: { size: featureW[0], type: WidthType.DXA } }),
      cellL("Time-block your week for deep work, writing, meetings", { width: { size: featureW[1], type: WidthType.DXA } }),
      cellL("Intentional time management", { width: { size: featureW[2], type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("Career", { width: { size: featureW[0], type: WidthType.DXA } }),
      cellL("Set skill goals and track career development", { width: { size: featureW[1], type: WidthType.DXA } }),
      cellL("Long-term professional growth", { width: { size: featureW[2], type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("AI Assistant", { width: { size: featureW[0], type: WidthType.DXA } }),
      cellL("Connect to 9 AI providers for research assistance", { width: { size: featureW[1], type: WidthType.DXA } }),
      cellL("Integrated research help", { width: { size: featureW[2], type: WidthType.DXA } }),
    ] }),
  ],
}));

// PAGE BREAK
children.push(new Paragraph({ children: [], pageBreakBefore: true }));

// ===== CHAPTER 2: PREREQUISITES =====
children.push(h1("Chapter 2: Prerequisites"));
children.push(p("Before you can build LabSpindle, you need to install several tools on your computer. This chapter covers each requirement with installation instructions for macOS, Windows, and Linux."));

children.push(h2("2.1 Node.js & npm"));
children.push(p("Node.js is the JavaScript runtime that powers the web application. npm (Node Package Manager) comes bundled with Node.js and is used to install dependencies."));
children.push(h3("Check if Node.js is installed"));
children.push(codePara("node --version"));
children.push(codePara("npm --version"));
children.push(p("If you see version numbers (e.g., v20.x.x), Node.js is installed. If not, download and install from https://nodejs.org. Choose the LTS (Long Term Support) version."));

children.push(h3("macOS (using Homebrew)"));
children.push(codePara("brew install node"));

children.push(h3("Windows"));
children.push(p("Download the installer from https://nodejs.org and run it. The installer includes npm automatically."));

children.push(h3("Linux (Ubuntu/Debian)"));
children.push(codePara("sudo apt update && sudo apt install -y nodejs npm"));

children.push(...tipBox("Tip:", "LabSpindle requires Node.js 18 or higher. Older versions may cause build errors."));

children.push(h2("2.2 Rust (for Desktop App)"));
children.push(p("Rust is required only if you want to build the desktop application (.app on macOS, .exe on Windows). If you only want to run the web version in a browser, you can skip Rust."));

children.push(h3("Install Rust"));
children.push(p("Open your terminal and run the official installer:"));
children.push(codePara("curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh"));
children.push(p("Follow the on-screen instructions. After installation, restart your terminal and verify:"));
children.push(codePara("cargo --version"));
children.push(codePara("rustc --version"));

children.push(...tipBox("Note:", "Rust installation can take 10-30 minutes depending on your internet speed. The compiler is large because it includes the entire toolchain."));

children.push(h2("2.3 Git (for Version Control)"));
children.push(p("Git is used to track changes in your code and push to GitHub. It is optional for running the app but essential for contributing."));

children.push(h3("Check if Git is installed"));
children.push(codePara("git --version"));

children.push(h3("Install Git"));
children.push(p("macOS: Git usually comes pre-installed. If not, install Xcode Command Line Tools:"));
children.push(codePara("xcode-select --install"));
children.push(p("Windows: Download from https://git-scm.com"));
children.push(p("Linux:"));
children.push(codePara("sudo apt install -y git"));

// PAGE BREAK
children.push(new Paragraph({ children: [], pageBreakBefore: true }));

// ===== CHAPTER 3: STEP-BY-STEP BUILD GUIDE =====
children.push(h1("Chapter 3: Step-by-Step Build Guide"));
children.push(p("This chapter walks you through building LabSpindle from scratch. Each step includes the exact commands to run and explanations of what they do."));

children.push(h2("3.1 Project Initialization"));
children.push(p("First, create a folder for your project and navigate into it:"));
children.push(codePara("mkdir -p ~/projects/labspindle"));
children.push(codePara("cd ~/projects/labspindle"));

children.push(p("LabSpindle was created using Vite with the React + TypeScript template. To recreate this from scratch, you would run:"));
children.push(codePara("npm create vite@latest labspindle -- --template react-ts"));
children.push(codePara("cd labspindle"));

children.push(p("However, since you already have the LabSpindle source code, simply navigate to the project folder:"));
children.push(codePara("cd /Volumes/disk2/labspindle/LabSpindle-Complete/labspindle"));

children.push(h2("3.2 Installing Dependencies"));
children.push(p("This command reads the package.json file and downloads all required libraries:"));
children.push(codePara("npm install"));

children.push(p("Key dependencies installed include:"));
children.push(new Table({
  width: { size: 100, type: WidthType.PERCENTAGE },
  columnWidths: [2400, 5600],
  rows: [
    new TableRow({ children: [
      cell("Package", { shading: { type: ShadingType.CLEAR, fill: palette.fill }, width: { size: 2400, type: WidthType.DXA } }),
      cell("Purpose", { shading: { type: ShadingType.CLEAR, fill: palette.fill }, width: { size: 5600, type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("react, react-dom", { width: { size: 2400, type: WidthType.DXA } }),
      cellL("UI framework for building component-based interfaces", { width: { size: 5600, type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("vite", { width: { size: 2400, type: WidthType.DXA } }),
      cellL("Fast build tool with hot module replacement", { width: { size: 5600, type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("tailwindcss", { width: { size: 2400, type: WidthType.DXA } }),
      cellL("Utility-first CSS framework for rapid styling", { width: { size: 5600, type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("sql.js", { width: { size: 2400, type: WidthType.DXA } }),
      cellL("SQLite compiled to WebAssembly for in-browser databases", { width: { size: 5600, type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("zustand", { width: { size: 2400, type: WidthType.DXA } }),
      cellL("Minimal state management for React", { width: { size: 5600, type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("@tauri-apps/cli", { width: { size: 2400, type: WidthType.DXA } }),
      cellL("Command-line tool for building desktop apps", { width: { size: 5600, type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("lucide-react", { width: { size: 2400, type: WidthType.DXA } }),
      cellL("Icon library for the user interface", { width: { size: 5600, type: WidthType.DXA } }),
    ] }),
  ],
}));

children.push(h2("3.3 Database Layer Setup"));
children.push(p("LabSpindle uses sql.js, which is SQLite compiled to WebAssembly. This allows a full SQL database to run inside the browser without a server."));

children.push(h3("How the database works"));
children.push(p("1. On first load, sql.js initializes a SQLite database in memory."));
children.push(p("2. Database migrations run automatically to create tables (projects, meetings, literature, etc.)."));
children.push(p("3. All data is stored in the browser's localStorage as a binary blob."));
children.push(p("4. Users can export this blob to a .db file for backup or import a previous backup."));

children.push(h3("Key database tables"));
children.push(new Table({
  width: { size: 100, type: WidthType.PERCENTAGE },
  columnWidths: [2400, 5600],
  rows: [
    new TableRow({ children: [
      cell("Table", { shading: { type: ShadingType.CLEAR, fill: palette.fill }, width: { size: 2400, type: WidthType.DXA } }),
      cell("Stores", { shading: { type: ShadingType.CLEAR, fill: palette.fill }, width: { size: 5600, type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [cellL("projects", { width: { size: 2400, type: WidthType.DXA } }), cellL("Research projects with title, stage, priority, deadline", { width: { size: 5600, type: WidthType.DXA } })] }),
    new TableRow({ children: [cellL("literature", { width: { size: 2400, type: WidthType.DXA } }), cellL("Papers with DOI, title, authors, abstract, PDF link", { width: { size: 5600, type: WidthType.DXA } })] }),
    new TableRow({ children: [cellL("meetings", { width: { size: 2400, type: WidthType.DXA } }), cellL("Meeting schedules, agendas, and action items", { width: { size: 5600, type: WidthType.DXA } })] }),
    new TableRow({ children: [cellL("protocols", { width: { size: 2400, type: WidthType.DXA } }), cellL("Experimental protocols in Markdown format", { width: { size: 5600, type: WidthType.DXA } })] }),
    new TableRow({ children: [cellL("settings", { width: { size: 2400, type: WidthType.DXA } }), cellL("User preferences: theme, language, AI config", { width: { size: 5600, type: WidthType.DXA } })] }),
  ],
}));

children.push(h2("3.4 Core Features Implementation"));
children.push(p("Each feature is implemented as a self-contained module. Here is how the major features were built:"));

children.push(h3("Project Kanban (2×3 Grid)"));
children.push(p("The kanban board displays projects in a 2-row × 3-column grid. Projects are fetched from the database and grouped by their stage (Idea, Preparation, Active, Review, Revision, Done)."));
children.push(codePara("// Pseudocode for kanban rendering"));
children.push(codePara("const stages = ['Idea','Preparation','Active','Review','Revision','Done'];"));
children.push(codePara("const projects = db.query('SELECT * FROM projects');"));
children.push(codePara("return ("));
children.push(codePara("  <div className=\"grid grid-cols-3 grid-rows-2 gap-3\">"));
children.push(codePara("    {stages.map(stage => ("));
children.push(codePara("      <KanbanColumn key={stage} stage={stage}"));
children.push(codePara("        projects={projects.filter(p => p.stage === stage)} />"));
children.push(codePara("    ))}"));
children.push(codePara("  </div>"));
children.push(codePara(");"));

children.push(h3("Literature DOI Lookup"));
children.push(p("When a user enters a DOI, the app queries multiple APIs in sequence:"));
children.push(p("1. CrossRef API — fetches title, authors, journal, year"));
children.push(p("2. Semantic Scholar API — fetches abstract (fallback if CrossRef has none)"));
children.push(p("3. Unpaywall API — finds open-access PDF URL"));

children.push(h3("Protocol Markdown Editor"));
children.push(p("The protocol editor uses a split-pane layout:"));
children.push(p("- Left side: Textarea for Markdown input with toolbar buttons"));
children.push(p("- Right side: Live HTML preview rendered via a Markdown-to-HTML converter"));
children.push(p("- Export: Serializes the HTML to a file for download"));

children.push(h2("3.5 Theming & Styling"));
children.push(p("LabSpindle includes 5 themes defined as CSS custom properties in src/index.css:"));

children.push(new Table({
  width: { size: 100, type: WidthType.PERCENTAGE },
  columnWidths: [2000, 2000, 4000],
  rows: [
    new TableRow({ children: [
      cell("Theme", { shading: { type: ShadingType.CLEAR, fill: palette.fill }, width: { size: 2000, type: WidthType.DXA } }),
      cell("Color Scheme", { shading: { type: ShadingType.CLEAR, fill: palette.fill }, width: { size: 2000, type: WidthType.DXA } }),
      cell("Best For", { shading: { type: ShadingType.CLEAR, fill: palette.fill }, width: { size: 4000, type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("Light", { width: { size: 2000, type: WidthType.DXA } }),
      cellL("White / Blue / Gray", { width: { size: 2000, type: WidthType.DXA } }),
      cellL("Bright office environments, daytime use", { width: { size: 4000, type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("Dark", { width: { size: 2000, type: WidthType.DXA } }),
      cellL("Dark gray / Blue accents", { width: { size: 2000, type: WidthType.DXA } }),
      cellL("Evening work, reducing eye strain", { width: { size: 4000, type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("Sepia", { width: { size: 2000, type: WidthType.DXA } }),
      cellL("Warm beige / Brown", { width: { size: 2000, type: WidthType.DXA } }),
      cellL("Long reading sessions, paper-like feel", { width: { size: 4000, type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("Midnight", { width: { size: 2000, type: WidthType.DXA } }),
      cellL("Near-black / Purple accents", { width: { size: 2000, type: WidthType.DXA } }),
      cellL("Late-night coding, maximum contrast reduction", { width: { size: 4000, type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("Forest", { width: { size: 2000, type: WidthType.DXA } }),
      cellL("Dark green / Sage accents", { width: { size: 2000, type: WidthType.DXA } }),
      cellL("Natural, calming workspace aesthetic", { width: { size: 4000, type: WidthType.DXA } }),
    ] }),
  ],
}));

children.push(p("Themes are applied by setting a data-theme attribute on the HTML element. A Zustand store tracks the current theme, and a useEffect applies it on load."));

children.push(h2("3.6 Desktop App with Tauri"));
children.push(p("Tauri wraps the web app into a native desktop application. The process is:"));

children.push(p("1. The Tauri CLI builds the web app (npm run build)"));
children.push(p("2. Tauri compiles a Rust binary that embeds a WebView"));
children.push(p("3. The WebView loads the built web app"));
children.push(p("4. Rust provides native APIs: file system access, system tray, notifications"));

children.push(h3("Build the desktop app"));
children.push(codePara("cargo install tauri-cli --version \"^2.0.0\""));
children.push(codePara("cargo tauri build"));

children.push(p("Output locations:"));
children.push(codePara("macOS app: src-tauri/target/release/bundle/macos/LabSpindle.app"));
children.push(codePara("macOS DMG: src-tauri/target/release/bundle/dmg/LabSpindle_3.0.0_aarch64.dmg"));

// PAGE BREAK
children.push(new Paragraph({ children: [], pageBreakBefore: true }));

// ===== CHAPTER 4: FEATURE DEEP DIVE =====
children.push(h1("Chapter 4: Feature Deep Dive"));

children.push(h2("4.1 Project Kanban"));
children.push(p("The kanban board is the centerpiece of LabSpindle. It uses a 2×3 grid layout (2 rows, 3 columns) to display all six project stages without scrolling."));

children.push(h3("Project stages"));
children.push(p("1. Idea — Initial concept, not yet started"));
children.push(p("2. Preparation — Literature review, proposal writing"));
children.push(p("3. Active — Data collection, experiments running"));
children.push(p("4. Review — Analyzing results, first draft"));
children.push(p("5. Revision — Responding to feedback, editing"));
children.push(p("6. Done — Submitted, published, or completed"));

children.push(h3("Project metadata"));
children.push(p("Each project card displays: title, priority badge (Low/Medium/High), deadline with countdown, and a checklist of project parts (Grant, Experiment, Data Analysis, Manuscript, Presentation, Other)."));

children.push(h2("4.2 Literature Management"));
children.push(p("The literature module is designed for researchers who need to build and maintain a personal paper library."));

children.push(h3("DOI Lookup"));
children.push(p("Enter any DOI (e.g., 10.1038/s41586-021-03819-2) and LabSpindle will:"));
children.push(p("1. Query CrossRef for metadata (title, authors, journal, year)"));
children.push(p("2. Query Semantic Scholar for the abstract"));
children.push(p("3. Query Unpaywall for an open-access PDF URL"));
children.push(p("4. Save all information to the local database"));

children.push(h3("Reading notes"));
children.push(p("Each paper has a notes field where you can write summaries, key findings, or relevance to your research."));

children.push(h2("4.3 Protocol Editor"));
children.push(p("The protocol editor is a split-view Markdown editor for writing experimental protocols."));

children.push(h3("Toolbar features"));
children.push(p("- Bold, Italic, Strikethrough"));
children.push(p("- Headings (H1, H2, H3)"));
children.push(p("- Bullet and numbered lists"));
children.push(p("- Tables"));
children.push(p("- Code blocks"));
children.push(p("- Blockquotes"));

children.push(h3("Export options"));
children.push(p("- Download as HTML — saves a styled HTML file"));
children.push(p("- Print to PDF — uses the browser print dialog"));

children.push(h2("4.4 AI Integration"));
children.push(p("LabSpindle supports 9 AI providers, including both international and Chinese services:"));

children.push(new Table({
  width: { size: 100, type: WidthType.PERCENTAGE },
  columnWidths: [2400, 3200, 2400],
  rows: [
    new TableRow({ children: [
      cell("Provider", { shading: { type: ShadingType.CLEAR, fill: palette.fill }, width: { size: 2400, type: WidthType.DXA } }),
      cell("Base URL", { shading: { type: ShadingType.CLEAR, fill: palette.fill }, width: { size: 3200, type: WidthType.DXA } }),
      cell("Region", { shading: { type: ShadingType.CLEAR, fill: palette.fill }, width: { size: 2400, type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [cellL("OpenAI", { width: { size: 2400, type: WidthType.DXA } }), cellL("https://api.openai.com/v1", { width: { size: 3200, type: WidthType.DXA } }), cellL("International", { width: { size: 2400, type: WidthType.DXA } })] }),
    new TableRow({ children: [cellL("Claude", { width: { size: 2400, type: WidthType.DXA } }), cellL("https://api.anthropic.com", { width: { size: 3200, type: WidthType.DXA } }), cellL("International", { width: { size: 2400, type: WidthType.DXA } })] }),
    new TableRow({ children: [cellL("Ollama", { width: { size: 2400, type: WidthType.DXA } }), cellL("http://localhost:11434/v1", { width: { size: 3200, type: WidthType.DXA } }), cellL("Local", { width: { size: 2400, type: WidthType.DXA } })] }),
    new TableRow({ children: [cellL("Kimi (Moonshot)", { width: { size: 2400, type: WidthType.DXA } }), cellL("https://api.moonshot.cn/v1", { width: { size: 3200, type: WidthType.DXA } }), cellL("China", { width: { size: 2400, type: WidthType.DXA } })] }),
    new TableRow({ children: [cellL("Tongyi Qianwen", { width: { size: 2400, type: WidthType.DXA } }), cellL("https://dashscope.aliyuncs.com/api/v1", { width: { size: 3200, type: WidthType.DXA } }), cellL("China", { width: { size: 2400, type: WidthType.DXA } })] }),
    new TableRow({ children: [cellL("DeepSeek", { width: { size: 2400, type: WidthType.DXA } }), cellL("https://api.deepseek.com/v1", { width: { size: 3200, type: WidthType.DXA } }), cellL("China", { width: { size: 2400, type: WidthType.DXA } })] }),
    new TableRow({ children: [cellL("Zhipu GLM", { width: { size: 2400, type: WidthType.DXA } }), cellL("https://open.bigmodel.cn/api/paas/v4", { width: { size: 3200, type: WidthType.DXA } }), cellL("China", { width: { size: 2400, type: WidthType.DXA } })] }),
    new TableRow({ children: [cellL("ERNIE", { width: { size: 2400, type: WidthType.DXA } }), cellL("https://aip.baidubce.com/rpc/2.0", { width: { size: 3200, type: WidthType.DXA } }), cellL("China", { width: { size: 2400, type: WidthType.DXA } })] }),
    new TableRow({ children: [cellL("Spark", { width: { size: 2400, type: WidthType.DXA } }), cellL("https://spark-api-open.xf-yun.com/v1", { width: { size: 3200, type: WidthType.DXA } }), cellL("China", { width: { size: 2400, type: WidthType.DXA } })] }),
  ],
}));

children.push(h2("4.5 Settings & Customization"));
children.push(p("The Settings page provides comprehensive customization options:"));

children.push(h3("Appearance"));
children.push(p("- Theme selector: Light, Dark, Sepia, Midnight, Forest"));
children.push(p("- Language: English or Chinese"));
children.push(p("- Sidebar: Collapsible to icon-only mode"));

children.push(h3("Data Management"));
children.push(p("- Export Backup: Save database as .db file"));
children.push(p("- Import Backup: Restore from .db file"));
children.push(p("- File System Access: Save/load .labspindle files directly to disk"));

children.push(h3("AI Configuration"));
children.push(p("- Select provider from dropdown"));
children.push(p("- Enter API key"));
children.push(p("- Test connection before saving"));

// PAGE BREAK
children.push(new Paragraph({ children: [], pageBreakBefore: true }));

// ===== CHAPTER 5: DATA & BACKUP =====
children.push(h1("Chapter 5: Data & Backup"));
children.push(p("LabSpindle is designed around the principle that your data belongs to you. This chapter explains how data is stored and how to keep it safe."));

children.push(h2("5.1 Where Is My Data?"));
children.push(p("In the browser version, the SQLite database is stored as a binary blob in the browser's localStorage. This means:"));
children.push(p("- Data persists between sessions"));
children.push(p("- Data is tied to the specific browser and domain"));
children.push(p("- Clearing browser data will erase your database"));

children.push(h2("5.2 How to Backup"));
children.push(p("Regular backups are essential. LabSpindle provides two methods:"));

children.push(h3("Method 1: Export from Settings"));
children.push(p("1. Open Settings"));
children.push(p("2. Navigate to Data Management"));
children.push(p("3. Click 'Export Backup'"));
children.push(p("4. Save the .db file to a safe location (cloud drive, USB, etc.)"));

children.push(h3("Method 2: File System Access (Desktop App)"));
children.push(p("The desktop app can save a .labspindle file directly to your file system using the File System Access API."));

children.push(h2("5.3 How to Restore"));
children.push(p("1. Open Settings"));
children.push(p("2. Navigate to Data Management"));
children.push(p("3. Click 'Import Backup'"));
children.push(p("4. Select your .db file"));
children.push(p("5. The app will reload with your restored data"));

children.push(...tipBox("Important:", "Always backup before major updates or before clearing browser data. The .db file is a standard SQLite database and can be opened with any SQLite viewer."));

// PAGE BREAK
children.push(new Paragraph({ children: [], pageBreakBefore: true }));

// ===== CHAPTER 6: TROUBLESHOOTING =====
children.push(h1("Chapter 6: Troubleshooting"));
children.push(p("This chapter covers common issues and their solutions."));

const troubleW = [3200, 4800];
children.push(new Table({
  width: { size: 100, type: WidthType.PERCENTAGE },
  columnWidths: troubleW,
  rows: [
    new TableRow({ children: [
      cell("Problem", { shading: { type: ShadingType.CLEAR, fill: palette.fill }, width: { size: troubleW[0], type: WidthType.DXA } }),
      cell("Solution", { shading: { type: ShadingType.CLEAR, fill: palette.fill }, width: { size: troubleW[1], type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("npm: command not found", { width: { size: troubleW[0], type: WidthType.DXA } }),
      cellL("Install Node.js from https://nodejs.org. npm comes bundled with it.", { width: { size: troubleW[1], type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("cargo: command not found", { width: { size: troubleW[0], type: WidthType.DXA } }),
      cellL("Install Rust from https://rustup.rs. Restart terminal after installation.", { width: { size: troubleW[1], type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("cargo tauri build fails with icon error", { width: { size: troubleW[0], type: WidthType.DXA } }),
      cellL("Run: cd src-tauri/icons && python3 gen_icons.py to regenerate app icons.", { width: { size: troubleW[1], type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("Build fails with TypeScript errors", { width: { size: troubleW[0], type: WidthType.DXA } }),
      cellL("Run npm run build to see exact errors. Common cause: unused imports.", { width: { size: troubleW[1], type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("Blank white screen", { width: { size: troubleW[0], type: WidthType.DXA } }),
      cellL("Check browser console (F12) for JavaScript errors. Usually a build or import issue.", { width: { size: troubleW[1], type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("Data disappeared", { width: { size: troubleW[0], type: WidthType.DXA } }),
      cellL("Browser may have cleared localStorage. Restore from your .db backup file.", { width: { size: troubleW[1], type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("DOI lookup fails", { width: { size: troubleW[0], type: WidthType.DXA } }),
      cellL("Check internet connection. Some DOIs may not be in CrossRef. Try a different DOI.", { width: { size: troubleW[1], type: WidthType.DXA } }),
    ] }),
    new TableRow({ children: [
      cellL("Rust installation is slow", { width: { size: troubleW[0], type: WidthType.DXA } }),
      cellL("Rust is large. On slow connections, it can take 30+ minutes. Use a download manager if needed.", { width: { size: troubleW[1], type: WidthType.DXA } }),
    ] }),
  ],
}));

// PAGE BREAK
children.push(new Paragraph({ children: [], pageBreakBefore: true }));

// ===== CHAPTER 7: GITHUB & CONTRIBUTING =====
children.push(h1("Chapter 7: GitHub & Contributing"));
children.push(p("LabSpindle is open-source and welcomes contributions. This chapter explains how to set up Git, push to GitHub, and contribute improvements."));

children.push(h2("7.1 Initialize Git"));
children.push(p("If you haven't already, initialize Git in your project folder:"));
children.push(codePara("cd /Volumes/disk2/labspindle/LabSpindle-Complete/labspindle"));
children.push(codePara("git init"));
children.push(codePara("git add ."));
children.push(codePara('git commit -m "LabSpindle 3.0 initial release"'));

children.push(h2("7.2 Push to GitHub"));
children.push(p("1. Create a new repository on https://github.com (do not initialize with README)"));
children.push(p("2. Link your local repository:"));
children.push(codePara("git remote add origin https://github.com/YOUR_USERNAME/labspindle.git"));
children.push(codePara("git branch -M main"));
children.push(codePara("git push -u origin main"));

children.push(h2("7.3 Contribution Workflow"));
children.push(p("To contribute to LabSpindle:"));
children.push(p("1. Fork the repository on GitHub"));
children.push(p("2. Clone your fork: git clone https://github.com/YOUR_USERNAME/labspindle.git"));
children.push(p("3. Create a feature branch: git checkout -b feature/my-feature"));
children.push(p("4. Make changes and test with npm run dev"));
children.push(p("5. Commit: git commit -m 'Add: my feature'"));
children.push(p("6. Push: git push origin feature/my-feature"));
children.push(p("7. Open a Pull Request on GitHub"));

children.push(h2("7.4 Ideas for Contributions"));
children.push(p("- Windows and Linux build testing"));
children.push(p("- Additional academic APIs (Europe PMC, PubMed)"));
children.push(p("- BibTeX export for literature"));
children.push(p("- Calendar integration (ICS export)"));
children.push(p("- Additional color themes"));
children.push(p("- Mobile responsiveness improvements"));

// PAGE BREAK
children.push(new Paragraph({ children: [], pageBreakBefore: true }));

// ===== APPENDIX: COMPLETE COMMAND REFERENCE =====
children.push(h1("Appendix: Complete Command Reference"));
children.push(p("This appendix lists every command used in the development of LabSpindle, organized by category."));

children.push(h2("Environment Checks"));
children.push(codePara("node --version"));
children.push(codePara("npm --version"));
children.push(codePara("cargo --version"));
children.push(codePara("rustc --version"));
children.push(codePara("git --version"));

children.push(h2("Node.js Setup"));
children.push(codePara("npm install"));
children.push(codePara("npm run dev"));
children.push(codePara("npm run build"));

children.push(h2("Rust / Tauri Setup"));
children.push(codePara("curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh"));
children.push(codePara("cargo install tauri-cli --version \"^2.0.0\""));
children.push(codePara("cargo tauri build"));

children.push(h2("Git Commands"));
children.push(codePara("git init"));
children.push(codePara("git add ."));
children.push(codePara('git commit -m "message"'));
children.push(codePara("git remote add origin https://github.com/YOUR_USERNAME/labspindle.git"));
children.push(codePara("git branch -M main"));
children.push(codePara("git push -u origin main"));
children.push(codePara("git checkout -b feature/my-feature"));

children.push(h2("Icon Generation (if needed)"));
children.push(codePara("cd src-tauri/icons && python3 gen_icons.py"));

children.push(h2("Troubleshooting Commands"));
children.push(codePara("npm run build    # See exact TypeScript errors"));
children.push(codePara("cargo fix --bin \"labspindle\" -p labspindle    # Auto-fix Rust warnings"));

children.push(para(run("End of Guide", { bold: true, size: 28, color: palette.dark }), {
  alignment: AlignmentType.CENTER,
  spacing: { before: 600, after: 200 },
}));
children.push(para(run("Built for researchers, by researchers.", { italics: true, size: 22, color: palette.secondary }), {
  alignment: AlignmentType.CENTER,
  spacing: { after: 400 },
}));

// ===== DOCUMENT ASSEMBLY =====
const doc = new Document({
  features: { updateFields: true },
  sections: [{
    properties: {
      page: {
        margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 },
      },
    },
    headers: {
      default: new Header({
        children: [
          para(run("LabSpindle Beginner's Guide", { bold: true, color: palette.primary }), {
            alignment: AlignmentType.CENTER,
          }),
        ],
      }),
    },
    footers: {
      default: new Footer({
        children: [
          para(new TextRun({ children: [PageNumber.CURRENT] }), {
            alignment: AlignmentType.CENTER,
          }),
        ],
      }),
    },
    children,
  }],
});

const buffer = await Packer.toBuffer(doc);
fs.writeFileSync(outputPath, buffer);
console.log("Document generated successfully at:", outputPath);
