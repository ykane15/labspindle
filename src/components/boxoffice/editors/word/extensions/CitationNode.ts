// =====================================================================
// BoxOffice Word Editor — TipTap Citation Node
// =====================================================================

import { Node, mergeAttributes } from '@tiptap/core';
import { formatInTextCitation, formatBibliography } from '../citation/formatCitation';
import type { LiteratureNote } from '@/types';

export function getOrderedCitationIds(doc: any): number[] {
  const ids: number[] = [];
  const walk = (node: any) => {
    if (node.type === 'citation' && node.attrs?.literatureId != null) {
      if (!ids.includes(node.attrs.literatureId)) {
        ids.push(node.attrs.literatureId);
      }
    }
    if (node.content) node.content.forEach(walk);
  };
  walk(doc);
  return ids;
}

export interface CitationOptions {
  getLiterature?: (id: number) => LiteratureNote | undefined;
  getCitationIndex?: (literatureId: number) => number | undefined;
}

export interface CitationAttributes {
  literatureId: number | null;
  style: string;
  index?: number;
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    citation: {
      addCitation: (literatureId: number, style?: string, index?: number) => ReturnType;
      refreshCitations: (style?: string) => ReturnType;
      generateReferences: (style?: string) => ReturnType;
    };
  }
}

export const CitationNode = Node.create<CitationOptions>({
  name: 'citation',

  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,

  addOptions() {
    return {
      getLiterature: () => undefined,
      getCitationIndex: () => undefined,
    };
  },

  addAttributes() {
    return {
      literatureId: {
        default: null,
        parseHTML: (element) => {
          const raw = element.getAttribute('data-literature-id');
          return raw ? parseInt(raw, 10) : null;
        },
        renderHTML: (attributes) => {
          if (attributes.literatureId == null) return {};
          return { 'data-literature-id': String(attributes.literatureId) };
        },
      },
      style: {
        default: 'apa',
        parseHTML: (element) => element.getAttribute('data-style') || 'apa',
        renderHTML: (attributes) => {
          return { 'data-style': attributes.style || 'apa' };
        },
      },
      index: {
        default: null,
        parseHTML: (element) => {
          const raw = element.getAttribute('data-index');
          return raw ? parseInt(raw, 10) : null;
        },
        renderHTML: (attributes) => {
          if (attributes.index == null) return {};
          return { 'data-index': String(attributes.index) };
        },
      },
    };
  },

  parseHTML() {
    return [{ tag: 'span.citation' }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const literatureId = node.attrs.literatureId as number | null;
    const style = (node.attrs.style as string) || 'apa';
    let index: number | undefined = node.attrs.index != null ? Number(node.attrs.index) : undefined;
    if (index === undefined && literatureId != null) {
      const computed = this.options.getCitationIndex?.(literatureId);
      if (computed != null) index = computed;
    }
    let text = `[${literatureId ?? '?'}]`;
    if (literatureId != null) {
      const lit = this.options.getLiterature?.(literatureId);
      if (lit) {
        text = formatInTextCitation(lit, style, index);
      }
    }
    return ['span', mergeAttributes(HTMLAttributes, { class: 'citation' }), text];
  },

  addCommands() {
    return {
      addCitation:
        (literatureId: number, style = 'apa', index?: number) =>
        ({ chain, editor }) => {
          const attrs: CitationAttributes = { literatureId, style };
          if (index !== undefined) {
            attrs.index = index;
          } else if (style === 'vancouver' || style === 'nature') {
            const ids = getOrderedCitationIds(editor.getJSON());
            if (!ids.includes(literatureId)) ids.push(literatureId);
            attrs.index = ids.indexOf(literatureId) + 1;
          }
          return chain()
            .focus()
            .insertContent({ type: this.name, attrs })
            .run();
        },
      refreshCitations:
        (_style?: string) =>
        ({ editor, commands }) => {
          const doc = editor.getJSON();
          const ids = getOrderedCitationIds(doc);

          // Renumber Vancouver / Nature citations in document order.
          let changed = false;
          const renumber = (node: any): any => {
            if (node.type === 'citation' && node.attrs?.literatureId != null) {
              const idx = ids.indexOf(node.attrs.literatureId);
              const newIndex = idx >= 0 ? idx + 1 : null;
              if (node.attrs.index !== newIndex) {
                changed = true;
                return { ...node, attrs: { ...node.attrs, index: newIndex } };
              }
            }
            if (node.content) {
              const newContent = node.content.map(renumber);
              if (newContent.some((n: any, i: number) => n !== node.content[i])) {
                return { ...node, content: newContent };
              }
            }
            return node;
          };
          const newDoc = renumber(doc);
          if (changed) {
            return commands.setContent(newDoc);
          }
          return true;
        },
      generateReferences:
        (style = 'apa') =>
        ({ editor, commands, chain }) => {
          commands.refreshCitations(style);
          const ids = getOrderedCitationIds(editor.getJSON());

          const getLiterature = editor.extensionManager.extensions.find(
            (ext) => ext.name === 'citation'
          )?.options.getLiterature as (id: number) => LiteratureNote | undefined;

          const headingText = style === 'mla' ? 'Works Cited' : 'References';
          const referenceParas = ids
            .map((id, i) => {
              const lit = getLiterature?.(id);
              if (!lit) return null;
              const text = `${style === 'vancouver' || style === 'nature' ? `${i + 1}. ` : ''}${formatBibliography(lit, style)}`;
              return {
                type: 'paragraph',
                attrs: { textAlign: 'left' },
                content: [{ type: 'text', text }],
              };
            })
            .filter(Boolean);

          if (referenceParas.length === 0) return true;

          const newNodes = [
            { type: 'horizontalRule' },
            {
              type: 'heading',
              attrs: { level: 1 },
              content: [{ type: 'text', text: headingText }],
            },
            ...referenceParas,
          ];

          return chain().focus('end').insertContent(newNodes).run();
        },
    };
  },
});
