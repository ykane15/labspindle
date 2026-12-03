// =====================================================================
// Track Changes for the Word editor.
// While enabled:
//   - typed/pasted text is marked as a tracked insertion
//   - deleted text is kept in place as a tracked deletion (struck out)
// Changes can be accepted/rejected one by one or all at once, and the
// cursor can jump between changes. Single-author ("Me").
// =====================================================================

import { Extension, Mark, mergeAttributes } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { ReplaceStep } from '@tiptap/pm/transform';

export const TrackedInsert = Mark.create({
  name: 'trackedInsert',
  addAttributes() {
    return { author: { default: 'Me' }, date: { default: '' } };
  },
  parseHTML() {
    return [{ tag: 'span[data-tracked-ins]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes, { 'data-tracked-ins': 'true', class: 'tracked-ins' }), 0];
  },
});

export const TrackedDelete = Mark.create({
  name: 'trackedDelete',
  addAttributes() {
    return { author: { default: 'Me' }, date: { default: '' } };
  },
  parseHTML() {
    return [{ tag: 'span[data-tracked-del]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes, { 'data-tracked-del': 'true', class: 'tracked-del' }), 0];
  },
});

export interface ChangeRange {
  from: number;
  to: number;
  type: 'ins' | 'del';
}

/** All tracked-change ranges in document order. */
export function collectChanges(doc: any, insType: any, delType: any): ChangeRange[] {
  const ranges: ChangeRange[] = [];
  doc.descendants((node: any, pos: number) => {
    if (!node.isText) return true;
    const hasIns = insType && node.marks.some((m: any) => m.type === insType);
    const hasDel = delType && node.marks.some((m: any) => m.type === delType);
    if (!hasIns && !hasDel) return true;
    const type = hasDel ? 'del' : 'ins';
    const last = ranges[ranges.length - 1];
    if (last && last.type === type && last.to === pos) {
      last.to = pos + node.nodeSize;
    } else {
      ranges.push({ from: pos, to: pos + node.nodeSize, type });
    }
    return true;
  });
  return ranges;
}

const tcKey = new PluginKey('trackChanges');

export const TrackChanges = Extension.create({
  name: 'trackChanges',

  addStorage() {
    return { enabled: false };
  },

  addCommands() {
    return {
      setTrackChanges:
        (on: boolean) =>
        ({ editor }: any) => {
          editor.storage.trackChanges.enabled = on;
          return true;
        },
      acceptChangeAtSelection:
        () =>
        ({ state, tr, dispatch, editor }: any) => {
          const { from, to, empty, head } = state.selection;
          const insT = editor.schema.marks.trackedInsert;
          const delT = editor.schema.marks.trackedDelete;
          const ranges = collectChanges(state.doc, insT, delT).filter((r) =>
            empty ? r.from <= head && head <= r.to : r.from < to && r.to > from
          );
          if (ranges.length === 0) return false;
          if (dispatch) {
            tr.setMeta('tc:internal', true);
            for (const r of [...ranges].reverse()) {
              if (r.type === 'ins') tr.removeMark(r.from, r.to, insT);
              else tr.delete(r.from, r.to);
            }
          }
          return true;
        },
      rejectChangeAtSelection:
        () =>
        ({ state, tr, dispatch, editor }: any) => {
          const { from, to, empty, head } = state.selection;
          const insT = editor.schema.marks.trackedInsert;
          const delT = editor.schema.marks.trackedDelete;
          const ranges = collectChanges(state.doc, insT, delT).filter((r) =>
            empty ? r.from <= head && head <= r.to : r.from < to && r.to > from
          );
          if (ranges.length === 0) return false;
          if (dispatch) {
            tr.setMeta('tc:internal', true);
            for (const r of [...ranges].reverse()) {
              if (r.type === 'ins') tr.delete(r.from, r.to);
              else tr.removeMark(r.from, r.to, delT);
            }
          }
          return true;
        },
      acceptAllChanges:
        () =>
        ({ state, tr, dispatch, editor }: any) => {
          const ranges = collectChanges(state.doc, editor.schema.marks.trackedInsert, editor.schema.marks.trackedDelete);
          if (ranges.length === 0) return false;
          if (dispatch) {
            tr.setMeta('tc:internal', true);
            for (const r of [...ranges].reverse()) {
              if (r.type === 'ins') tr.removeMark(r.from, r.to, editor.schema.marks.trackedInsert);
              else tr.delete(r.from, r.to);
            }
          }
          return true;
        },
      rejectAllChanges:
        () =>
        ({ state, tr, dispatch, editor }: any) => {
          const ranges = collectChanges(state.doc, editor.schema.marks.trackedInsert, editor.schema.marks.trackedDelete);
          if (ranges.length === 0) return false;
          if (dispatch) {
            tr.setMeta('tc:internal', true);
            for (const r of [...ranges].reverse()) {
              if (r.type === 'ins') tr.delete(r.from, r.to);
              else tr.removeMark(r.from, r.to, editor.schema.marks.trackedDelete);
            }
          }
          return true;
        },
      gotoChange:
        (dir: 1 | -1) =>
        ({ state, tr, dispatch, editor }: any) => {
          const ranges = collectChanges(state.doc, editor.schema.marks.trackedInsert, editor.schema.marks.trackedDelete);
          if (ranges.length === 0) return false;
          const head = state.selection.head;
          let target: ChangeRange | undefined;
          if (dir === 1) target = ranges.find((r) => r.from > head) ?? ranges[0];
          else target = [...ranges].reverse().find((r) => r.to < head) ?? ranges[ranges.length - 1];
          if (!target) return false;
          if (dispatch) {
            tr.setSelection((state.selection.constructor as any).create(state.doc, target.from, target.to));
            tr.scrollIntoView();
          }
          return true;
        },
    } as any;
  },

  addProseMirrorPlugins() {
    const storage = this.storage;
    const schema = this.editor.schema;
    return [
      new Plugin({
        key: tcKey,
        appendTransaction: (transactions, oldState, newState) => {
          if (!storage.enabled) return null;
          if (transactions.some((t) => t.getMeta('tc:internal'))) return null;
          const relevant = transactions.filter((t) => t.docChanged);
          if (relevant.length === 0) return null;

          const insT = schema.marks.trackedInsert;
          const delT = schema.marks.trackedDelete;
          const date = new Date().toISOString().slice(0, 10);

          const insMarks: { from: number; to: number }[] = [];
          const delRestores: { at: number; slice: any }[] = [];

          let before = oldState;
          for (const tr of relevant) {
            tr.steps.forEach((step: any, i: number) => {
              if (!(step instanceof ReplaceStep)) return;
              const after = tr.mapping.slice(i + 1);
              const insSize = step.slice.size;
              const delSize = step.to - step.from;
              if (insSize > 0) {
                const from = after.map(step.from, 1);
                insMarks.push({ from, to: from + insSize });
              }
              if (delSize > 0) {
                // Keep deleted text as a tracked deletion — unless the user is
                // removing their own freshly-inserted (tracked) text.
                const oldSlice = before.doc.slice(step.from, step.to);
                const wasTrackedIns =
                  step.from < step.to && before.doc.rangeHasMark(step.from, step.to, insT);
                if (!wasTrackedIns && oldSlice.size > 0) {
                  delRestores.push({ at: after.map(step.from, 1), slice: oldSlice });
                }
              }
            });
            before = before.apply(tr);
          }

          if (insMarks.length === 0 && delRestores.length === 0) return null;

          const out = newState.tr;
          out.setMeta('tc:internal', true);
          // Re-insert deletions from the end backwards so positions stay valid.
          for (const d of [...delRestores].sort((a, b) => b.at - a.at)) {
            const safeAt = Math.min(d.at, out.doc.content.size);
            out.insert(safeAt, d.slice.content);
            out.addMark(safeAt, safeAt + d.slice.size, delT.create({ author: 'Me', date }));
          }
          for (const m of [...insMarks].sort((a, b) => b.from - a.from)) {
            const to = Math.min(m.to, out.doc.content.size);
            if (m.from < to) out.addMark(m.from, to, insT.create({ author: 'Me', date }));
          }
          return out;
        },
      }),
    ];
  },
});

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    trackChanges: {
      setTrackChanges: (on: boolean) => ReturnType;
      acceptChangeAtSelection: () => ReturnType;
      rejectChangeAtSelection: () => ReturnType;
      acceptAllChanges: () => ReturnType;
      rejectAllChanges: () => ReturnType;
      gotoChange: (dir: 1 | -1) => ReturnType;
    };
  }
}
