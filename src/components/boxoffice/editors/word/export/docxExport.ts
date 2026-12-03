// =====================================================================
// BoxOffice Word Editor — DOCX Export
// =====================================================================

import {
  Document, Paragraph, TextRun, Packer, HeadingLevel,
  Table as DTable, TableRow as DTableRow, TableCell as DTableCell,
  WidthType, ImageRun, SectionType, AlignmentType,
  Header, Footer, PageNumber, NumberFormat, FootnoteReferenceRun,
} from 'docx';
import { formatInTextCitation } from '../citation/formatCitation';
import type { LayoutConfig } from '../presets/journalFormats';
import type { LiteratureNote } from '@/types';

/** Pre-scan of academic elements (captions numbered in doc order, footnotes, headings). */
interface AcademicCtx {
  captionMap: Map<string, { kind: string; num: number; text: string }>;
  headings: { level: number; text: string }[];
  footnotes: string[];
}

function prepareAcademic(editorJson: any): AcademicCtx {
  const captionMap = new Map<string, { kind: string; num: number; text: string }>();
  const headings: { level: number; text: string }[] = [];
  const footnotes: string[] = [];
  const counters: Record<string, number> = {};
  const walk = (nodes: any[]) => {
    for (const n of nodes || []) {
      if (n.type === 'caption') {
        const kind = n.attrs?.kind || 'figure';
        counters[kind] = (counters[kind] || 0) + 1;
        if (n.attrs?.uid) captionMap.set(n.attrs.uid, { kind, num: counters[kind], text: n.attrs?.text || '' });
      } else if (n.type === 'footnote') {
        footnotes.push(n.attrs?.text || '');
      } else if (n.type === 'heading') {
        headings.push({
          level: n.attrs?.level || 1,
          text: (n.content || []).map((c: any) => c.text || '').join(''),
        });
      }
      if (n.content) walk(n.content);
    }
  };
  walk(editorJson?.content || []);
  return { captionMap, headings, footnotes };
}

const captionLabel = (kind: string, num: number) => `${kind === 'table' ? 'Table' : 'Figure'} ${num}`;

function dataUrlToImage(dataUrl: string): { bytes: Uint8Array; type: 'png' | 'jpg' | 'gif' } | null {
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|gif|webp);base64,(.+)$/i);
  if (!match) return null;
  try {
    const binary = atob(match[2]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const ext = match[1].toLowerCase();
    // docx library only supports png/jpg/gif/bmp/svg; map webp to png
    const type = ext === 'jpeg' ? 'jpg' : ext === 'webp' ? 'png' : ext as 'png' | 'jpg' | 'gif';
    return { bytes, type };
  } catch {
    return null;
  }
}

function getMarkAttrs(marks: any[] = []): { bold: boolean; italic: boolean; underline: boolean; strike: boolean; color?: string; highlight?: string } {
  const has = (t: string) => marks.some((m) => m.type === t);
  const colorMark = marks.find((m) => m.type === 'textStyle' && m.attrs?.color);
  const highlightMark = marks.find((m) => m.type === 'highlight');
  return {
    bold: has('bold'),
    italic: has('italic'),
    underline: has('underline'),
    strike: has('strike'),
    color: colorMark?.attrs?.color,
    highlight: highlightMark?.attrs?.color,
  };
}

function textRuns(nodes: any[] = [], literatureMap: Map<number, LiteratureNote>, ac: AcademicCtx, fnCounter: { n: number }): any[] {
  const out: any[] = [];
  for (const n of nodes) {
    if (n.type === 'text') {
      // Track-changes export uses the "final" view: deletions are dropped.
      if (n.marks?.some((m: any) => m.type === 'trackedDelete')) continue;
      const attrs = getMarkAttrs(n.marks);
      out.push(
        new TextRun({
          text: n.text || '',
          bold: attrs.bold,
          italics: attrs.italic,
          underline: attrs.underline ? {} : undefined,
          strike: attrs.strike,
          color: attrs.color,
          shading: attrs.highlight ? { fill: attrs.highlight } : undefined,
        })
      );
    } else if (n.type === 'citation') {
      const lit = n.attrs?.literatureId != null ? literatureMap.get(n.attrs.literatureId) : undefined;
      const text = lit
        ? formatInTextCitation(lit, n.attrs?.style || 'apa', n.attrs?.index ?? undefined)
        : `[${n.attrs?.literatureId ?? '?'}]`;
      out.push(new TextRun({ text, italics: true }));
    } else if (n.type === 'footnote') {
      fnCounter.n += 1;
      out.push(new FootnoteReferenceRun(fnCounter.n));
    } else if (n.type === 'crossRef') {
      const target = n.attrs?.uid ? ac.captionMap.get(n.attrs.uid) : undefined;
      out.push(
        new TextRun({
          text: target ? captionLabel(target.kind, target.num) : '??',
          bold: true,
        })
      );
    } else if (n.type === 'image') {
      const img = dataUrlToImage(n.attrs?.src || '');
      if (img) {
        const width = n.attrs?.width || 400;
        const height = n.attrs?.height || 300;
        out.push(
          new ImageRun({
            data: img.bytes,
            transformation: { width, height },
            type: img.type,
          })
        );
      }
    }
  }
  return out;
}

function convertNode(node: any, literatureMap: Map<number, LiteratureNote>, ac: AcademicCtx, fnCounter: { n: number }): any[] {
  const out: any[] = [];
  const runs = (content: any[]) => textRuns(content, literatureMap, ac, fnCounter);

  if (node.type === 'heading') {
    const lvl = Math.min(3, Math.max(1, node.attrs?.level || 1));
    const heading = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3][lvl - 1];
    out.push(
      new Paragraph({
        heading,
        children: runs(node.content || []),
        spacing: { before: 200, after: 100 },
      })
    );
  } else if (node.type === 'paragraph') {
    const align = node.attrs?.textAlign;
    out.push(
      new Paragraph({
        children: runs(node.content || []),
        spacing: { after: 100 },
        alignment: align === 'center' ? AlignmentType.CENTER : align === 'right' ? AlignmentType.RIGHT : align === 'justify' ? AlignmentType.JUSTIFIED : undefined,
      })
    );
  } else if (node.type === 'bulletList') {
    for (const li of node.content || []) {
      for (const p of li.content || []) {
        out.push(
          new Paragraph({
            children: runs(p.content || []),
            bullet: { level: 0 },
            spacing: { after: 60 },
          })
        );
      }
    }
  } else if (node.type === 'orderedList') {
    let i = 1;
    for (const li of node.content || []) {
      for (const p of li.content || []) {
        out.push(
          new Paragraph({
            children: [new TextRun({ text: `${i++}. `, bold: true }), ...runs(p.content || [])],
            spacing: { after: 60 },
          })
        );
      }
    }
  } else if (node.type === 'taskList') {
    for (const li of node.content || []) {
      const checked = li.attrs?.checked ? '[x] ' : '[ ] ';
      for (const p of li.content || []) {
        out.push(
          new Paragraph({
            children: [new TextRun({ text: checked }), ...runs(p.content || [])],
            spacing: { after: 60 },
          })
        );
      }
    }
  } else if (node.type === 'blockquote') {
    for (const p of node.content || []) {
      if (p.type === 'paragraph') {
        out.push(
          new Paragraph({
            children: runs(p.content || []),
            indent: { left: 400 },
            spacing: { after: 100 },
          })
        );
      }
    }
  } else if (node.type === 'table') {
    const rows = (node.content || []).map((tr: any) =>
      new DTableRow({
        children: (tr.content || []).map((tc: any) =>
          new DTableCell({
            children: (tc.content || [])
              .filter((p: any) => p.type === 'paragraph')
              .map((p: any) => new Paragraph({ children: runs(p.content || []) })),
          })
        ),
      })
    );
    if (rows.length > 0) {
      out.push(new DTable({ rows, width: { size: 100, type: WidthType.PERCENTAGE } }));
    }
  } else if (node.type === 'horizontalRule') {
    out.push(new Paragraph({ text: '———', spacing: { before: 100, after: 100 } }));
  } else if (node.type === 'hardBreak') {
    out.push(new TextRun({ break: 1 }));
  } else if (node.type === 'pageBreak') {
    out.push(new Paragraph({ children: [new TextRun({ break: 1, text: '' })] }));
  } else if (node.type === 'caption') {
    const target = node.attrs?.uid ? ac.captionMap.get(node.attrs.uid) : undefined;
    const label = target ? captionLabel(target.kind, target.num) : (node.attrs?.kind === 'table' ? 'Table' : 'Figure');
    out.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 60, after: 160 },
        children: [
          new TextRun({ text: `${label}${node.attrs?.text ? ': ' : ''}`, bold: true, size: 20 }),
          new TextRun({ text: node.attrs?.text || '', size: 20, color: '444444' }),
        ],
      })
    );
  } else if (node.type === 'toc') {
    out.push(
      new Paragraph({ text: 'Contents', heading: HeadingLevel.HEADING_1, spacing: { before: 200, after: 120 } })
    );
    for (const h of ac.headings) {
      out.push(
        new Paragraph({
          text: h.text || 'Untitled',
          indent: { left: (h.level - 1) * 360 },
          spacing: { after: 40 },
        })
      );
    }
  }

  return out;
}

function pageSizeToDocx(pageSize: string): { width: number; height: number } {
  switch (pageSize) {
    case 'letter':
      return { width: 12240, height: 15840 };
    case 'legal':
      return { width: 12240, height: 20160 };
    case 'a4':
    default:
      return { width: 11906, height: 16838 };
  }
}

export async function exportDocx(
  title: string,
  editorJson: any,
  layoutConfig: LayoutConfig,
  _lang: 'en' | 'zh',
  literature: LiteratureNote[] = []
): Promise<Blob> {
  const literatureMap = new Map(literature.map((l) => [l.id, l]));
  const ac = prepareAcademic(editorJson);
  const fnCounter = { n: 0 };
  const children: any[] = [];

  if (title) {
    children.push(
      new Paragraph({
        text: title,
        heading: HeadingLevel.TITLE,
        spacing: { after: 200 },
      })
    );
  }

  for (const node of editorJson?.content || []) {
    children.push(...convertNode(node, literatureMap, ac, fnCounter));
  }

  // Real Word footnotes (rendered at the bottom of each page)
  const footnotes: Record<number, { children: Paragraph[] }> = {};
  ac.footnotes.forEach((text, i) => {
    footnotes[i + 1] = {
      children: [new Paragraph({ children: [new TextRun({ text: text || '', size: 18 })] })],
    };
  });

  const size = pageSizeToDocx(layoutConfig.pageSize);
  const isLandscape = layoutConfig.orientation === 'landscape';

  const doc = new Document({
    footnotes,
    sections: [
      {
        properties: {
          page: {
            size: {
              width: isLandscape ? size.height : size.width,
              height: isLandscape ? size.width : size.height,
              orientation: isLandscape ? 'landscape' : 'portrait',
            },
            margin: {
              top: layoutConfig.marginTop,
              bottom: layoutConfig.marginBottom,
              left: layoutConfig.marginLeft,
              right: layoutConfig.marginRight,
            },
            pageNumbers: {
              formatType: NumberFormat.DECIMAL,
            },
          },
          column: {
            space: 708,
            count: layoutConfig.columns,
            separate: layoutConfig.columns > 1,
          },
          type: SectionType.CONTINUOUS,
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({ text: title || 'LabSpindle Document', size: 20, color: '666666' }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({ children: [PageNumber.CURRENT], size: 20, color: '666666' }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  return await Packer.toBlob(doc);
}
