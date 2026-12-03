// =====================================================================
// Academic nodes for the Word editor:
// - Footnote (inline, auto-numbered, dbl-click to edit)
// - Caption (block, auto-numbered Figure/Table, dbl-click to edit)
// - CrossRef (inline, live "Figure N"/"Table N" pointing at a caption)
// - TOC (block, live table of contents from headings)
// - CommentMark (anchored comment ranges)
// =====================================================================

import { Node, Mark, mergeAttributes } from '@tiptap/core';
import { TextSelection } from '@tiptap/pm/state';

const uid = () => Math.random().toString(36).slice(2, 10);

/** Count nodes of `type` with optional attr match before position `pos`. */
function countBefore(doc: any, pos: number, type: string, attrKind?: string): number {
  let n = 0;
  doc.descendants((node: any, p: number) => {
    if (p >= pos) return false;
    if (node.type.name === type && (!attrKind || node.attrs.kind === attrKind)) n++;
    return true;
  });
  return n;
}

/** Find a caption node by uid; returns its 1-based number within its kind. */
export function findCaptionNumber(doc: any, targetUid: string): { kind: string; num: number } | null {
  let result: { kind: string; num: number } | null = null;
  const counters: Record<string, number> = {};
  doc.descendants((node: any) => {
    if (node.type.name === 'caption') {
      const kind = node.attrs.kind || 'figure';
      counters[kind] = (counters[kind] || 0) + 1;
      if (node.attrs.uid === targetUid) {
        result = { kind, num: counters[kind] };
        return false;
      }
    }
    return true;
  });
  return result;
}

function kindLabel(kind: string, num: number): string {
  return `${kind === 'table' ? 'Table' : 'Figure'} ${num}`;
}

// ---------------------------------------------------------------------
// Footnote — inline superscript number; text stored in attrs.
// ---------------------------------------------------------------------
export const Footnote = Node.create({
  name: 'footnote',
  group: 'inline',
  inline: true,
  atom: true,

  addAttributes() {
    return {
      text: { default: '' },
    };
  },

  parseHTML() {
    return [{ tag: 'sup[data-footnote]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['sup', mergeAttributes(HTMLAttributes, { 'data-footnote': 'true', class: 'footnote-ref' }), ''];
  },

  addNodeView() {
    return ({ node, editor, getPos }) => {
      const dom = document.createElement('sup');
      dom.className = 'footnote-ref';
      dom.setAttribute('data-footnote', 'true');
      const render = () => {
        const pos = typeof getPos === 'function' ? getPos() : 0;
        const n = countBefore(editor.state.doc, pos as number, 'footnote') + 1;
        dom.textContent = String(n);
        dom.title = node.attrs.text || '';
      };
      render();
      dom.addEventListener('dblclick', (e) => {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('word-edit-footnote', { detail: { pos: getPos() } }));
      });
      return { dom, update(updated) { if (updated.type.name !== 'footnote') return false; node = updated; render(); return true; } };
    };
  },

  addCommands() {
    return {
      insertFootnote:
        (text: string) =>
        ({ chain }: any) =>
          chain().insertContent({ type: 'footnote', attrs: { text } }).run(),
    } as any;
  },
});

// ---------------------------------------------------------------------
// Caption — block with auto-numbered Figure/Table label.
// ---------------------------------------------------------------------
export const Caption = Node.create({
  name: 'caption',
  group: 'block',
  atom: true,

  addAttributes() {
    return {
      kind: { default: 'figure' },
      text: { default: '' },
      uid: { default: '' },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-caption]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-caption': 'true', class: 'caption-block' }), ''];
  },

  addNodeView() {
    return ({ node, editor, getPos }) => {
      const dom = document.createElement('div');
      dom.className = 'caption-block';
      dom.setAttribute('data-caption', 'true');
      const label = document.createElement('span');
      label.className = 'caption-label';
      const body = document.createElement('span');
      dom.append(label, body);
      const render = () => {
        const pos = typeof getPos === 'function' ? getPos() : 0;
        const n = countBefore(editor.state.doc, pos as number, 'caption', node.attrs.kind) + 1;
        label.textContent = kindLabel(node.attrs.kind, n) + (node.attrs.text ? ': ' : '');
        body.textContent = node.attrs.text || (node.attrs.kind === 'table' ? 'Table caption' : 'Figure caption');
        dom.classList.toggle('caption-empty', !node.attrs.text);
      };
      render();
      dom.addEventListener('dblclick', (e) => {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent('word-edit-caption', { detail: { pos: getPos() } }));
      });
      return { dom, update(updated) { if (updated.type.name !== 'caption') return false; node = updated; render(); return true; } };
    };
  },

  addCommands() {
    return {
      insertCaption:
        (kind: 'figure' | 'table', text: string) =>
        ({ chain }: any) =>
          chain()
            .insertContent({ type: 'caption', attrs: { kind, text, uid: uid() } })
            .run(),
    } as any;
  },
});

// ---------------------------------------------------------------------
// CrossRef — inline live reference to a caption by uid.
// ---------------------------------------------------------------------
export const CrossRef = Node.create({
  name: 'crossRef',
  group: 'inline',
  inline: true,
  atom: true,

  addAttributes() {
    return {
      uid: { default: '' },
      kind: { default: 'figure' },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-crossref]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes, { 'data-crossref': 'true', class: 'crossref' }), ''];
  },

  addNodeView() {
    return ({ node, editor }) => {
      const dom = document.createElement('span');
      dom.className = 'crossref';
      dom.setAttribute('data-crossref', 'true');
      const render = () => {
        const found = findCaptionNumber(editor.state.doc, node.attrs.uid);
        dom.textContent = found ? kindLabel(found.kind, found.num) : '??';
        dom.classList.toggle('crossref-broken', !found);
      };
      render();
      return { dom, update(updated) { if (updated.type.name !== 'crossRef') return false; node = updated; render(); return true; } };
    };
  },

  addCommands() {
    return {
      insertCrossRef:
        (targetUid: string, kind: string) =>
        ({ chain }: any) =>
          chain().insertContent({ type: 'crossRef', attrs: { uid: targetUid, kind } }).run(),
    } as any;
  },
});

// ---------------------------------------------------------------------
// TOC — live table of contents built from document headings.
// ---------------------------------------------------------------------
export const TOC = Node.create({
  name: 'toc',
  group: 'block',
  atom: true,

  parseHTML() {
    return [{ tag: 'div[data-toc]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-toc': 'true', class: 'toc-block' }), ''];
  },

  addNodeView() {
    return ({ editor }) => {
      const dom = document.createElement('div');
      dom.className = 'toc-block';
      dom.setAttribute('data-toc', 'true');
      const render = () => {
        dom.innerHTML = '';
        const title = document.createElement('div');
        title.className = 'toc-title';
        title.textContent = 'Contents';
        dom.appendChild(title);
        let count = 0;
        editor.state.doc.descendants((node: any, pos: number) => {
          if (node.type.name !== 'heading') return true;
          count++;
          const level = node.attrs.level || 1;
          const text = node.textContent || 'Untitled';
          const item = document.createElement('div');
          item.className = 'toc-item';
          item.style.paddingLeft = `${(level - 1) * 16}px`;
          item.textContent = text;
          item.addEventListener('click', () => {
            const sel = TextSelection.create(editor.state.doc, pos + 1);
            editor.view.dispatch(editor.state.tr.setSelection(sel));
            const els = editor.view.dom.querySelectorAll('h1, h2, h3');
            const idx = Array.from(editor.view.dom.querySelectorAll('h1, h2, h3')).findIndex((el) => el.textContent === text);
            (idx >= 0 ? els[idx] : null)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          });
          dom.appendChild(item);
          return true;
        });
        if (count === 0) {
          const empty = document.createElement('div');
          empty.className = 'toc-empty';
          empty.textContent = 'No headings yet — add Heading 1–3 to build the table of contents.';
          dom.appendChild(empty);
        }
      };
      render();
      let raf = 0;
      const onUpdate = () => {
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(render);
      };
      editor.on('update', onUpdate);
      return {
        dom,
        update() { return true; },
        destroy() { editor.off('update', onUpdate); cancelAnimationFrame(raf); },
      };
    };
  },

  addCommands() {
    return {
      insertTOC:
        () =>
        ({ chain }: any) =>
          chain().insertContent({ type: 'toc' }).run(),
    } as any;
  },
});

// ---------------------------------------------------------------------
// CommentMark — anchors a comment to a text range.
// ---------------------------------------------------------------------
export const CommentMark = Mark.create({
  name: 'commentMark',

  addAttributes() {
    return {
      commentId: { default: '' },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-comment-id]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes, { class: 'comment-mark' }), 0];
  },
});

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    academic: {
      insertFootnote: (text: string) => ReturnType;
      insertCaption: (kind: 'figure' | 'table', text: string) => ReturnType;
      insertCrossRef: (uid: string, kind: string) => ReturnType;
      insertTOC: () => ReturnType;
    };
  }
}
