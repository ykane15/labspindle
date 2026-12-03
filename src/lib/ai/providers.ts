// =====================================================================
// AI Provider abstraction for LabSpindle.
// Supports Kimi (Moonshot) and DeepSeek via OpenAI-compatible APIs.
// =====================================================================

import { isTauri } from '../tauri';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
  /** Data-URL images attached to a user message (vision input). */
  images?: string[];
}

export interface StreamChunk {
  content: string;
  done: boolean;
}

export interface ProviderConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
  mode: 'chat' | 'work';
  /** Kimi only: let the model search the web via the $web_search builtin tool. */
  webSearch?: boolean;
  /** Abort in-flight requests (the chat Stop button). */
  signal?: AbortSignal;
}

export interface Provider {
  name: string;
  streamChat(messages: ChatMessage[], config: ProviderConfig): AsyncGenerator<StreamChunk>;
  testConnection(config: ProviderConfig): Promise<{ ok: boolean; error?: string }>;
  listModels(): string[];
}

const KIMI_MODELS = ['kimi-k3', 'kimi-k2.6', 'kimi-k2.6-flash'];
const DEEPSEEK_MODELS = ['deepseek-chat', 'deepseek-reasoner', 'deepseek-coder'];

const KIMI_BASE_URL = 'https://api.moonshot.cn/v1';

/**
 * Fetch for the standalone search endpoint. `api.moonshot.cn/v1/tools/search`
 * has NO CORS support (its OPTIONS preflight answers 403 "The API you are
 * accessing is not open"), so the webview's own fetch can never reach it —
 * the preflight fails before the request is sent. Inside Tauri we therefore
 * route through the HTTP plugin (native Rust request, no CORS; the
 * capability already allows https://**). In a plain browser (dev harness)
 * we fall back to window.fetch, which will fail gracefully into the
 * "search unavailable" context block.
 */
async function searchFetch(url: string, init: RequestInit): Promise<Response> {
  if (isTauri()) {
    const { fetch: tauriFetch } = await import('@tauri-apps/plugin-http');
    return tauriFetch(url, init) as unknown as Promise<Response>;
  }
  return fetch(url, init);
}

/**
 * Chat with live web grounding. Moonshot retired the `$web_search` builtin
 * (Oct 2026, rejected on /chat/completions) and `/v1/tools/search` was never
 * opened on this platform (404). The working standalone endpoints are
 * `POST /v1/tools/search_pro` (readable results: title/url/snippet/chunks)
 * and `POST /v1/tools/fetch` (URL → page markdown). We run one search for
 * the user's latest question (plus the attached paper title, if any), and
 * when the question contains a URL (e.g. a DOI link) we also fetch that
 * page — either one may fail without sinking the other. Both are injected
 * as context, then a normal completion is streamed.
 */
async function* kimiWebSearchChat(
  messages: ChatMessage[],
  config: ProviderConfig
): AsyncGenerator<StreamChunk> {
  const baseUrl = (config.baseUrl || KIMI_BASE_URL).replace(/\/$/, '');

  // Build the search query from the last real user question
  let query = '';
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.role === 'user' && !m.content.startsWith('[Paper attached:')) {
      query = m.content;
      break;
    }
  }
  if (!query) query = messages[messages.length - 1]?.content || '';
  const paperMsg = messages.find((m) => m.role === 'user' && m.content.startsWith('[Paper attached:'));
  if (paperMsg) {
    const title = paperMsg.content.slice('[Paper attached:'.length, paperMsg.content.indexOf(']')).trim();
    if (title) query = `${title} — ${query}`;
  }
  query = query.slice(0, 300);

  // Image-only message: nothing to search for — answer from the image.
  if (!query.trim()) {
    const note: ChatMessage = {
      role: 'system',
      content: 'The user sent image(s) without a text question. Answer from the image content; live web search was skipped.',
    };
    yield* streamOpenAICompatible([note, ...messages], config, KIMI_BASE_URL);
    return;
  }

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${config.apiKey}`,
  };

  const searchJob = (async (): Promise<string> => {
    const response = await searchFetch(`${baseUrl}/tools/search_pro`, {
      method: 'POST',
      headers,
      signal: config.signal,
      body: JSON.stringify({ text_query: query, limit: 5 }),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    const results: any[] = data?.search_results || [];
    if (results.length === 0) return `Web search for "${query}" returned no results.`;
    return (
      `Live web search results for "${query}":\n` +
      results
        .map((r, i) => {
          const chunk = Array.isArray(r.chunks) && r.chunks[0]?.text ? `\n   ${r.chunks[0].text}` : '';
          return `${i + 1}. ${r.title} (${r.url})${r.date ? ` — ${r.date}` : ''}\n   ${r.snippet || ''}${chunk}`;
        })
        .join('\n')
    );
  })();

  // If the question contains a URL (DOI link, article page…), fetch the
  // page content itself — often the actual full text.
  const urlMatch = query.match(/https?:\/\/[^\s)\]]+/);
  const fetchJob = urlMatch
    ? (async (): Promise<string> => {
        const response = await searchFetch(`${baseUrl}/tools/fetch`, {
          method: 'POST',
          headers,
          signal: config.signal,
          body: JSON.stringify({ url: urlMatch[0] }),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        const md: string = data?.markdown || '';
        if (!md.trim()) throw new Error('empty page');
        return `Content fetched from ${urlMatch[0]}:\n${md.slice(0, 4000)}`;
      })()
    : null;

  const jobs: Promise<string>[] = fetchJob ? [searchJob, fetchJob] : [searchJob];
  const settled = await Promise.allSettled(jobs);
  const parts = settled.filter((s): s is PromiseFulfilledResult<string> => s.status === 'fulfilled').map((s) => s.value);

  let contextBlock: string;
  if (parts.length === 0) {
    const first = settled[0];
    const reason = first.status === 'rejected' ? (first.reason?.message || first.reason) : 'unknown';
    contextBlock = `Live web search failed (${reason}). Answer from your own knowledge and mention that live search was unavailable.`;
  } else {
    contextBlock = parts.join('\n\n') + `\n\nGround your answer in this material where relevant and cite sources by number.`;
  }

  const enriched: ChatMessage[] = [{ role: 'system', content: contextBlock }, ...messages];
  if (config.signal?.aborted) return;
  yield* streamOpenAICompatible(enriched, config, KIMI_BASE_URL);
}

async function* streamOpenAICompatible(
  messages: ChatMessage[],
  config: ProviderConfig,
  defaultBaseUrl: string
): AsyncGenerator<StreamChunk> {
  const baseUrl = config.baseUrl || defaultBaseUrl;
  const url = `${baseUrl.replace(/\/$/, '')}/chat/completions`;

  // Messages carrying images become OpenAI-style content-part arrays
  // (vision input); plain text messages stay plain.
  const apiMessages = messages.map((m) =>
    m.images && m.images.length > 0
      ? {
          role: m.role,
          content: [
            { type: 'text', text: m.content },
            ...m.images.map((u) => ({ type: 'image_url', image_url: { url: u } })),
          ],
        }
      : { role: m.role, content: m.content }
  );

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    signal: config.signal ?? null,
    body: JSON.stringify({
      model: config.model,
      messages: apiMessages,
      stream: true,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`API error ${response.status}: ${text}`);
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error('No response body');

  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed === 'data: [DONE]') continue;
      if (!trimmed.startsWith('data: ')) continue;

      try {
        const json = JSON.parse(trimmed.slice(6));
        const delta = json.choices?.[0]?.delta?.content;
        if (delta) {
          yield { content: delta, done: false };
        }
      } catch {
        // ignore parse errors for incomplete chunks
      }
    }
  }

  yield { content: '', done: true };
}

export class KimiProvider implements Provider {
  name = 'Kimi';

  async *streamChat(messages: ChatMessage[], config: ProviderConfig): AsyncGenerator<StreamChunk> {
    if (!config.webSearch) {
      yield* streamOpenAICompatible(messages, config, 'https://api.moonshot.cn/v1');
      return;
    }
    yield* kimiWebSearchChat(messages, config);
  }

  async testConnection(config: ProviderConfig): Promise<{ ok: boolean; error?: string }> {
    try {
      const baseUrl = config.baseUrl || 'https://api.moonshot.cn/v1';
      const response = await fetch(`${baseUrl.replace(/\/$/, '')}/models`, {
        headers: { Authorization: `Bearer ${config.apiKey}` },
      });
      if (!response.ok) {
        return { ok: false, error: `HTTP ${response.status}` };
      }
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || String(err) };
    }
  }

  listModels(): string[] {
    return KIMI_MODELS;
  }
}

export class DeepSeekProvider implements Provider {
  name = 'DeepSeek';

  async *streamChat(messages: ChatMessage[], config: ProviderConfig): AsyncGenerator<StreamChunk> {
    yield* streamOpenAICompatible(messages, config, 'https://api.deepseek.com/v1');
  }

  async testConnection(config: ProviderConfig): Promise<{ ok: boolean; error?: string }> {
    try {
      const baseUrl = config.baseUrl || 'https://api.deepseek.com/v1';
      const response = await fetch(`${baseUrl.replace(/\/$/, '')}/models`, {
        headers: { Authorization: `Bearer ${config.apiKey}` },
      });
      if (!response.ok) {
        return { ok: false, error: `HTTP ${response.status}` };
      }
      return { ok: true };
    } catch (err: any) {
      return { ok: false, error: err?.message || String(err) };
    }
  }

  listModels(): string[] {
    return DEEPSEEK_MODELS;
  }
}

export function getProvider(name: string): Provider | null {
  switch (name.toLowerCase()) {
    case 'kimi':
      return new KimiProvider();
    case 'deepseek':
      return new DeepSeekProvider();
    default:
      return null;
  }
}

export function listProviders(): string[] {
  return ['kimi', 'deepseek'];
}
