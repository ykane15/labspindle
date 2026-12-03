// =====================================================================
// Reusable AI Assist side panel for editors (M9).
// Streams AI response into a side panel.
// =====================================================================

import { useState, useEffect, useRef } from 'react';
import { X, Loader2, Brain } from 'lucide-react';
import { getActiveAIProvider } from '@/lib/ai/storage';
import { getProvider, type ChatMessage } from '@/lib/ai/providers';

interface Props {
  lang: 'en' | 'zh';
  prompt: string;
  onClose: () => void;
}

export function AIAssistPanel({ lang, prompt, onClose }: Props) {
  const [response, setResponse] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!prompt) return;
    const provider = getActiveAIProvider();
    if (!provider) {
      setError(lang === 'zh' ? '请先在设置中配置 AI 提供商' : 'Please configure an AI provider in Settings first');
      return;
    }

    const p = getProvider(provider.provider);
    if (!p) {
      setError(lang === 'zh' ? '未知的 AI 提供商' : 'Unknown AI provider');
      return;
    }

    setLoading(true);
    setError(null);
    setResponse('');

    const messages: ChatMessage[] = [{ role: 'user', content: prompt }];

    (async () => {
      try {
        const stream = p.streamChat(messages, {
          apiKey: provider.api_key,
          baseUrl: provider.base_url,
          model: provider.model,
          mode: provider.mode,
        });

        let full = '';
        for await (const chunk of stream) {
          if (chunk.done) break;
          full += chunk.content;
          setResponse(full);
        }
      } catch (err: any) {
        setError(err?.message || String(err));
      } finally {
        setLoading(false);
      }
    })();

    return () => {
      abortRef.current?.abort();
    };
  }, [prompt, lang]);

  return (
    <div className="w-80 border-l border-[var(--border-color)] bg-[var(--bg-card)] flex flex-col shrink-0">
      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-color)]">
        <div className="flex items-center gap-2">
          <Brain className="w-4 h-4 text-spindle-600" />
          <h4 className="text-sm font-semibold text-ink-900">{lang === 'zh' ? 'AI 助手' : 'AI Assist'}</h4>
        </div>
        <button onClick={onClose} className="text-ink-400 hover:text-ink-600 p-1">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        {loading && (
          <div className="flex items-center gap-2 text-sm text-ink-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            {lang === 'zh' ? '思考中...' : 'Thinking...'}
          </div>
        )}
        {error && (
          <div className="text-sm text-[var(--danger)] bg-[var(--danger-soft)] rounded-lg p-3">
            {error}
          </div>
        )}
        {response && (
          <div className="text-sm text-ink-900 whitespace-pre-wrap leading-relaxed">
            {response}
          </div>
        )}
      </div>
    </div>
  );
}
