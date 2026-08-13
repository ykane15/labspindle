// =====================================================================
// LabSpindle 3.0 — AI Plugin Architecture
// =====================================================================
// This module provides a pluggable interface for AI providers.
// New providers can be added by implementing the AIProvider interface.

export interface AIProvider {
  id: string;
  name: string;
  isConfigured: () => boolean;
  chat: (messages: AIMessage[], options?: AIRequestOptions) => Promise<AIResponse>;
  stream?: (messages: AIMessage[], options?: AIRequestOptions) => AsyncIterable<AIStreamChunk>;
}

export interface AIMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AIRequestOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
}

export interface AIResponse {
  content: string;
  usage?: { promptTokens: number; completionTokens: number };
}

export interface AIStreamChunk {
  content: string;
  done: boolean;
}

// OpenAI Provider
class OpenAIProvider implements AIProvider {
  id = 'openai';
  name = 'OpenAI';

  isConfigured() {
    const key = localStorage.getItem('labspindle_ai_key_openai');
    return !!key;
  }

  async chat(messages: AIMessage[], options?: AIRequestOptions): Promise<AIResponse> {
    const apiKey = localStorage.getItem('labspindle_ai_key_openai');
    const model = options?.model || 'gpt-4o';
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: options?.temperature ?? 0.7,
        max_tokens: options?.maxTokens,
      }),
    });
    if (!res.ok) throw new Error(`OpenAI API error: ${res.status}`);
    const data = await res.json();
    return {
      content: data.choices[0]?.message?.content || '',
      usage: data.usage,
    };
  }

  async *stream(messages: AIMessage[], options?: AIRequestOptions): AsyncIterable<AIStreamChunk> {
    const apiKey = localStorage.getItem('labspindle_ai_key_openai');
    const model = options?.model || 'gpt-4o';
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: options?.temperature ?? 0.7,
        stream: true,
      }),
    });
    if (!res.ok) throw new Error(`OpenAI API error: ${res.status}`);
    const reader = res.body?.getReader();
    if (!reader) return;
    const decoder = new TextDecoder();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value);
      const lines = chunk.split('\n').filter((l) => l.trim().startsWith('data:'));
      for (const line of lines) {
        const data = line.replace('data:', '').trim();
        if (data === '[DONE]') {
          yield { content: '', done: true };
          return;
        }
        try {
          const parsed = JSON.parse(data);
          const content = parsed.choices?.[0]?.delta?.content || '';
          yield { content, done: false };
        } catch {
          // ignore parse errors
        }
      }
    }
  }
}

// Anthropic Claude Provider
class ClaudeProvider implements AIProvider {
  id = 'claude';
  name = 'Anthropic Claude';

  isConfigured() {
    const key = localStorage.getItem('labspindle_ai_key_claude');
    return !!key;
  }

  async chat(messages: AIMessage[], options?: AIRequestOptions): Promise<AIResponse> {
    const apiKey = localStorage.getItem('labspindle_ai_key_claude');
    const model = options?.model || 'claude-3-sonnet-20240229';
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey || '',
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        messages: messages.filter((m) => m.role !== 'system'),
        system: messages.find((m) => m.role === 'system')?.content,
        max_tokens: options?.maxTokens || 4096,
        temperature: options?.temperature ?? 0.7,
      }),
    });
    if (!res.ok) throw new Error(`Claude API error: ${res.status}`);
    const data = await res.json();
    return { content: data.content?.[0]?.text || '' };
  }
}

// Ollama Provider (Local)
class OllamaProvider implements AIProvider {
  id = 'ollama';
  name = 'Ollama (Local)';

  isConfigured() {
    return true; // Always available, runs locally
  }

  async chat(messages: AIMessage[], options?: AIRequestOptions): Promise<AIResponse> {
    const url = localStorage.getItem('labspindle_ai_ollama_url') || 'http://localhost:11434';
    const model = options?.model || 'llama3.1';
    const res = await fetch(`${url}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages,
        stream: false,
      }),
    });
    if (!res.ok) throw new Error(`Ollama error: ${res.status}`);
    const data = await res.json();
    return { content: data.message?.content || '' };
  }

  async *stream(messages: AIMessage[], options?: AIRequestOptions): AsyncIterable<AIStreamChunk> {
    const url = localStorage.getItem('labspindle_ai_ollama_url') || 'http://localhost:11434';
    const model = options?.model || 'llama3.1';
    const res = await fetch(`${url}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages, stream: true }),
    });
    if (!res.ok) throw new Error(`Ollama error: ${res.status}`);
    const reader = res.body?.getReader();
    if (!reader) return;
    const decoder = new TextDecoder();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const lines = decoder.decode(value).split('\n').filter(Boolean);
      for (const line of lines) {
        try {
          const data = JSON.parse(line);
          yield { content: data.message?.content || '', done: data.done || false };
        } catch {
          // ignore
        }
      }
    }
  }
}

// Registry
const providers: Map<string, AIProvider> = new Map();

export function registerProvider(provider: AIProvider) {
  providers.set(provider.id, provider);
}

export function getProvider(id: string): AIProvider | undefined {
  return providers.get(id);
}

export function getAllProviders(): AIProvider[] {
  return Array.from(providers.values());
}

export function getActiveProvider(): AIProvider | null {
  const id = localStorage.getItem('labspindle_ai_provider') || 'none';
  if (id === 'none') return null;
  return providers.get(id) || null;
}

// Initialize default providers
registerProvider(new OpenAIProvider());
registerProvider(new ClaudeProvider());
registerProvider(new OllamaProvider());

// Prompt templates for academic tasks
export const ACADEMIC_PROMPTS = {
  summarizeAbstract: (text: string) => [
    { role: 'system' as const, content: 'You are a research assistant. Summarize the following academic abstract in 2-3 bullet points. Be concise and capture the key findings.' },
    { role: 'user' as const, content: text },
  ],
  draftProtocol: (topic: string) => [
    { role: 'system' as const, content: 'You are a lab protocol assistant. Draft a step-by-step experimental protocol for the following procedure. Include reagents, equipment, and safety notes.' },
    { role: 'user' as const, content: topic },
  ],
  suggestNextSteps: (projectTitle: string, stage: string, notes: string) => [
    { role: 'system' as const, content: 'You are a research project advisor. Based on the project information below, suggest 3-5 concrete next steps or action items.' },
    { role: 'user' as const, content: `Project: ${projectTitle}\nStage: ${stage}\nNotes: ${notes}` },
  ],
  reviewResponse: (reviewerComment: string) => [
    { role: 'system' as const, content: 'You are an academic writing assistant. Help draft a professional, constructive response to the following reviewer comment.' },
    { role: 'user' as const, content: reviewerComment },
  ],
};
// ==================== Chinese AI Providers ====================

class KimiProvider implements AIProvider {
  id = 'kimi';
  name = 'Kimi (Moonshot)';

  isConfigured() {
    const key = localStorage.getItem('labspindle_ai_key_kimi');
    return !!key;
  }

  async chat(messages: AIMessage[], options?: AIRequestOptions): Promise<AIResponse> {
    const apiKey = localStorage.getItem('labspindle_ai_key_kimi');
    const model = options?.model || 'moonshot-v1-8k';
    const res = await fetch('https://api.moonshot.cn/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: options?.temperature ?? 0.7,
      }),
    });
    if (!res.ok) throw new Error(`Kimi API error: ${res.status}`);
    const data = await res.json();
    return { content: data.choices?.[0]?.message?.content || '' };
  }
}

class TongyiProvider implements AIProvider {
  id = 'tongyi';
  name = 'Tongyi Qianwen';

  isConfigured() {
    const key = localStorage.getItem('labspindle_ai_key_tongyi');
    return !!key;
  }

  async chat(messages: AIMessage[], options?: AIRequestOptions): Promise<AIResponse> {
    const apiKey = localStorage.getItem('labspindle_ai_key_tongyi');
    const model = options?.model || 'qwen-max';
    const res = await fetch('https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        input: { messages: messages.map((m) => ({ role: m.role, content: m.content })) },
        parameters: { temperature: options?.temperature ?? 0.7, max_tokens: options?.maxTokens },
      }),
    });
    if (!res.ok) throw new Error(`Tongyi API error: ${res.status}`);
    const data = await res.json();
    return { content: data.output?.text || '' };
  }
}

class DeepSeekProvider implements AIProvider {
  id = 'deepseek';
  name = 'DeepSeek';

  isConfigured() {
    const key = localStorage.getItem('labspindle_ai_key_deepseek');
    return !!key;
  }

  async chat(messages: AIMessage[], options?: AIRequestOptions): Promise<AIResponse> {
    const apiKey = localStorage.getItem('labspindle_ai_key_deepseek');
    const model = options?.model || 'deepseek-chat';
    const res = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: options?.temperature ?? 0.7,
        max_tokens: options?.maxTokens,
      }),
    });
    if (!res.ok) throw new Error(`DeepSeek API error: ${res.status}`);
    const data = await res.json();
    return { content: data.choices?.[0]?.message?.content || '' };
  }
}

class ZhipuProvider implements AIProvider {
  id = 'zhipu';
  name = 'Zhipu AI (ChatGLM)';

  isConfigured() {
    const key = localStorage.getItem('labspindle_ai_key_zhipu');
    return !!key;
  }

  async chat(messages: AIMessage[], options?: AIRequestOptions): Promise<AIResponse> {
    const apiKey = localStorage.getItem('labspindle_ai_key_zhipu');
    const model = options?.model || 'glm-4';
    const res = await fetch('https://open.bigmodel.cn/api/paas/v4/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: options?.temperature ?? 0.7,
        max_tokens: options?.maxTokens,
      }),
    });
    if (!res.ok) throw new Error(`Zhipu API error: ${res.status}`);
    const data = await res.json();
    return { content: data.choices?.[0]?.message?.content || '' };
  }
}

class ErnieProvider implements AIProvider {
  id = 'ernie';
  name = 'ERNIE Bot (Baidu)';

  isConfigured() {
    const key = localStorage.getItem('labspindle_ai_key_ernie');
    return !!key;
  }

  async chat(messages: AIMessage[], options?: AIRequestOptions): Promise<AIResponse> {
    const apiKey = localStorage.getItem('labspindle_ai_key_ernie');
    const model = options?.model || 'ernie-bot-4';
    const res = await fetch('https://aip.baidubce.com/rpc/2.0/ai_custom/v1/wenxinworkshop/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: options?.temperature ?? 0.7,
      }),
    });
    if (!res.ok) throw new Error(`ERNIE API error: ${res.status}`);
    const data = await res.json();
    return { content: data.result || '' };
  }
}

class SparkProvider implements AIProvider {
  id = 'spark';
  name = 'Spark Desk (iFlytek)';

  isConfigured() {
    const key = localStorage.getItem('labspindle_ai_key_spark');
    return !!key;
  }

  async chat(messages: AIMessage[], options?: AIRequestOptions): Promise<AIResponse> {
    const apiKey = localStorage.getItem('labspindle_ai_key_spark');
    const model = options?.model || 'generalv3.5';
    const res = await fetch('https://spark-api-open.xf-yun.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: options?.temperature ?? 0.7,
      }),
    });
    if (!res.ok) throw new Error(`Spark API error: ${res.status}`);
    const data = await res.json();
    return { content: data.choices?.[0]?.message?.content || '' };
  }
}

registerProvider(new KimiProvider());
registerProvider(new TongyiProvider());
registerProvider(new DeepSeekProvider());
registerProvider(new ZhipuProvider());
registerProvider(new ErnieProvider());
registerProvider(new SparkProvider());
