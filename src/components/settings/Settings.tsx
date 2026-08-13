import { useState } from 'react';
import { useStore } from '@/stores';
import { exportDB, importDB, resetDB } from '@/db';
import { downloadBinary } from '@/lib/utils';
import { Settings as SettingsIcon, Globe, Bell, Database, Brain, CheckCircle2 } from 'lucide-react';

const AI_PROVIDERS = [
  { id: 'none', name: 'Disabled', nameZh: '禁用' },
  { id: 'openai', name: 'OpenAI', nameZh: 'OpenAI' },
  { id: 'claude', name: 'Anthropic Claude', nameZh: 'Claude' },
  { id: 'ollama', name: 'Ollama (Local)', nameZh: 'Ollama (本地)' },
  { id: 'kimi', name: 'Kimi (Moonshot)', nameZh: 'Kimi (月之暗面)' },
  { id: 'tongyi', name: 'Tongyi Qianwen', nameZh: '通义千问' },
  { id: 'deepseek', name: 'DeepSeek', nameZh: 'DeepSeek' },
  { id: 'zhipu', name: 'Zhipu AI (ChatGLM)', nameZh: '智谱 AI' },
  { id: 'ernie', name: 'ERNIE Bot (Baidu)', nameZh: '文心一言' },
  { id: 'spark', name: 'Spark Desk (iFlytek)', nameZh: '星火大模型' },
];

const THEMES = [
  { id: 'light', name: 'Light', nameZh: '浅色' },
  { id: 'dark', name: 'Dark', nameZh: '深色' },
  { id: 'sepia', name: 'Sepia', nameZh: '护眼 sepia' },
  { id: 'midnight', name: 'Midnight', nameZh: '午夜紫' },
  { id: 'forest', name: 'Forest', nameZh: '森林绿' },
];

export function Settings() {
  const settings = useStore((s) => s.settings);
  const updateSettings = useStore((s) => s.updateSettings);
  const lang = settings.language;

  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const handleExport = () => {
    const data = exportDB();
    const filename = `labspindle-backup-${new Date().toISOString().slice(0, 10)}.db`;
    downloadBinary(data, filename);
    setExportNotice(lang === 'zh' ? `已导出: ${filename}` : `Exported: ${filename}`);
    setTimeout(() => setExportNotice(null), 4000);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const arrayBuffer = await file.arrayBuffer();
    await importDB(new Uint8Array(arrayBuffer));
    window.location.reload();
  };

  const handleReset = () => {
    if (confirm(lang === 'zh' ? '确定要重置所有数据吗？此操作不可撤销。' : 'Are you sure you want to reset ALL data? This cannot be undone.')) {
      resetDB();
      window.location.reload();
    }
  };

  const getApiPlaceholder = (provider: string) => {
    const map: Record<string, string> = {
      openai: 'sk-...',
      claude: 'sk-ant-...',
      kimi: 'Moonshot API Key',
      tongyi: 'DashScope API Key',
      deepseek: 'DeepSeek API Key',
      zhipu: 'Zhipu API Key',
      ernie: 'ERNIE Access Token',
      spark: 'Spark API Key',
    };
    return map[provider] || 'API Key';
  };

  const getModelPlaceholder = (provider: string) => {
    const map: Record<string, string> = {
      openai: 'gpt-4o',
      claude: 'claude-3-sonnet',
      ollama: 'llama3.1',
      kimi: 'moonshot-v1-8k',
      tongyi: 'qwen-max',
      deepseek: 'deepseek-chat',
      zhipu: 'glm-4',
      ernie: 'ernie-bot-4',
      spark: 'generalv3.5',
    };
    return map[provider] || '';
  };

  const storageMode = (localStorage.getItem('labspindle_file_path') || localStorage.getItem('labspindle_file_name'))
    ? (lang === 'zh' ? '文件模式 (.labspindle)' : 'File Mode (.labspindle)')
    : (lang === 'zh' ? '浏览器本地存储' : 'Browser Local Storage');

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-2xl md:text-3xl font-bold text-ink-900">
          {lang === 'zh' ? '设置' : 'Settings'}
        </h2>
        <p className="text-sm text-ink-500 mt-1">
          {lang === 'zh' ? '自定义 LabSpindle 以满足您的需求' : 'Customize LabSpindle to fit your workflow'}
        </p>
      </div>

      {exportNotice && (
        <div className="mb-4 bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-2 flex items-center gap-2 max-w-2xl">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span className="text-sm text-emerald-700">{exportNotice}</span>
        </div>
      )}

      <div className="space-y-6 max-w-2xl">
        {/* Appearance */}
        <Section icon={<Globe className="w-5 h-5" />} title={lang === 'zh' ? '外观与语言' : 'Appearance & Language'}>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">{lang === 'zh' ? '语言' : 'Language'}</label>
              <select
                className="select"
                value={settings.language}
                onChange={(e) => updateSettings({ language: e.target.value as 'en' | 'zh' })}
              >
                <option value="en">English</option>
                <option value="zh">中文</option>
              </select>
            </div>
            <div>
              <label className="label">{lang === 'zh' ? '主题' : 'Theme'}</label>
              <select
                className="select"
                value={settings.theme}
                onChange={(e) => updateSettings({ theme: e.target.value as 'light' | 'dark' | 'sepia' | 'midnight' | 'forest' })}
              >
                {THEMES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {lang === 'zh' ? t.nameZh : t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </Section>

        {/* Notifications */}
        <Section icon={<Bell className="w-5 h-5" />} title={lang === 'zh' ? '通知' : 'Notifications'}>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-ink-900">{lang === 'zh' ? '启用通知' : 'Enable Notifications'}</p>
              <p className="text-xs text-ink-500">{lang === 'zh' ? '会议提醒和截止日期警报' : 'Meeting reminders and deadline alerts'}</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={settings.notifications}
                onChange={(e) => updateSettings({ notifications: e.target.checked })}
              />
              <div className="w-11 h-6 bg-ink-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-spindle-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-spindle-600" />
            </label>
          </div>
          <div className="mt-3">
            <label className="label">{lang === 'zh' ? '自动备份间隔（分钟）' : 'Auto-backup Interval (minutes)'}</label>
            <input
              type="number"
              min={5}
              max={1440}
              className="input max-w-[120px]"
              value={settings.backupInterval}
              onChange={(e) => updateSettings({ backupInterval: parseInt(e.target.value) || 30 })}
            />
          </div>
        </Section>

        {/* AI Settings */}
        <Section icon={<Brain className="w-5 h-5" />} title={lang === 'zh' ? 'AI 助手' : 'AI Assistant'}>
          <div className="space-y-3">
            <div>
              <label className="label">{lang === 'zh' ? 'AI 提供商' : 'AI Provider'}</label>
              <select
                className="select"
                value={settings.aiProvider}
                onChange={(e) => updateSettings({ aiProvider: e.target.value as any })}
              >
                {AI_PROVIDERS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {lang === 'zh' ? p.nameZh : p.name}
                  </option>
                ))}
              </select>
            </div>
            {settings.aiProvider !== 'none' && settings.aiProvider !== 'ollama' && (
              <div>
                <label className="label">API Key</label>
                <input
                  type="password"
                  className="input"
                  value={settings.aiApiKey}
                  onChange={(e) => updateSettings({ aiApiKey: e.target.value })}
                  placeholder={getApiPlaceholder(settings.aiProvider)}
                />
              </div>
            )}
            {settings.aiProvider !== 'none' && (
              <div>
                <label className="label">{lang === 'zh' ? '模型' : 'Model'}</label>
                <input
                  className="input"
                  value={settings.aiModel}
                  onChange={(e) => updateSettings({ aiModel: e.target.value })}
                  placeholder={getModelPlaceholder(settings.aiProvider)}
                />
              </div>
            )}
            {settings.aiProvider === 'ollama' && (
              <div>
                <label className="label">Ollama URL</label>
                <input
                  className="input"
                  value={settings.aiOllamaUrl}
                  onChange={(e) => updateSettings({ aiOllamaUrl: e.target.value })}
                  placeholder="http://localhost:11434"
                />
              </div>
            )}
          </div>
        </Section>

        {/* Data Management */}
        <Section icon={<Database className="w-5 h-5" />} title={lang === 'zh' ? '数据管理' : 'Data Management'}>
          <div className="space-y-3">
            <div className="bg-ink-50 rounded-lg p-3">
              <p className="text-xs text-ink-500">
                {lang === 'zh' ? '当前存储模式：' : 'Current storage mode: '}
                <span className="font-medium text-ink-700">{storageMode}</span>
              </p>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-ink-900">{lang === 'zh' ? '自动保存到文件' : 'Auto-save to File'}</p>
                <p className="text-xs text-ink-500">{lang === 'zh' ? '每次修改后自动写入 .labspindle 文件' : 'Automatically write to .labspindle file after every change'}</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  className="sr-only peer"
                  checked={settings.autoSync}
                  onChange={(e) => updateSettings({ autoSync: e.target.checked })}
                />
                <div className="w-11 h-6 bg-ink-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-spindle-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-spindle-600" />
              </label>
            </div>
            <div className="flex items-center gap-3">
              <button onClick={handleExport} className="btn-secondary">
                {lang === 'zh' ? '导出备份' : 'Export Backup'}
              </button>
              <label className="btn-secondary cursor-pointer">
                {lang === 'zh' ? '导入备份' : 'Import Backup'}
                <input type="file" accept=".db" className="hidden" onChange={handleImport} />
              </label>
            </div>
            <div className="pt-3 border-t border-ink-100">
              <button onClick={handleReset} className="btn-danger text-xs">
                {lang === 'zh' ? '重置所有数据' : 'Reset All Data'}
              </button>
            </div>
          </div>
        </Section>

        {/* About */}
        <div className="card p-5">
          <div className="flex items-center gap-3 mb-2">
            <SettingsIcon className="w-5 h-5 text-spindle-600" />
            <h3 className="font-bold text-ink-900">LabSpindle 1.0</h3>
          </div>
          <p className="text-sm text-ink-500">
            {lang === 'zh'
              ? '本地优先的学术研究项目管理工具。您的数据完全属于您。'
              : 'Local-first academic research project management. Your data belongs to you.'}
          </p>
          <p className="text-xs text-ink-400 mt-2">MIT License · github.com/ykane15/labspindle</p>
        </div>
      </div>
    </div>
  );
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="card p-5">
      <div className="flex items-center gap-2 mb-4">
        <span className="text-spindle-600">{icon}</span>
        <h3 className="font-bold text-ink-900">{title}</h3>
      </div>
      {children}
    </div>
  );
}
