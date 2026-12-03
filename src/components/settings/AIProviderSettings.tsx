// =====================================================================
// AI Provider management UI for Settings (M7).
// Lists providers from SQLite, allows add/edit/delete/test.
// =====================================================================

import { useState, useEffect } from 'react';
import { Brain, Plus, Trash2, Eye, EyeOff, CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import {
  listAIProviders,
  addAIProvider,
  updateAIProvider,
  deleteAIProvider,
  type AIProviderRow,
} from '@/lib/ai/storage';
import { getProvider, listProviders } from '@/lib/ai/providers';

interface Props {
  lang: 'en' | 'zh';
}

const PROVIDER_INFO: Record<string, { name: string; nameZh: string; defaultBaseUrl: string; models: string[] }> = {
  kimi: {
    name: 'Kimi (Moonshot)',
    nameZh: 'Kimi (月之暗面)',
    defaultBaseUrl: 'https://api.moonshot.cn/v1',
    models: ['kimi-k3', 'kimi-k2.6', 'kimi-k2.6-flash'],
  },
  deepseek: {
    name: 'DeepSeek',
    nameZh: 'DeepSeek',
    defaultBaseUrl: 'https://api.deepseek.com/v1',
    models: ['deepseek-chat', 'deepseek-reasoner', 'deepseek-coder'],
  },
};

export function AIProviderSettings({ lang }: Props) {
  const [providers, setProviders] = useState<AIProviderRow[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  // Form state
  const [provider, setProvider] = useState('kimi');
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [baseUrl, setBaseUrl] = useState(PROVIDER_INFO.kimi.defaultBaseUrl);
  const [model, setModel] = useState(PROVIDER_INFO.kimi.models[0]);
  const [mode, setMode] = useState<'chat' | 'work'>('chat');
  const [testing, setTesting] = useState(false);

  const refresh = () => {
    setProviders(listAIProviders());
  };

  useEffect(() => {
    refresh();
  }, []);

  const showNotice = (type: 'success' | 'error', msg: string) => {
    setNotice({ type, msg });
    setTimeout(() => setNotice(null), 5000);
  };

  const resetForm = () => {
    setProvider('kimi');
    setApiKey('');
    setBaseUrl(PROVIDER_INFO.kimi.defaultBaseUrl);
    setModel(PROVIDER_INFO.kimi.models[0]);
    setMode('chat');
    setEditingId(null);
    setShowForm(false);
  };

  const startEdit = (p: AIProviderRow) => {
    setEditingId(p.id);
    setProvider(p.provider);
    setApiKey(p.api_key);
    setBaseUrl(p.base_url);
    setModel(p.model);
    setMode(p.mode);
    setShowForm(true);
  };

  const handleProviderChange = (p: string) => {
    setProvider(p);
    const info = PROVIDER_INFO[p];
    if (info) {
      setBaseUrl(info.defaultBaseUrl);
      setModel(info.models[0]);
    }
  };

  const handleSave = () => {
    if (!apiKey.trim()) {
      showNotice('error', lang === 'zh' ? '请输入 API Key' : 'Please enter an API Key');
      return;
    }

    if (editingId) {
      updateAIProvider(editingId, {
        provider,
        api_key: apiKey,
        base_url: baseUrl,
        model,
        mode,
      });
      showNotice('success', lang === 'zh' ? '已更新提供商' : 'Provider updated');
    } else {
      addAIProvider({
        provider,
        api_key: apiKey,
        base_url: baseUrl,
        model,
        mode,
        is_active: true,
      });
      showNotice('success', lang === 'zh' ? '已添加提供商' : 'Provider added');
    }
    resetForm();
    refresh();
  };

  const handleDelete = (id: number) => {
    if (!confirm(lang === 'zh' ? '确定删除此提供商？' : 'Delete this provider?')) return;
    deleteAIProvider(id);
    showNotice('success', lang === 'zh' ? '已删除' : 'Deleted');
    refresh();
  };

  const handleTest = async () => {
    const p = getProvider(provider);
    if (!p) return;
    setTesting(true);
    const result = await p.testConnection({ apiKey, baseUrl, model, mode });
    setTesting(false);
    if (result.ok) {
      showNotice('success', lang === 'zh' ? '连接成功' : 'Connection successful');
    } else {
      showNotice('error', (lang === 'zh' ? '连接失败: ' : 'Connection failed: ') + (result.error || ''));
    }
  };

  const handleToggleActive = (p: AIProviderRow) => {
    updateAIProvider(p.id, { is_active: !p.is_active });
    refresh();
  };

  const availableProviders = listProviders();

  return (
    <div className="space-y-4">
      {notice && (
        <div className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm ${
          notice.type === 'success'
            ? 'bg-[var(--success-soft)] text-[var(--success)]'
            : 'bg-[var(--danger-soft)] text-[var(--danger)]'
        }`}>
          {notice.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
          {notice.msg}
        </div>
      )}

      {/* Provider list */}
      {providers.length === 0 && !showForm && (
        <p className="text-sm text-ink-500">
          {lang === 'zh' ? '尚未配置 AI 提供商。添加一个以启用 AI 助手。' : 'No AI providers configured. Add one to enable the AI assistant.'}
        </p>
      )}

      {providers.map((p) => (
        <div key={p.id} className="flex items-center justify-between bg-[var(--bg-elevated)] rounded-lg px-4 py-3 border border-[var(--border-color)]">
          <div className="flex items-center gap-3">
            <Brain className="w-5 h-5 text-spindle-600" />
            <div>
              <p className="text-sm font-semibold text-ink-900">
                {PROVIDER_INFO[p.provider]?.[lang === 'zh' ? 'nameZh' : 'name'] || p.provider}
              </p>
              <p className="text-xs text-ink-500">{p.model} · {p.mode === 'work' ? (lang === 'zh' ? '工作模式' : 'Work') : (lang === 'zh' ? '聊天模式' : 'Chat')}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className={`flex items-center gap-1.5 text-xs ${p.is_active ? 'text-[var(--success)]' : 'text-ink-400'}`}>
              <span className={`w-2 h-2 rounded-full ${p.is_active ? 'bg-[var(--success)]' : 'bg-ink-300'}`} />
              {p.is_active ? (lang === 'zh' ? '已启用' : 'Enabled') : (lang === 'zh' ? '已停用' : 'Disabled')}
            </span>
            <button
              onClick={() => handleToggleActive(p)}
              className={`text-xs px-2 py-1 rounded border border-[var(--border-color)] ${p.is_active ? 'text-ink-500 hover:bg-[var(--bg-page)]' : 'bg-[var(--primary-soft)] text-[var(--primary)]'}`}
              title={p.is_active
                ? (lang === 'zh' ? '停用后所有 AI 功能将隐藏' : 'Disabling hides all AI features')
                : (lang === 'zh' ? '启用此提供商以恢复 AI 功能' : 'Enable to restore AI features')}
            >
              {p.is_active ? (lang === 'zh' ? '停用' : 'Disable') : (lang === 'zh' ? '启用' : 'Enable')}
            </button>
            <button onClick={() => startEdit(p)} className="btn-ghost text-xs py-1 px-2">
              {lang === 'zh' ? '编辑' : 'Edit'}
            </button>
            <button onClick={() => handleDelete(p.id)} className="btn-ghost text-xs py-1 px-2 text-[var(--danger)]">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ))}

      {/* Add/Edit form */}
      {showForm ? (
        <div className="bg-[var(--bg-elevated)] rounded-lg p-4 border border-[var(--border-color)] space-y-3">
          <h4 className="text-sm font-semibold text-ink-900">
            {editingId ? (lang === 'zh' ? '编辑提供商' : 'Edit Provider') : (lang === 'zh' ? '添加提供商' : 'Add Provider')}
          </h4>

          <div>
            <label className="label">{lang === 'zh' ? '提供商' : 'Provider'}</label>
            <select className="select" value={provider} onChange={(e) => handleProviderChange(e.target.value)}>
              {availableProviders.map((p) => (
                <option key={p} value={p}>{PROVIDER_INFO[p]?.[lang === 'zh' ? 'nameZh' : 'name'] || p}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">API Key</label>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                className="input pr-10"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={provider === 'kimi' ? 'sk-...' : 'sk-...'}
              />
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-600"
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label className="label">{lang === 'zh' ? '基础 URL' : 'Base URL'}</label>
            <input className="input" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} />
          </div>

          <div>
            <label className="label">{lang === 'zh' ? '模型' : 'Model'}</label>
            <input
              className="input"
              list="ai-model-presets"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder={lang === 'zh' ? '选择预设或输入任意模型名' : 'Pick a preset or type any model name'}
            />
            <datalist id="ai-model-presets">
              {(PROVIDER_INFO[provider]?.models || []).map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="label">{lang === 'zh' ? '模式' : 'Mode'}</label>
            <div className="flex rounded-md border border-[var(--border-color)] overflow-hidden w-fit">
              <button
                onClick={() => setMode('chat')}
                className={`px-3 py-1.5 text-xs ${mode === 'chat' ? 'bg-spindle-100 text-spindle-700' : 'hover:bg-ink-100 text-ink-500'}`}
              >
                {lang === 'zh' ? '聊天' : 'Chat'}
              </button>
              <button
                onClick={() => setMode('work')}
                className={`px-3 py-1.5 text-xs ${mode === 'work' ? 'bg-spindle-100 text-spindle-700' : 'hover:bg-ink-100 text-ink-500'}`}
              >
                {lang === 'zh' ? '工作' : 'Work'}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <button onClick={handleTest} disabled={testing} className="btn-secondary text-xs py-1.5 px-3">
              {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
              {lang === 'zh' ? '测试连接' : 'Test Connection'}
            </button>
            <button onClick={handleSave} className="btn-primary text-xs py-1.5 px-3">
              {editingId ? (lang === 'zh' ? '保存' : 'Save') : (lang === 'zh' ? '添加' : 'Add')}
            </button>
            <button onClick={resetForm} className="btn-ghost text-xs py-1.5 px-3">
              {lang === 'zh' ? '取消' : 'Cancel'}
            </button>
          </div>
        </div>
      ) : (
        <button onClick={() => setShowForm(true)} className="btn-secondary text-xs py-2 px-3">
          <Plus className="w-3.5 h-3.5" />
          {lang === 'zh' ? '添加提供商' : 'Add Provider'}
        </button>
      )}
    </div>
  );
}
