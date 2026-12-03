// =====================================================================
// AI Chat interface (M8, redesigned).
// LLM-product-style layout: conversation sidebar, full-width assistant
// answers with copy/regenerate actions, paper-context attachment chip,
// web-search toggle, non-destructive prompt reuse.
// =====================================================================

import { useState, useEffect, useRef, useCallback, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Brain, Send, Plus, Trash2, Loader2, User, Bot, Globe, Pencil,
  Copy, Check, RefreshCw, FileText, X, PanelLeftClose, PanelLeftOpen,
  ChevronDown, ChevronUp, Square, Paperclip,
} from 'lucide-react';
import {
  listAIConversations,
  addAIConversation,
  updateAIConversation,
  deleteAIConversation,
  getAIConversation,
  getActiveAIProvider,
  listAIProviders,
  type AIConversationRow,
} from '@/lib/ai/storage';
import { getProvider, type ChatMessage } from '@/lib/ai/providers';
import { extractFileText } from '@/lib/ai/fileText';
import { openExternal, saveFile } from '@/lib/tauri';

interface Props {
  lang: 'en' | 'zh';
}

/** Content handed over from any LabSpindle section ("Ask AI" buttons). */
interface PaperCtx {
  title: string;
  meta: string;
  text: string;
  usedPdf: boolean;
  /** What kind of content this is — controls chip/card labels. */
  kind?: 'paper' | 'document' | 'project' | 'meeting';
}

/** Marker prefixes for stored messages that carry attached content. */
const PAPER_MARKER = '[Paper attached:';
const CONTEXT_MARKER = '[Attached:';

function isAttachmentMessage(content: string): boolean {
  return content.startsWith(PAPER_MARKER) || content.startsWith(CONTEXT_MARKER);
}

function attachmentTitle(content: string): string {
  const marker = content.startsWith(PAPER_MARKER) ? PAPER_MARKER : CONTEXT_MARKER;
  return content.slice(marker.length, content.indexOf(']')).trim();
}

/** Max images per message — keeps requests and the localStorage-backed DB sane. */
const MAX_IMAGES = 4;

/**
 * Downscale an image blob to a data URL (max 1024px, JPEG 0.85) so pasted
 * screenshots don't bloat the conversation stored in SQLite. Small images
 * pass through untouched (keeps PNG transparency, avoids re-encoding).
 */
function imageToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const MAX = 1024;
      const scale = Math.min(1, MAX / Math.max(img.width, img.height));
      if (scale === 1 && blob.size < 300 * 1024) {
        const r = new FileReader();
        r.onload = () => resolve(r.result as string);
        r.onerror = reject;
        r.readAsDataURL(blob);
        return;
      }
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = reject;
    img.src = url;
  });
}

/**
 * Config-derived identity anchor. For any OpenAI-compatible API the model
 * name and endpoint host are the only identity facts the client can know
 * for certain, so the anchor states exactly those — no hardcoded brand
 * that could lie when the user repoints Base URL at a different vendor.
 */
function buildIdentityAnchor(baseUrl: string, model: string): string {
  let host = baseUrl;
  try {
    host = new URL(baseUrl).host;
  } catch {
    // not a parseable URL — keep the raw string
  }
  return (
    `You are "${model}", an AI assistant served via the API endpoint ${host} ` +
    `(model: "${model}"). When asked who you are or which model or API is in use, ` +
    `answer from these facts. Do not claim to be any other AI assistant or model.`
  );
}

// ---------------------------------------------------------------------
// Minimal markdown renderer for assistant messages: headings, bold,
// italic, inline code, links, images, bullet/numbered lists, fenced
// code blocks, tables, paragraphs. No raw HTML.
// ---------------------------------------------------------------------
function renderInlineMd(s: string, keyBase: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const re = /!\[([^\]]*)\]\(([^)\s]+)\)|\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|\*(\S(?:[^*\n]*\S)?)\*|`([^`]+)`/;
  let rest = s;
  let k = 0;
  while (rest.length > 0) {
    const m = rest.match(re);
    if (!m || m.index === undefined) {
      parts.push(rest);
      break;
    }
    if (m.index > 0) parts.push(rest.slice(0, m.index));
    if (m[1] !== undefined) {
      parts.push(
        <img key={`${keyBase}-i${k++}`} src={m[2]} alt={m[1]} className="max-w-full rounded-md my-1" />
      );
    } else if (m[3] !== undefined) {
      const url = m[4];
      parts.push(
        <a
          key={`${keyBase}-a${k++}`}
          href={url}
          onClick={(e) => { e.preventDefault(); openExternal(url); }}
          className="text-[var(--primary)] underline underline-offset-2"
        >
          {m[3]}
        </a>
      );
    } else if (m[5] !== undefined) {
      parts.push(<strong key={`${keyBase}-b${k++}`}>{m[5]}</strong>);
    } else if (m[6] !== undefined) {
      parts.push(<em key={`${keyBase}-e${k++}`}>{m[6]}</em>);
    } else {
      parts.push(
        <code key={`${keyBase}-c${k++}`} className="px-1 py-0.5 rounded bg-[var(--bg-page)] text-[0.85em] font-mono">
          {m[7]}
        </code>
      );
    }
    rest = rest.slice(m.index + m[0].length);
  }
  return parts;
}

function splitTableRow(line: string): string[] {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
}

/** Separator row like `|---|:--:|---:|` → per-column alignment, or null if it isn't one. */
function tableAligns(line: string): ('left' | 'center' | 'right' | undefined)[] | null {
  const t = line.trim();
  if (!t.startsWith('|') || !t.includes('-')) return null;
  const cells = splitTableRow(t);
  if (cells.length === 0) return null;
  const aligns: ('left' | 'center' | 'right' | undefined)[] = [];
  for (const c of cells) {
    if (!/^:?-{2,}:?$/.test(c)) return null;
    aligns.push(c.startsWith(':') && c.endsWith(':') ? 'center' : c.endsWith(':') ? 'right' : c.startsWith(':') ? 'left' : undefined);
  }
  return aligns;
}

function MarkdownLite({ text, lang = 'en' }: { text: string; lang?: 'en' | 'zh' }) {
  const lines = text.split('\n');
  const blocks: ReactNode[] = [];
  let listItems: string[] = [];
  let listOrdered = false;
  let key = 0;

  const flushList = () => {
    if (listItems.length === 0) return;
    const items = listItems.map((it, i) => <li key={i}>{renderInlineMd(it, `li${key}-${i}`)}</li>);
    blocks.push(
      listOrdered ? (
        <ol key={key++} className="list-decimal pl-5 space-y-1">{items}</ol>
      ) : (
        <ul key={key++} className="list-disc pl-5 space-y-1">{items}</ul>
      )
    );
    listItems = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trimEnd();

    // Fenced code block (```svg renders as a savable figure)
    if (line.trim().startsWith('```')) {
      flushList();
      const fenceLang = line.trim().slice(3).trim().toLowerCase();
      const buf: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        buf.push(lines[i]);
        i++;
      }
      if (fenceLang === 'svg') {
        const svgText = buf.join('\n');
        // Rendered via <img> data URL: scripts inside SVG never execute.
        // White canvas is intentional — figures are content (like PDF pages).
        const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;
        blocks.push(
          <div key={key++} className="my-1">
            <img src={dataUrl} alt="generated figure" className="max-w-full rounded-md border border-[var(--border-color)] bg-white" />
            <button
              onClick={() => saveFile('figure.svg', new Blob([svgText], { type: 'image/svg+xml' }), [{ name: 'SVG', extensions: ['svg'] }])}
              className="mt-1 text-[11px] px-2 py-1 rounded border border-[var(--border-color)] text-ink-500 hover:bg-[var(--bg-elevated)]"
            >
              {lang === 'zh' ? '保存 SVG' : 'Save SVG'}
            </button>
          </div>
        );
      } else {
        blocks.push(
          <pre key={key++} className="bg-[var(--bg-page)] border border-[var(--border-color)] rounded-md p-3 my-1 overflow-x-auto text-xs font-mono leading-relaxed">
            <code>{buf.join('\n')}</code>
          </pre>
        );
      }
      continue;
    }

    // Table: a `| … |` row immediately followed by a `|---|` separator
    if (line.trim().startsWith('|') && i + 1 < lines.length) {
      const aligns = tableAligns(lines[i + 1]);
      if (aligns) {
        flushList();
        const header = splitTableRow(line);
        const rows: string[][] = [];
        i += 2;
        while (i < lines.length && lines[i].trim().startsWith('|')) {
          rows.push(splitTableRow(lines[i]));
          i++;
        }
        i--; // step back onto the last consumed line; the loop re-increments
        const tk = key++;
        blocks.push(
          <div key={tk} className="overflow-x-auto my-1">
            <table className="border-collapse text-sm">
              <thead>
                <tr>
                  {header.map((h, j) => (
                    <th key={j} style={{ textAlign: aligns[j] }} className="border border-[var(--border-color)] bg-[var(--bg-elevated)] px-3 py-1.5 font-semibold">
                      {renderInlineMd(h, `th${tk}-${j}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, ri) => (
                  <tr key={ri}>
                    {r.map((c, ci) => (
                      <td key={ci} style={{ textAlign: aligns[ci] }} className="border border-[var(--border-color)] px-3 py-1.5 align-top">
                        {renderInlineMd(c, `td${tk}-${ri}-${ci}`)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        continue;
      }
    }

    const heading = line.match(/^(#{1,4})\s+(.*)$/);
    const bullet = line.match(/^\s*[-*•]\s+(.*)$/);
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/);

    if (bullet || numbered) {
      const ordered = !!numbered;
      if (listItems.length > 0 && ordered !== listOrdered) flushList();
      listOrdered = ordered;
      listItems.push((bullet?.[1] ?? numbered?.[1]) as string);
      continue;
    }
    flushList();

    if (heading) {
      const level = heading[1].length;
      const cls =
        level === 1
          ? 'text-lg font-bold mt-3 mb-1'
          : level === 2
            ? 'text-base font-bold mt-3 mb-1'
            : 'text-sm font-bold mt-2 mb-0.5';
      blocks.push(
        <div key={key++} className={cls}>{renderInlineMd(heading[2], `h${key}`)}</div>
      );
    } else if (line.trim() === '') {
      blocks.push(<div key={key++} className="h-2" />);
    } else {
      blocks.push(<p key={key++} className="leading-relaxed">{renderInlineMd(line, `p${key}`)}</p>);
    }
  }
  flushList();
  return <div className="space-y-1">{blocks}</div>;
}

export function AIChat({ lang }: Props) {
  const location = useLocation();
  const navigate = useNavigate();
  const [conversations, setConversations] = useState<AIConversationRow[]>([]);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [webSearch, setWebSearchState] = useState(() => localStorage.getItem('labspindle_ai_websearch') === '1');
  const [pendingImages, setPendingImages] = useState<string[]>([]);
  const [attaching, setAttaching] = useState(false);
  const docInputRef = useRef<HTMLInputElement>(null);
  /** Aborts the in-flight request when the user hits Stop. */
  const abortRef = useRef<AbortController | null>(null);
  const [paperCtx, setPaperCtx] = useState<PaperCtx | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(() => localStorage.getItem('labspindle_ai_sidebar') !== '0');
  const [expandedPrompts, setExpandedPrompts] = useState<Set<number>>(new Set());
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // Conversation id created by the current send — its messages are already
  // in state, so the loader effect must not overwrite them mid-stream.
  const justCreatedRef = useRef<number | null>(null);

  const activeProvider = getActiveAIProvider();
  const isKimi = activeProvider?.provider === 'kimi';

  // Persisted so a relaunch doesn't silently disable search (the toggle
  // resetting to off was the root cause of "search does nothing" reports).
  const setWebSearch = (on: boolean) => {
    setWebSearchState(on);
    localStorage.setItem('labspindle_ai_websearch', on ? '1' : '0');
  };

  /** Downscale and queue pasted/picked images (max MAX_IMAGES per message). */
  const addImageBlobs = async (blobs: Blob[]) => {
    const room = MAX_IMAGES - pendingImages.length;
    const urls: string[] = [];
    for (const b of blobs.slice(0, Math.max(0, room))) {
      try {
        urls.push(await imageToDataUrl(b));
      } catch {
        // unreadable image — skip
      }
    }
    if (urls.length > 0) setPendingImages((prev) => [...prev, ...urls].slice(0, MAX_IMAGES));
  };

  /** Attach picked files: images queue as vision input, docs become context. */
  const handleAttachPick = async (files: File[]) => {
    const images = files.filter((f) => f.type.startsWith('image/'));
    const docs = files.filter((f) => !f.type.startsWith('image/'));
    if (images.length) await addImageBlobs(images);
    if (docs.length === 0) return;
    setAttaching(true);
    setError(null);
    try {
      // One context chip exists — the last document picked wins.
      const extracted = await extractFileText(docs[docs.length - 1]);
      setPaperCtx({
        title: extracted.title,
        meta: extracted.meta,
        text: extracted.text,
        usedPdf: true,
        kind: 'document',
      });
    } catch (err: any) {
      setError(err?.message || String(err));
    } finally {
      setAttaching(false);
    }
  };

  const refreshConversations = useCallback(() => {
    setConversations(listAIConversations());
  }, []);

  useEffect(() => {
    refreshConversations();
  }, [refreshConversations]);

  // Handle hand-over from any section: attach the content as context only —
  // no auto-generated prompt; the user asks their own question.
  useEffect(() => {
    const state = location.state as any;
    const incoming = state?.attach ?? state?.paper;
    if (incoming && typeof incoming === 'object') {
      const p = incoming as PaperCtx;
      setPaperCtx(p);
      if (p.kind === 'paper' && !p.usedPdf) setWebSearch(true);
      setTimeout(() => inputRef.current?.focus(), 100);
      window.history.replaceState({}, document.title);
    } else if (state?.prefill && typeof state.prefill === 'string') {
      // Legacy path (older callers)
      setInput(state.prefill);
      if (state.webSearch) setWebSearch(true);
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  useEffect(() => {
    if (activeId) {
      if (justCreatedRef.current === activeId) {
        justCreatedRef.current = null;
        return;
      }
      const conv = getAIConversation(activeId);
      setMessages(conv?.messages || []);
    } else {
      setMessages([]);
    }
  }, [activeId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const createConversation = () => {
    if (!activeProvider) {
      setError(lang === 'zh' ? '请先在设置中配置 AI 提供商' : 'Please configure an AI provider in Settings first');
      return;
    }
    const id = addAIConversation({
      provider_id: activeProvider.id,
      title: lang === 'zh' ? '新对话' : 'New Chat',
      messages: [],
    });
    refreshConversations();
    setActiveId(id);
  };

  const removeConversation = (id: number) => {
    if (!confirm(lang === 'zh' ? '删除此对话？' : 'Delete this conversation?')) return;
    deleteAIConversation(id);
    if (activeId === id) {
      setActiveId(null);
      setMessages([]);
    }
    refreshConversations();
  };

  /** Stream one assistant answer for `baseMessages` and persist the result. */
  const runStream = async (convId: number, baseMessages: ChatMessage[]) => {
    const provider = getProvider(activeProvider!.provider)!;
    setStreaming(true);
    setError(null);
    setMessages([...baseMessages, { role: 'assistant', content: '' }]);
    abortRef.current = new AbortController();

    // Request-scoped identity anchor (NOT persisted): without it the model
    // improvises its identity from training data and may claim to be
    // Claude/ChatGPT. Derived from the actual request config — for ANY
    // OpenAI-compatible API the model name + endpoint host are the only
    // ground truth the client has, so a repointed Base URL is never
    // mislabeled by a hardcoded brand.
    const requestMessages: ChatMessage[] = [
      { role: 'system', content: buildIdentityAnchor(activeProvider!.base_url, activeProvider!.model) },
      ...baseMessages,
    ];

    let fullContent = '';
    try {
      const stream = provider.streamChat(requestMessages, {
        apiKey: activeProvider!.api_key,
        baseUrl: activeProvider!.base_url,
        model: activeProvider!.model,
        mode: activeProvider!.mode,
        webSearch: webSearch && isKimi,
        signal: abortRef.current.signal,
      });

      for await (const chunk of stream) {
        if (chunk.done) break;
        fullContent += chunk.content;
        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = { role: 'assistant', content: fullContent };
          return updated;
        });
      }

      const finalMessages: ChatMessage[] = [...baseMessages, { role: 'assistant', content: fullContent }];
      const firstUser = baseMessages.find((m) => m.role === 'user' && !isAttachmentMessage(m.content));
      updateAIConversation(convId, {
        messages: finalMessages,
        title: (firstUser?.content || (lang === 'zh' ? '新对话' : 'New Chat')).slice(0, 50),
      });
      setMessages(finalMessages);
      refreshConversations();
    } catch (err: any) {
      if (abortRef.current?.signal.aborted || err?.name === 'AbortError') {
        // User hit Stop: keep whatever was streamed and persist it with a
        // marker, so a long partial answer is never lost.
        if (fullContent) {
          const stopped: ChatMessage[] = [
            ...baseMessages,
            { role: 'assistant', content: `${fullContent}\n\n*(${lang === 'zh' ? '已停止' : 'stopped'})*` },
          ];
          updateAIConversation(convId, { messages: stopped });
          setMessages(stopped);
          refreshConversations();
        } else {
          setMessages(baseMessages);
        }
      } else {
        setError(err?.message || String(err));
        setMessages(baseMessages);
      }
    } finally {
      abortRef.current = null;
      setStreaming(false);
    }
  };

  const sendMessage = async () => {
    if ((!input.trim() && pendingImages.length === 0) || streaming) return;
    if (!activeProvider) {
      setError(lang === 'zh' ? '请先在设置中配置 AI 提供商' : 'Please configure an AI provider in Settings first');
      return;
    }
    if (!getProvider(activeProvider.provider)) {
      setError(lang === 'zh' ? '未知的 AI 提供商' : 'Unknown AI provider');
      return;
    }

    // Attach context (if any) as its own stored message so the AI —
    // and future follow-ups in this conversation — keep the full content.
    const base: ChatMessage[] = [...messages];
    if (paperCtx) {
      const marker = (paperCtx.kind ?? 'paper') === 'paper' ? PAPER_MARKER : CONTEXT_MARKER;
      base.push({
        role: 'user',
        content: `${marker} ${paperCtx.title}]\n${paperCtx.meta}\n\n${paperCtx.text}`,
      });
    }
    base.push({
      role: 'user',
      content: input.trim(),
      ...(pendingImages.length > 0 ? { images: pendingImages } : {}),
    });

    let convId = activeId;
    if (!convId) {
      convId = addAIConversation({
        provider_id: activeProvider.id,
        title: input.trim().slice(0, 50) || (lang === 'zh' ? '图片提问' : 'Image question'),
        messages: base,
      });
      justCreatedRef.current = convId;
      setActiveId(convId);
    } else {
      updateAIConversation(convId, { messages: base });
    }
    refreshConversations();

    setInput('');
    setPendingImages([]);
    setPaperCtx(null);
    await runStream(convId, base);
  };

  /** Re-ask: drop the last assistant answer and stream a fresh one. */
  const regenerate = async () => {
    if (streaming || !activeId) return;
    let base = [...messages];
    if (base.length > 0 && base[base.length - 1].role === 'assistant') {
      base = base.slice(0, -1);
    }
    if (base.length === 0) return;
    updateAIConversation(activeId, { messages: base });
    await runStream(activeId, base);
  };

  /**
   * Non-destructive "edit": copy the most recent user prompt back into the
   * input box. Nothing is deleted from the conversation.
   */
  const reuseLastPrompt = () => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (m.role === 'user' && !isAttachmentMessage(m.content)) {
        setInput(m.content);
        inputRef.current?.focus();
        return;
      }
    }
  };

  const copyMessage = async (content: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 2000);
    } catch {
      // clipboard unavailable — ignore
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const toggleSidebar = () => {
    setSidebarOpen((v) => {
      localStorage.setItem('labspindle_ai_sidebar', v ? '0' : '1');
      return !v;
    });
  };

  const togglePrompt = (i: number) => {
    setExpandedPrompts((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  /** Prompts longer than this collapse to a few lines with a Show-more toggle. */
  const LONG_PROMPT = 300;

  if (!activeProvider) {
    const hasInactive = listAIProviders().length > 0;
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-center">
        <Brain className="w-12 h-12 text-ink-300 mb-4" />
        <h3 className="text-lg font-semibold text-ink-900 mb-2">
          {hasInactive
            ? (lang === 'zh' ? 'AI 提供商已停用' : 'AI Provider Disabled')
            : (lang === 'zh' ? 'AI 助手未配置' : 'AI Assistant Not Configured')}
        </h3>
        <p className="text-sm text-ink-500 mb-4">
          {hasInactive
            ? (lang === 'zh'
              ? '您的 AI 提供商当前处于停用状态。前往 设置 → AI 助手 点击“启用”即可恢复所有 AI 功能。'
              : 'Your AI provider is currently disabled. Go to Settings → AI Assistant and click "Enable" to restore all AI features.')
            : (lang === 'zh'
              ? '请前往 设置 → AI 助手 添加并启用一个 AI 提供商。'
              : 'Please go to Settings → AI Assistant to add and activate an AI provider.')}
        </p>
        <button onClick={() => navigate('/settings')} className="btn-primary text-xs py-2 px-4">
          {lang === 'zh' ? '前往设置' : 'Go to Settings'}
        </button>
      </div>
    );
  }

  const suggestions = lang === 'zh'
    ? ['总结这篇文献的研究方法和结论', '帮我起草实验方案的大纲', '解释一个统计学概念']
    : ['Summarize a paper’s methods and conclusions', 'Draft an outline for my experiment', 'Explain a statistics concept'];

  return (
    <div className="flex h-full">
      {/* Conversation sidebar — collapsible */}
      {sidebarOpen ? (
        <div className="w-64 border-r border-[var(--border-color)] flex flex-col bg-[var(--bg-card)] shrink-0">
          <div className="p-3 border-b border-[var(--border-color)] flex items-center justify-between">
            <h3 className="text-sm font-semibold text-ink-900">{lang === 'zh' ? '对话' : 'Chats'}</h3>
            <div className="flex items-center gap-1">
              <button onClick={createConversation} className="btn-ghost p-1" title={lang === 'zh' ? '新对话' : 'New Chat'}>
                <Plus className="w-4 h-4" />
              </button>
              <button onClick={toggleSidebar} className="btn-ghost p-1" title={lang === 'zh' ? '收起对话列表' : 'Hide chat list'}>
                <PanelLeftClose className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {conversations.map((c) => (
              <div
                key={c.id}
                className={`group flex items-center justify-between rounded-lg text-sm ${
                  activeId === c.id
                    ? 'bg-[var(--primary-soft)] text-[var(--primary)]'
                    : 'hover:bg-[var(--bg-elevated)] text-ink-700'
                }`}
              >
                <button
                  onClick={() => setActiveId(c.id)}
                  className="flex-1 min-w-0 truncate text-left px-3 py-2"
                >
                  {c.title || (lang === 'zh' ? '未命名' : 'Untitled')}
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); removeConversation(c.id); }}
                  className="opacity-0 group-hover:opacity-100 p-0.5 mr-2 text-ink-400 hover:text-[var(--danger)]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
            {conversations.length === 0 && (
              <p className="text-xs text-ink-400 text-center py-4">{lang === 'zh' ? '暂无对话' : 'No conversations yet'}</p>
            )}
          </div>
        </div>
      ) : (
        <div className="w-11 border-r border-[var(--border-color)] flex flex-col items-center bg-[var(--bg-card)] shrink-0 py-2 gap-1">
          <button onClick={toggleSidebar} className="btn-ghost p-1.5" title={lang === 'zh' ? '展开对话列表' : 'Show chat list'}>
            <PanelLeftOpen className="w-4 h-4" />
          </button>
          <button onClick={createConversation} className="btn-ghost p-1.5" title={lang === 'zh' ? '新对话' : 'New Chat'}>
            <Plus className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Chat area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <div className="px-4 py-3 border-b border-[var(--border-color)] flex items-center justify-between bg-[var(--bg-card)]">
          <div className="flex items-center gap-2">
            <Brain className="w-5 h-5 text-spindle-600" />
            <span className="text-sm font-semibold text-ink-900">
              {activeProvider.model} · {activeProvider.mode === 'work' ? (lang === 'zh' ? '工作' : 'Work') : (lang === 'zh' ? '聊天' : 'Chat')}
            </span>
            {webSearch && isKimi && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--primary-soft)] text-[var(--primary)] font-medium">
                {lang === 'zh' ? '联网' : 'WEB'}
              </span>
            )}
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center px-8">
              <Bot className="w-12 h-12 text-ink-300 mb-4" />
              <p className="text-base font-semibold text-ink-900 mb-1">
                {lang === 'zh' ? '有什么可以帮您？' : 'How can I help?'}
              </p>
              <p className="text-sm text-ink-500 mb-6">
                {lang === 'zh' ? '输入问题，或从文献页附加论文后提问' : 'Type a question, or attach a paper from Literature'}
              </p>
              <div className="flex flex-wrap justify-center gap-2 max-w-lg">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    onClick={() => { setInput(s); inputRef.current?.focus(); }}
                    className="px-3 py-1.5 rounded-full border border-[var(--border-color)] text-xs text-ink-600 hover:bg-[var(--bg-elevated)] transition-colors"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto w-full px-4 py-6 space-y-6">
              {messages.map((m, i) => {
                // Attached-content carrier message → compact card
                if (m.role === 'user' && isAttachmentMessage(m.content)) {
                  const title = attachmentTitle(m.content);
                  return (
                    <div key={i} className="flex justify-start">
                      <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] text-xs text-ink-600 max-w-md">
                        <FileText className="w-4 h-4 shrink-0 text-[var(--primary)]" />
                        <span className="truncate">
                          {lang === 'zh' ? '已附加：' : 'Attached: '}
                          <span className="font-medium">{title}</span>
                        </span>
                      </div>
                    </div>
                  );
                }

                if (m.role === 'user') {
                  const isLong = m.content.length > LONG_PROMPT;
                  const expanded = expandedPrompts.has(i);
                  return (
                    <div key={i} className="flex gap-3 justify-end">
                      <div className="max-w-[75%] rounded-2xl rounded-br-md px-4 py-2.5 text-sm bg-[var(--primary)] text-white">
                        {m.images && m.images.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mb-1.5">
                            {m.images.map((u, j) => (
                              <img key={j} src={u} alt="" className="max-h-40 max-w-[220px] rounded-lg" />
                            ))}
                          </div>
                        )}
                        {m.content && (
                          <div className={`whitespace-pre-wrap ${isLong && !expanded ? 'line-clamp-4' : ''}`}>
                            {m.content}
                          </div>
                        )}
                        {isLong && (
                          <button
                            onClick={() => togglePrompt(i)}
                            className="mt-1 flex items-center gap-1 text-[11px] font-medium text-white/75 hover:text-white transition-colors"
                          >
                            {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                            {expanded
                              ? (lang === 'zh' ? '收起' : 'Show less')
                              : (lang === 'zh' ? '展开全文' : 'Show more')}
                          </button>
                        )}
                      </div>
                      <div className="w-8 h-8 rounded-full bg-[var(--bg-elevated)] flex items-center justify-center shrink-0">
                        <User className="w-4 h-4 text-ink-600" />
                      </div>
                    </div>
                  );
                }

                // Assistant: full-width answer with action bar
                const isLast = i === messages.length - 1;
                return (
                  <div key={i} className="flex gap-3 justify-start group">
                    <div className="w-8 h-8 rounded-full bg-[var(--primary-soft)] flex items-center justify-center shrink-0">
                      <Bot className="w-4 h-4 text-[var(--primary)]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm text-ink-900">
                        <MarkdownLite text={m.content} lang={lang} />
                        {streaming && isLast && (
                          <span className="inline-block w-2 h-4 bg-[var(--primary)] ml-1 animate-pulse" />
                        )}
                      </div>
                      {m.content && !(streaming && isLast) && (
                        <div className="flex items-center gap-1 mt-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() => copyMessage(m.content, i)}
                            className="p-1.5 rounded-md text-ink-400 hover:text-ink-700 hover:bg-[var(--bg-elevated)]"
                            title={lang === 'zh' ? '复制' : 'Copy'}
                          >
                            {copiedIdx === i ? <Check className="w-3.5 h-3.5 text-[var(--success)]" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                          {isLast && (
                            <button
                              onClick={regenerate}
                              className="p-1.5 rounded-md text-ink-400 hover:text-ink-700 hover:bg-[var(--bg-elevated)]"
                              title={lang === 'zh' ? '重新生成' : 'Regenerate'}
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Error */}
        {error && (
          <div className="px-4 py-2 bg-[var(--danger-soft)] text-[var(--danger)] text-sm border-t border-[var(--danger)]">
            {error}
          </div>
        )}

        {/* Attached content chip */}
        {paperCtx && (
          <div className="px-4 pt-3 bg-[var(--bg-card)]">
            <div className="max-w-3xl mx-auto flex items-center gap-2 px-3 py-2 rounded-lg border border-[var(--primary)] bg-[var(--primary-soft)] text-xs text-[var(--primary)]">
              <FileText className="w-4 h-4 shrink-0" />
              <span className="truncate flex-1">
                {paperCtx.kind === 'document'
                  ? (lang === 'zh' ? '已附加文档：' : 'Document attached: ')
                  : paperCtx.kind === 'project'
                    ? (lang === 'zh' ? '已附加项目：' : 'Project attached: ')
                    : paperCtx.kind === 'meeting'
                      ? (lang === 'zh' ? '已附加会议：' : 'Meeting attached: ')
                      : paperCtx.usedPdf
                        ? (lang === 'zh' ? '已附加论文全文（PDF）：' : 'Full paper attached (PDF): ')
                        : (lang === 'zh' ? '已附加论文信息（将联网搜索）：' : 'Paper info attached (will search the web): ')}
                <span className="font-semibold">{paperCtx.title}</span>
              </span>
              <button
                onClick={() => setPaperCtx(null)}
                className="p-0.5 rounded hover:bg-[var(--bg-elevated)]"
                title={lang === 'zh' ? '移除' : 'Remove'}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Input — pinned below the scroll area, never compressed */}
        <div className="p-4 border-t border-[var(--border-color)] bg-[var(--bg-card)] shrink-0">
          {/* Pending image attachments */}
          {pendingImages.length > 0 && (
            <div className="max-w-3xl mx-auto flex gap-2 mb-2 flex-wrap">
              {pendingImages.map((u, idx) => (
                <div key={idx} className="relative">
                  <img src={u} alt="" className="h-16 w-16 object-cover rounded-md border border-[var(--border-color)]" />
                  <button
                    onClick={() => setPendingImages((prev) => prev.filter((_, j) => j !== idx))}
                    className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[var(--danger)] text-white flex items-center justify-center"
                    title={lang === 'zh' ? '移除图片' : 'Remove image'}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="max-w-3xl mx-auto flex items-end gap-2">
            {isKimi && (
              <button
                onClick={() => setWebSearch(!webSearch)}
                className={`p-2.5 rounded-full transition-colors ${
                  webSearch
                    ? 'bg-[var(--primary-soft)] text-[var(--primary)]'
                    : 'text-ink-400 hover:bg-[var(--bg-elevated)]'
                }`}
                title={webSearch
                  ? (lang === 'zh' ? '联网搜索已开启' : 'Web search on')
                  : (lang === 'zh' ? '开启联网搜索' : 'Enable web search')}
              >
                <Globe className="w-4 h-4" />
              </button>
            )}
            <input
              ref={docInputRef}
              type="file"
              accept=".pdf,.docx,.pptx,.xlsx,.xls,.csv,.txt,.md,.markdown,.py,.json,.tex,image/*"
              multiple
              className="hidden"
              data-testid="ai-doc-input"
              onChange={(e) => {
                const files = Array.from(e.target.files || []);
                e.target.value = '';
                if (files.length) handleAttachPick(files);
              }}
            />
            <button
              onClick={() => docInputRef.current?.click()}
              disabled={attaching || pendingImages.length >= MAX_IMAGES}
              className="p-2.5 rounded-full text-ink-400 hover:bg-[var(--bg-elevated)] disabled:opacity-40 transition-colors"
              title={lang === 'zh' ? '添加文件或图片' : 'Attach file or image'}
            >
              {attaching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Paperclip className="w-4 h-4" />}
            </button>
            <button
              onClick={reuseLastPrompt}
              disabled={streaming || !messages.some((m) => m.role === 'user' && !isAttachmentMessage(m.content))}
              className="p-2.5 rounded-full text-ink-400 hover:bg-[var(--bg-elevated)] disabled:opacity-40 transition-colors"
              title={lang === 'zh' ? '把上一条提问放回输入框（不删除记录）' : 'Copy last prompt back to the input (keeps history)'}
            >
              <Pencil className="w-4 h-4" />
            </button>
            <textarea
              ref={inputRef}
              className="flex-1 textarea min-h-[44px] max-h-[160px] resize-none"
              placeholder={
                paperCtx
                  ? (lang === 'zh' ? '就这篇论文提问… (Enter 发送)' : 'Ask anything about this paper… (Enter to send)')
                  : (lang === 'zh' ? '输入消息… (Enter 发送, Shift+Enter 换行)' : 'Type a message… (Enter to send, Shift+Enter for newline)')
              }
              value={input}
              onChange={(e) => {
                const v = e.target.value;
                setInput(v);
                // A pasted link (DOI, article page) almost always means
                // "look this up" — light the globe up so the send actually
                // grounds the answer. Visible and cancellable before send.
                if (isKimi && !webSearch && /https?:\/\/\S+/.test(v)) setWebSearch(true);
              }}
              onPaste={(e) => {
                const imgs = Array.from(e.clipboardData?.items || [])
                  .filter((it) => it.type.startsWith('image/'))
                  .map((it) => it.getAsFile())
                  .filter((f): f is File => !!f);
                if (imgs.length > 0) {
                  e.preventDefault();
                  addImageBlobs(imgs);
                }
              }}
              onKeyDown={handleKeyDown}
              disabled={streaming}
            />
            {streaming ? (
              <button
                onClick={() => abortRef.current?.abort()}
                className="btn-primary p-2.5 rounded-full"
                title={lang === 'zh' ? '停止生成' : 'Stop generating'}
              >
                <Square className="w-4 h-4" fill="currentColor" />
              </button>
            ) : (
              <button
                onClick={sendMessage}
                disabled={!input.trim() && pendingImages.length === 0}
                className="btn-primary p-2.5 rounded-full disabled:opacity-50"
                title={lang === 'zh' ? '发送' : 'Send'}
              >
                <Send className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
