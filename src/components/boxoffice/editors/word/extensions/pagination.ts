// =====================================================================
// Visual pagination for the Word editor (print view).
// Measures top-level blocks and inserts non-editable spacer widgets at
// page boundaries, so content flows onto a new "page" as you type —
// blocks never straddle a boundary. Approximates Word/WPS pagination.
// =====================================================================

import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

export interface PaginationConfig {
  enabled: boolean;
  /** Content-area height per page (page height minus top+bottom margins), px. */
  contentHPx: number;
  /** Visual gap between pages, px. */
  gapPx: number;
  /** Negative bleed so the gap spans the full sheet incl. padding, px. */
  bleedLeftPx: number;
  bleedRightPx: number;
}

const DEFAULT_CFG: PaginationConfig = {
  enabled: false,
  contentHPx: 900,
  gapPx: 44,
  bleedLeftPx: 0,
  bleedRightPx: 0,
};

const key = new PluginKey('pagination');

function makeSpacer(height: number, pageNum: number, cfg: PaginationConfig): HTMLElement {
  const div = document.createElement('div');
  div.className = 'page-spacer';
  div.contentEditable = 'false';
  div.style.height = `${height}px`;
  div.style.marginLeft = `-${cfg.bleedLeftPx}px`;
  div.style.marginRight = `-${cfg.bleedRightPx}px`;
  div.style.width = `calc(100% + ${cfg.bleedLeftPx + cfg.bleedRightPx}px)`;
  const band = document.createElement('div');
  band.className = 'page-spacer-band';
  band.style.height = `${cfg.gapPx}px`;
  band.style.marginTop = `${Math.max(0, (height - cfg.gapPx) / 2)}px`;
  const label = document.createElement('span');
  label.className = 'page-spacer-label';
  label.textContent = `Page ${pageNum}`;
  band.appendChild(label);
  div.appendChild(band);
  return div;
}

interface Desired { pos: number; height: number; page: number }

export const Pagination = Extension.create({
  name: 'pagination',

  addProseMirrorPlugins() {
    const measure = (view: any, cfg: PaginationConfig, current: DecorationSet): DecorationSet => {
      if (!cfg.enabled || cfg.contentHPx < 200) return DecorationSet.empty;
      const dom: HTMLElement = view.dom;
      const desired: Desired[] = [];
      let spacerAcc = 0; // height of existing spacers seen so far (to get effective positions)
      let effTopOfPrevEnd = 0;
      const children = Array.from(dom.children) as HTMLElement[];
      for (const el of children) {
        if (el.classList.contains('page-spacer')) {
          spacerAcc += el.offsetHeight;
          continue;
        }
        const effTop = el.offsetTop - spacerAcc;
        const h = el.offsetHeight + (parseFloat(getComputedStyle(el).marginBottom) || 0);
        if (h <= 0) continue;
        const page = Math.floor(effTop / cfg.contentHPx);
        const bottomPage = Math.floor((effTop + h - 1) / cfg.contentHPx);
        if (bottomPage > page) {
          // Block crosses a boundary → push it to the next page with a spacer.
          const spaceLeft = cfg.contentHPx - (effTop - page * cfg.contentHPx);
          const height = Math.max(12, spaceLeft) + cfg.gapPx;
          const pos = view.posAtDOM(el, 0);
          desired.push({ pos, height, page: page + 2 }); // page numbers are 1-based, next page
          spacerAcc += height; // account for the spacer we are about to insert
          effTopOfPrevEnd = effTop + h;
        } else {
          effTopOfPrevEnd = effTop + h;
        }
      }
      void effTopOfPrevEnd;

      // Skip dispatch when nothing changed (prevents update loops).
      const currentSig: string[] = (current.find() as any[])
        .filter((d) => d.spec?.pgSpacer)
        .map((d) => `${d.from}:${d.spec.height}`);
      const desiredSig = desired.map((d) => `${d.pos}:${Math.round(d.height)}`);
      if (currentSig.join('|') === desiredSig.join('|')) return current;

      const decos = desired.map((d) =>
        Decoration.widget(d.pos, () => makeSpacer(d.height, d.page, cfg), {
          side: -1,
          ignoreSelection: true,
          pgSpacer: true,
          height: Math.round(d.height),
          key: `pg-${d.pos}-${Math.round(d.height)}`,
        } as any)
      );
      return DecorationSet.create(view.state.doc, decos);
    };

    return [
      new Plugin({
        key,
        state: {
          init: () => ({ deco: DecorationSet.empty, cfg: DEFAULT_CFG }),
          apply(tr, value) {
            const meta = tr.getMeta(key);
            if (meta?.cfg) {
              return { deco: meta.deco ?? value.deco.map(tr.mapping, tr.doc), cfg: meta.cfg };
            }
            if (meta?.deco) {
              return { deco: meta.deco, cfg: value.cfg };
            }
            return { deco: value.deco.map(tr.mapping, tr.doc), cfg: value.cfg };
          },
        },
        props: {
          decorations(state) {
            return key.getState(state)?.deco;
          },
        },
        view(view) {
          let raf = 0;
          const schedule = () => {
            cancelAnimationFrame(raf);
            raf = requestAnimationFrame(() => {
              const st = key.getState(view.state);
              if (!st) return;
              const next = measure(view, st.cfg, st.deco);
              if (next !== st.deco) {
                const tr = view.state.tr.setMeta(key, { deco: next });
                tr.setMeta('addToHistory', false);
                tr.setMeta('tc:internal', true);
                view.dispatch(tr);
              }
            });
          };
          schedule();
          return {
            update(_v, prevState) {
              const st = key.getState(view.state);
              const prev = key.getState(prevState);
              if (prevState.doc !== view.state.doc || prev?.cfg !== st?.cfg) schedule();
            },
            destroy() {
              cancelAnimationFrame(raf);
            },
          };
        },
      }),
    ];
  },

  addCommands() {
    return {
      setPaginationConfig:
        (cfg: Partial<PaginationConfig>) =>
        ({ tr, dispatch }: any) => {
          if (dispatch) {
            tr.setMeta(key, { cfg: { ...DEFAULT_CFG, ...cfg } });
            tr.setMeta('addToHistory', false);
            tr.setMeta('tc:internal', true);
          }
          return true;
        },
    } as any;
  },
});

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    pagination: {
      setPaginationConfig: (cfg: Partial<PaginationConfig>) => ReturnType;
    };
  }
}
