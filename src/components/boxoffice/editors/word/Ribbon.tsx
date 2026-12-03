// =====================================================================
// BoxOffice Word Editor — Ribbon Shell
// =====================================================================

import type { Editor } from '@tiptap/react';
import { Home, PenTool, LayoutTemplate, Eye, BookOpen, FlaskConical, ClipboardCheck } from 'lucide-react';
import { HomeTab } from './tabs/HomeTab';
import { InsertTab } from './tabs/InsertTab';
import { LayoutTab } from './tabs/LayoutTab';
import { ViewTab } from './tabs/ViewTab';
import { ReferencesTab } from './tabs/ReferencesTab';
import { LabSpindleTab } from './tabs/LabSpindleTab';
import { ReviewTab } from './tabs/ReviewTab';
import type { LayoutConfig } from './presets/journalFormats';

export type RibbonTab = 'home' | 'insert' | 'layout' | 'view' | 'references' | 'labspindle' | 'review';

export interface AcademicApi {
  openFootnote: () => void;
  openCaption: (kind: 'figure' | 'table') => void;
  openCrossRef: () => void;
  openStyles: () => void;
  openCrop: () => void;
  setImageWrap: (wrap: 'none' | 'left' | 'right') => void;
  spellOn: boolean;
  toggleSpellcheck: () => void;
  trackOn: boolean;
  toggleTrack: () => void;
  openCommentDialog: () => void;
  commentsOpen: boolean;
  toggleCommentsPanel: () => void;
  openCommentsCount: number;
}

interface Props {
  editor: Editor | null;
  activeTab: RibbonTab;
  setActiveTab: (t: RibbonTab) => void;
  lang: 'en' | 'zh';
  academic: AcademicApi;
  setEquationOpen: (v: boolean) => void;
  setCitationOpen: (v: boolean) => void;
  setLinkOpen: (v: boolean) => void;
  setFindReplaceOpen: (v: boolean) => void;
  setJournalOpen: (v: boolean) => void;
  setTemplateOpen: (v: boolean) => void;
  layoutConfig: LayoutConfig;
  setLayoutConfig: (cfg: LayoutConfig | ((prev: LayoutConfig) => LayoutConfig)) => void;
  viewMode: 'print' | 'web';
  setViewMode: (m: 'print' | 'web') => void;
  showOutline: boolean;
  setShowOutline: (v: boolean) => void;
  showRuler: boolean;
  setShowRuler: (v: boolean) => void;
  showGrid: boolean;
  setShowGrid: (v: boolean) => void;
  zoom: number;
  setZoom: (z: number) => void;
  selectedProjectId: number | null;
  setSelectedProjectId: (id: number | null) => void;
  literatureAware: boolean;
  setLiteratureAware: (v: boolean) => void;
  citationStyle: string;
  setCitationStyle: (s: string) => void;
  setNotice: (msg: string | null) => void;
  onExportBundle: () => void;
  onGenerateReferences?: () => void;
  onRefreshCitations?: () => void;
}

const TABS: { id: RibbonTab; label: string; labelZh: string; icon: any }[] = [
  { id: 'home', label: 'Home', labelZh: '开始', icon: Home },
  { id: 'insert', label: 'Insert', labelZh: '插入', icon: PenTool },
  { id: 'layout', label: 'Layout', labelZh: '布局', icon: LayoutTemplate },
  { id: 'view', label: 'View', labelZh: '视图', icon: Eye },
  { id: 'references', label: 'References', labelZh: '参考文献', icon: BookOpen },
  { id: 'labspindle', label: 'LabSpindle', labelZh: 'LabSpindle', icon: FlaskConical },
  { id: 'review', label: 'Review', labelZh: '审阅', icon: ClipboardCheck },
];

export function Ribbon(props: Props) {
  const { editor, activeTab, setActiveTab, lang, onExportBundle } = props;

  return (
    <div className="border-b border-[var(--border-color)] bg-[var(--bg-card)] shrink-0">
      <div className="flex items-center px-2">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`flex items-center gap-1 px-3 py-1.5 text-xs font-semibold border-b-2 transition-colors ${
                active
                  ? 'border-spindle-500 text-spindle-600'
                  : 'border-transparent text-ink-500 hover:text-ink-700 hover:bg-ink-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {lang === 'zh' ? t.labelZh : t.label}
            </button>
          );
        })}
      </div>
      <div className="bg-[var(--bg-page)]">
        {activeTab === 'home' && <HomeTab editor={editor} lang={lang} openStyles={props.academic.openStyles} />}
        {activeTab === 'insert' && (
          <InsertTab
            editor={editor}
            lang={lang}
            setEquationOpen={props.setEquationOpen}
            setLinkOpen={props.setLinkOpen}
            academic={props.academic}
          />
        )}
        {activeTab === 'layout' && (
          <LayoutTab editor={editor} lang={lang} layoutConfig={props.layoutConfig} setLayoutConfig={props.setLayoutConfig} />
        )}
        {activeTab === 'view' && (
          <ViewTab
            editor={editor}
            lang={lang}
            viewMode={props.viewMode}
            setViewMode={props.setViewMode}
            showOutline={props.showOutline}
            setShowOutline={props.setShowOutline}
            showRuler={props.showRuler}
            setShowRuler={props.setShowRuler}
            showGrid={props.showGrid}
            setShowGrid={props.setShowGrid}
            zoom={props.zoom}
            setZoom={props.setZoom}
          />
        )}
        {activeTab === 'references' && (
          <ReferencesTab
            lang={lang}
            editor={editor}
            citationStyle={props.citationStyle}
            setCitationStyle={props.setCitationStyle}
            setCitationOpen={props.setCitationOpen}
            literatureAware={props.literatureAware}
            setLiteratureAware={props.setLiteratureAware}
            onGenerateReferences={props.onGenerateReferences}
            onRefreshCitations={props.onRefreshCitations}
          />
        )}
        {activeTab === 'labspindle' && (
          <LabSpindleTab
            lang={lang}
            selectedProjectId={props.selectedProjectId}
            setSelectedProjectId={props.setSelectedProjectId}
            setJournalOpen={props.setJournalOpen}
            setTemplateOpen={props.setTemplateOpen}
            onExportBundle={onExportBundle}
          />
        )}
        {activeTab === 'review' && (
          <ReviewTab
            editor={editor}
            lang={lang}
            setFindReplaceOpen={props.setFindReplaceOpen}
            setNotice={props.setNotice}
            academic={props.academic}
          />
        )}
      </div>
    </div>
  );
}
