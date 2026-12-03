import { useState } from 'react';
import { useStore } from '@/stores';
import { exportDB, importDB, resetDB } from '@/db';
import { saveFile } from '@/lib/tauri';
import { Settings as SettingsIcon, Globe, Bell, Database, Brain, CheckCircle2 } from 'lucide-react';
import { AIProviderSettings } from './AIProviderSettings';

const THEMES = [
  { id: 'light', name: 'Light', nameZh: '浅色' },
  { id: 'dark', name: 'Dark', nameZh: '深色' },
  { id: 'system', name: 'System', nameZh: '跟随系统' },
  { id: 'sepia', name: 'Sepia', nameZh: '护眼 sepia' },
  { id: 'midnight', name: 'Midnight', nameZh: '午夜紫' },
  { id: 'forest', name: 'Forest', nameZh: '森林绿' },
];

export function Settings() {
  const settings = useStore((s) => s.settings);
  const updateSettings = useStore((s) => s.updateSettings);
  const lang = settings.language;

  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const handleExport = async () => {
    const data = exportDB();
    const filename = `labspindle-backup-${new Date().toISOString().slice(0, 10)}.db`;
    const saved = await saveFile(filename, data,
      [{ name: 'LabSpindle Backup', extensions: ['db'] }]);
    if (!saved) return;
    setExportNotice(saved === filename
      ? (lang === 'zh' ? `已导出: ${filename}（保存在下载文件夹中）` : `Exported: ${filename} (saved to your Downloads folder)`)
      : (lang === 'zh' ? `已保存: ${saved}` : `Saved: ${saved}`));
    setTimeout(() => setExportNotice(null), 5000);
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

  const storageMode = (localStorage.getItem('labspindle_file_path') || localStorage.getItem('labspindle_file_name'))
    ? (lang === 'zh' ? '文件模式 (.labspindle)' : 'File Mode (.labspindle)')
    : (lang === 'zh' ? '浏览器本地存储' : 'Browser Local Storage');

  return (
    <div className="fade-in">
      <div className="mb-6">
        <h2 className="section-title">
          {lang === 'zh' ? '设置' : 'Settings'}
        </h2>
        <p className="section-subtitle">
          {lang === 'zh' ? '自定义 LabSpindle 以满足您的需求' : 'Customize LabSpindle to fit your workflow'}
        </p>
      </div>

      {exportNotice && (
        <div className="mb-4 bg-[var(--primary-soft)] border border-[var(--primary)] rounded-lg px-4 py-2 flex items-center gap-2 max-w-2xl">
          <CheckCircle2 className="w-4 h-4 text-[var(--primary)]" />
          <span className="text-sm text-[var(--primary)]">{exportNotice}</span>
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
                onChange={(e) => updateSettings({ theme: e.target.value as 'light' | 'dark' | 'system' | 'sepia' | 'midnight' | 'forest' })}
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
              <div className="w-11 h-6 bg-[var(--bg-elevated)] peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-[var(--primary-soft)] rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-[var(--primary)] after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[var(--bg-card)] after:border-[var(--border-strong)] after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[var(--primary)]" />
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
          <AIProviderSettings lang={lang} />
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
                <div className="w-11 h-6 bg-[var(--bg-elevated)] peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-[var(--primary-soft)] rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-[var(--primary)] after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[var(--bg-card)] after:border-[var(--border-strong)] after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[var(--primary)]" />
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

        {/* About / License */}
        <div className="card p-5">
          <div className="flex items-center gap-3 mb-2">
            <SettingsIcon className="w-5 h-5 text-spindle-600" />
            <h3 className="text-lg font-semibold text-ink-900">LabSpindle 1.0</h3>
          </div>
          <p className="text-xs text-ink-400">MIT License · github.com/ykane15/labspindle</p>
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
        <h3 className="text-lg font-semibold text-ink-900">{title}</h3>
      </div>
      {children}
    </div>
  );
}
