import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  RotateCw,
  BrainCircuit,
  Timer,
  Cpu,
  BarChart,
  Sparkles,
  BookOpen,
  HelpCircle as HintIcon,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Zap,
  FileText,
  Hash,
  ArrowRight
} from 'lucide-react';
import { StructuredProblem, UserSettings } from '../types';
import { DifficultyBadge } from './DifficultyBadge';
import { TopicChips } from './TopicChips';
import { ExampleCard } from './ExampleCard';
import { ConstraintCard } from './ConstraintCard';
import { SignatureSelector } from './SignatureSelector';

interface ProblemPanelProps {
  problem: StructuredProblem | null;
  isLoading: boolean;
  aiLoading: boolean;
  error: string | null;
  onRefresh: () => void;
  settings: UserSettings;
  onUpdateLanguage: (lang: any) => void;
}

const SectionHeader: React.FC<{ icon?: React.ReactNode; title: string; badge?: React.ReactNode }> = ({
  icon, title, badge
}) => (
  <div className="flex items-center gap-2 mb-4">
    {icon && <span className="text-[var(--text-muted)]">{icon}</span>}
    <h3 className="text-lg font-bold text-[var(--text-primary)] tracking-wide" style={{ fontSize: 'var(--font-size-section)' }}>
      {title}
    </h3>
    {badge}
    <div className="flex-1 h-px bg-[var(--border)] ml-2" />
  </div>
);

const InfoChip: React.FC<{ icon: React.ReactNode; label: string; value: string }> = ({
  icon, label, value
}) => (
  <div className="flex flex-col gap-1.5 p-6 bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl hover:border-[var(--border-hover)] transition-all duration-200">
    <span className="flex items-center gap-1.5 text-[var(--font-size-caption)] font-bold text-[var(--text-muted)] uppercase tracking-wider">
      {icon}
      {label}
    </span>
    <span className="text-base font-bold text-[var(--text-primary)]">{value || '—'}</span>
  </div>
);

export const ProblemPanel: React.FC<ProblemPanelProps> = ({
  problem,
  isLoading,
  aiLoading,
  error,
  onRefresh,
  settings,
  onUpdateLanguage,
}) => {
  const [showHint, setShowHint] = useState(false);
  const [showPattern, setShowPattern] = useState(false);

  const fontSizeClass = {
    xs: 'text-xs',
    sm: 'text-sm',
    base: 'text-base',
    lg: 'text-lg',
  }[settings.fontSize || 'sm'];

  const hasApiKey = settings.aiProvider === 'chrome-prompt' || !!settings.apiKey;

  const handleOpenSettings = () => {
    if (typeof chrome !== 'undefined' && chrome.runtime?.openOptionsPage) {
      chrome.runtime.openOptionsPage();
    }
  };

  return (
    <div className="h-full flex flex-col bg-[var(--bg-base)] text-[var(--text-primary)]" style={{ fontSize: 'var(--font-size-body)', lineHeight: 'var(--line-height-base)' }}>
      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto cb-scrollbar">
        {isLoading ? (
          /* ── Skeleton ──────────────────────────────────────────────── */
          <div className="p-8 space-y-8 animate-pulse">
            <div className="space-y-4">
              <div className="h-10 bg-[var(--bg-surface)] rounded-xl w-3/4" />
              <div className="flex gap-3">
                <div className="h-6 bg-[var(--bg-surface)] rounded-full w-24" />
                <div className="h-6 bg-[var(--bg-surface)] rounded-full w-32" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-6">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-20 bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl" />
              ))}
            </div>
            <div className="space-y-4">
              {[100, 95, 80, 90, 70].map((w, i) => (
                <div key={i} className="h-5 bg-[var(--bg-surface)] rounded" style={{ width: `${w}%` }} />
              ))}
            </div>
          </div>
        ) : error ? (
          /* ── Error ─────────────────────────────────────────────────── */
          <div className="flex flex-col items-center justify-center text-center p-8 space-y-6 min-h-[400px]">
            <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400">
              <AlertCircle size={32} />
            </div>
            <div className="space-y-3">
              <h3 className="text-lg font-bold text-[var(--text-primary)]">Unable to load problem</h3>
              <p className="text-sm text-[var(--text-muted)] max-w-sm leading-relaxed">{error}</p>
            </div>
            <button
              onClick={onRefresh}
              className="px-6 py-3 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-sm font-bold rounded-xl text-white shadow-lg transition-all flex items-center gap-2"
            >
              <RotateCw size={15} /> Retry
            </button>
          </div>
        ) : problem ? (
          /* ── Main Content ──────────────────────────────────────────── */
          <div className="p-8 space-y-8 divide-y divide-[var(--border)]">

            {/* ① Title & Metadata */}
            <div className="space-y-4 pb-8">
              <h1 className="text-3xl font-extrabold text-[var(--text-primary)] leading-tight tracking-tight" style={{ fontSize: 'var(--font-size-title)' }}>
                {problem.title}
              </h1>
              <div className="flex flex-wrap items-center gap-3">
                <DifficultyBadge rating={problem.rating} difficulty={problem.difficulty} />
                {problem.isEnhanced && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/15">
                    <Zap size={12} />
                    AI Enhanced
                  </span>
                )}
                {aiLoading && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-blue-500/10 text-blue-400 border border-blue-500/15">
                    <RotateCw size={12} className="animate-spin" />
                    Enhancing...
                  </span>
                )}
                <span className="text-sm text-[var(--text-muted)] flex items-center gap-1">
                  <BookOpen size={14} />
                  {problem.isEnhanced ? 'Story-Free Summary' : 'Raw Statement'}
                </span>
              </div>
            </div>

            {/* ② Quick Stats Grid */}
            <div className="grid grid-cols-2 gap-6 pt-8 pb-8">
              <InfoChip icon={<Timer size={14} />} label="Time Limit" value={problem.timeLimit} />
              <InfoChip icon={<Cpu size={14} />} label="Memory Limit" value={problem.memoryLimit} />
              <div className="col-span-2 flex flex-col gap-2 p-6 bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl">
                <span className="flex items-center gap-1.5 text-[var(--font-size-caption)] font-bold text-[var(--text-muted)] uppercase tracking-wider">
                  <BarChart size={14} />
                  Expected Complexity
                </span>
                {problem.isEnhanced && problem.expectedComplexity ? (
                  <span className="text-sm font-mono font-bold text-[var(--accent)]">
                    {problem.expectedComplexity}
                  </span>
                ) : aiLoading ? (
                  <div className="h-5 bg-[var(--bg-hover)] rounded w-1/3 animate-pulse mt-1" />
                ) : (
                  <span className="text-sm text-[var(--text-muted)] italic">
                    {hasApiKey ? 'Analyzing...' : 'Configure API key in settings for complexity guidelines'}
                  </span>
                )}
              </div>
            </div>

            {/* ③ Topics */}
            {problem.topics && problem.topics.length > 0 && (
              <div className="pt-8 pb-8">
                <SectionHeader icon={<Hash size={14} />} title={problem.isEnhanced ? 'Topics' : 'Tags'} />
                <TopicChips topics={problem.topics} />
              </div>
            )}

            {/* ④ Description */}
            <div className="pt-8 pb-8">
              <SectionHeader
                icon={<FileText size={14} />}
                title="Description"
                badge={
                  !hasApiKey ? (
                    <button
                      onClick={handleOpenSettings}
                      className="flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold bg-[var(--accent)]/10 text-[var(--accent)] border border-[var(--accent)]/20 hover:bg-[var(--accent)]/15 transition-colors"
                    >
                      <Sparkles size={12} />
                      Enable AI Description
                    </button>
                  ) : undefined
                }
              />
              {problem.isEnhanced && problem.description ? (
                <div className={`${fontSizeClass} text-[var(--text-secondary)] leading-relaxed space-y-4`}>
                  {problem.description.split('\n\n').map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>
              ) : (
                <div
                  className={`${fontSizeClass} text-[var(--text-secondary)] leading-relaxed cf-content`}
                  dangerouslySetInnerHTML={{ __html: problem.originalDescriptionHtml }}
                />
              )}
            </div>

            {/* ⑤ Input / Output */}
            {(problem.originalInputSpecHtml || problem.input || problem.originalOutputSpecHtml || problem.output) && (
              <div className="space-y-6 pt-8 pb-8">
                {(problem.isEnhanced ? problem.input : problem.originalInputSpecHtml) && (
                  <div className="space-y-3">
                    <span className="flex items-center gap-1.5 text-[var(--font-size-caption)] font-bold text-[var(--text-muted)] uppercase tracking-wider">
                      <ArrowRight size={14} className="text-[var(--accent)]" />
                      Input Specification
                    </span>
                    {problem.isEnhanced ? (
                      <p className="text-sm text-[var(--text-secondary)] leading-relaxed bg-[var(--bg-surface)] p-6 border border-[var(--border)] rounded-2xl">
                        {problem.input}
                      </p>
                    ) : (
                      <div
                        className="text-sm text-[var(--text-secondary)] leading-relaxed bg-[var(--bg-surface)] p-6 border border-[var(--border)] rounded-2xl cf-content"
                        dangerouslySetInnerHTML={{ __html: problem.originalInputSpecHtml }}
                      />
                    )}
                  </div>
                )}
                {(problem.isEnhanced ? problem.output : problem.originalOutputSpecHtml) && (
                  <div className="space-y-3">
                    <span className="flex items-center gap-1.5 text-[var(--font-size-caption)] font-bold text-[var(--text-muted)] uppercase tracking-wider">
                      <ArrowRight size={14} className="text-emerald-400 rotate-90" />
                      Output Specification
                    </span>
                    {problem.isEnhanced ? (
                      <p className="text-sm text-[var(--text-secondary)] leading-relaxed bg-[var(--bg-surface)] p-6 border border-[var(--border)] rounded-2xl">
                        {problem.output}
                      </p>
                    ) : (
                      <div
                        className="text-sm text-[var(--text-secondary)] leading-relaxed bg-[var(--bg-surface)] p-6 border border-[var(--border)] rounded-2xl cf-content"
                        dangerouslySetInnerHTML={{ __html: problem.originalOutputSpecHtml }}
                      />
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ⑥ Constraints */}
            {problem.isEnhanced && problem.constraints?.length > 0 && (
              <div className="pt-8 pb-8">
                <SectionHeader icon={<BarChart size={14} />} title="Constraints" />
                <div className="space-y-3">
                  {problem.constraints.map((c, i) => <ConstraintCard key={i} constraint={c} />)}
                </div>
              </div>
            )}

            {/* ⑦ Examples */}
            {problem.examples?.length > 0 && (
              <div className="pt-8 pb-8">
                <SectionHeader title="Examples" />
                <div className="space-y-6">
                  {problem.examples.map((ex, i) => (
                    <ExampleCard key={i} example={ex} index={i} />
                  ))}
                </div>
              </div>
            )}

            {/* ⑧ Note */}
            {!problem.isEnhanced && problem.originalNoteHtml && (
              <div className="pt-8 pb-8">
                <SectionHeader title="Note" />
                <div
                  className="text-sm text-[var(--text-secondary)] leading-relaxed bg-[var(--bg-surface)] p-6 border border-[var(--border)] rounded-2xl cf-content"
                  dangerouslySetInnerHTML={{ __html: problem.originalNoteHtml }}
                />
              </div>
            )}

            {/* ⑨ Function Signatures */}
            {problem.isEnhanced && problem.functionSignatures && (
              <div className="pt-8 pb-8">
                <SectionHeader icon={<Sparkles size={14} className="text-[var(--accent)]" />} title="Function Signature" />
                <SignatureSelector
                  signatures={problem.functionSignatures}
                  defaultLang={settings.defaultLanguage as any}
                  onLanguageChange={onUpdateLanguage}
                />
              </div>
            )}

            {/* ⑩ Pattern (AI, Collapsible) */}
            {problem.isEnhanced && problem.pattern && (
              <div className="pt-8 pb-8">
                <button
                  onClick={() => setShowPattern(!showPattern)}
                  className="flex items-center justify-between w-full py-1 text-[var(--font-size-caption)] font-bold text-[var(--text-muted)] uppercase tracking-widest hover:text-[var(--text-primary)] transition-colors"
                >
                  <span className="flex items-center gap-1.5">
                    <BrainCircuit size={14} className="text-[var(--accent)]" />
                    Pattern Recognition
                  </span>
                  {showPattern ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
                <AnimatePresence>
                  {showPattern && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-4 text-sm text-[var(--text-secondary)] bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl p-6 leading-relaxed">
                        {problem.pattern}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* ⑪ Hint (AI, Collapsible) */}
            {problem.isEnhanced && problem.hint && settings.hintsEnabled && (
              <div className="pt-8 pb-8">
                <button
                  onClick={() => setShowHint(!showHint)}
                  className="flex items-center justify-between w-full py-1 text-[var(--font-size-caption)] font-bold text-[var(--text-muted)] uppercase tracking-widest hover:text-[var(--text-primary)] transition-colors"
                >
                  <span className="flex items-center gap-1.5">
                    <HintIcon size={14} className="text-emerald-400" />
                    Guided Hint
                  </span>
                  {showHint ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
                <AnimatePresence>
                  {showHint && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="mt-4 text-sm text-[var(--text-secondary)] bg-emerald-950/10 border border-emerald-900/20 rounded-2xl p-6 leading-relaxed">
                        {problem.hint}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* ⑫ Similar Problems (Placeholder) */}
            <div className="pt-8 pb-8">
              <SectionHeader title="Similar Problems" />
              <div className="space-y-3">
                <div className="h-12 bg-[var(--bg-surface)] border border-[var(--border)] rounded-xl animate-pulse opacity-40" />
                <div className="h-12 bg-[var(--bg-surface)] border border-[var(--border)] rounded-xl animate-pulse opacity-20" />
                <p className="text-xs text-[var(--text-muted)] text-center pt-2">
                  Similar problems list will be aggregated from platform directories
                </p>
              </div>
            </div>

            {/* Bottom padding */}
            <div className="h-12" />
          </div>
        ) : null}
      </div>
    </div>
  );
};
