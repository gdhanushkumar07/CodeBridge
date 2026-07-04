import React, { useState, useRef, useEffect } from 'react';
import { Plus, Trash2, Play, ChevronUp, Terminal, FlaskConical, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { ExampleCase } from '../types';

type PanelTab = 'testcase' | 'result' | 'console';

interface TestCase {
  id: string;
  input: string;
}

interface TestResult {
  status: 'idle' | 'running' | 'passed' | 'wrong' | 'error' | 'tle';
  output?: string;
  expected?: string;
  stderr?: string;
  runtime?: string;
}

interface TestPanelProps {
  examples?: ExampleCase[];
  /** Reference to CF's custom test input textarea (reparented) */
  cfTestInputEl?: HTMLTextAreaElement | null;
  /** Reference to CF's custom test run button */
  cfRunBtn?: HTMLElement | null;
  /** Callback when run custom test is triggered (passes input value) */
  onRunTest?: (input: string) => void;
}

const makeId = () => Math.random().toString(36).slice(2, 9);

const DEFAULT_TEST: TestCase = { id: makeId(), input: '' };

export const TestPanel: React.FC<TestPanelProps> = ({
  examples = [],
  cfTestInputEl,
  cfRunBtn,
  onRunTest,
}) => {
  const [activeTab, setActiveTab] = useState<PanelTab>('testcase');
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [panelHeight, setPanelHeight] = useState(220);
  const [testCases, setTestCases] = useState<TestCase[]>(() => {
    if (examples.length > 0) {
      return examples.slice(0, 3).map(ex => ({ id: makeId(), input: ex.input }));
    }
    return [DEFAULT_TEST];
  });
  const [activeTestIdx, setActiveTestIdx] = useState(0);
  const [result, setResult] = useState<TestResult>({ status: 'idle' });
  const [consoleLogs, setConsoleLogs] = useState<string[]>([
    `[${new Date().toLocaleTimeString()}] CodeBridge test panel ready.`,
  ]);

  const resizerRef = useRef<HTMLDivElement>(null);
  const isResizing = useRef(false);
  const startY = useRef(0);
  const startH = useRef(220);

  // ── Panel resize ────────────────────────────────────────────────────────
  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!isResizing.current) return;
      const delta = startY.current - e.clientY;
      const newH = Math.max(160, Math.min(startH.current + delta, 500));
      setPanelHeight(newH);
    };
    const onMouseUp = () => {
      isResizing.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
    return () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };
  }, []);

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    isResizing.current = true;
    startY.current = e.clientY;
    startH.current = panelHeight;
    document.body.style.cursor = 'row-resize';
    document.body.style.userSelect = 'none';
  };

  // ── Test case management ─────────────────────────────────────────────────
  const addTestCase = () => {
    const newCase = { id: makeId(), input: '' };
    setTestCases(prev => [...prev, newCase]);
    setActiveTestIdx(testCases.length);
  };

  const deleteTestCase = (idx: number) => {
    if (testCases.length === 1) return;
    setTestCases(prev => prev.filter((_, i) => i !== idx));
    setActiveTestIdx(Math.max(0, activeTestIdx - 1));
  };

  const updateTestInput = (idx: number, value: string) => {
    setTestCases(prev => prev.map((tc, i) => i === idx ? { ...tc, input: value } : tc));
  };

  // ── Run custom test ──────────────────────────────────────────────────────
  const runTest = () => {
    const input = testCases[activeTestIdx]?.input ?? '';
    setResult({ status: 'running' });
    setActiveTab('result');
    setConsoleLogs(prev => [...prev, `[${new Date().toLocaleTimeString()}] Running custom test...`]);

    onRunTest?.(input);

    // Copy input to CF's custom test textarea if available
    if (cfTestInputEl) {
      cfTestInputEl.value = input;
      cfTestInputEl.dispatchEvent(new Event('input', { bubbles: true }));
      cfTestInputEl.dispatchEvent(new Event('change', { bubbles: true }));
    }

    // Trigger CF run button
    if (cfRunBtn) {
      (cfRunBtn as HTMLButtonElement).click();
      // Poll for result from CF verdict area
      let pollCount = 0;
      const poll = setInterval(() => {
        pollCount++;
        const verdictEl =
          document.querySelector('.custom-invocation-verdict') ||
          document.querySelector('#customInvocationVerdict') ||
          document.querySelector('.verdict-accepted') ||
          document.querySelector('.verdict-rejected');

        if (verdictEl || pollCount > 30) {
          clearInterval(poll);
          const output = verdictEl?.textContent?.trim() || '';
          setResult({
            status: output.toLowerCase().includes('ok') ? 'passed' : 'error',
            output: output || 'Test completed.',
            runtime: '—',
          });
          setConsoleLogs(prev => [...prev, `[${new Date().toLocaleTimeString()}] Test completed.`]);
        }
      }, 500);
    } else {
      // Simulate (no CF runner available)
      setTimeout(() => {
        setResult({
          status: 'error',
          output: 'Custom test runner not available on this page. Use Codeforces Run to execute tests.',
        });
      }, 1000);
    }
  };

  // ── Tab icons ────────────────────────────────────────────────────────────
  const tabs: { id: PanelTab; label: string; icon: React.ReactNode }[] = [
    { id: 'testcase', label: 'Testcase', icon: <FlaskConical size={14} /> },
    { id: 'result', label: 'Result', icon: <CheckCircle2 size={14} /> },
    { id: 'console', label: 'Console', icon: <Terminal size={14} /> },
  ];

  const resultColor = {
    idle: 'text-[var(--text-muted)]',
    running: 'text-blue-400',
    passed: 'text-emerald-400',
    wrong: 'text-red-400',
    error: 'text-amber-400',
    tle: 'text-purple-400',
  }[result.status];

  const resultLabel = {
    idle: '',
    running: 'Running...',
    passed: 'Accepted',
    wrong: 'Wrong Answer',
    error: 'Runtime Error',
    tle: 'Time Limit Exceeded',
  }[result.status];

  return (
    <div
      className="flex flex-col bg-[var(--bg-base)] border-t border-[var(--border)] select-none"
      style={{ height: isCollapsed ? '44px' : `${panelHeight}px` }}
    >
      {/* ── Resize Handle ─────────────────────────────────────────────── */}
      {!isCollapsed && (
        <div
          ref={resizerRef}
          onMouseDown={startResize}
          className="h-1 w-full cursor-row-resize hover:bg-[var(--accent)] transition-colors group"
        >
          <div className="w-12 h-px bg-[var(--border)] group-hover:bg-[var(--accent)] mx-auto mt-0.5 rounded transition-colors" />
        </div>
      )}

      {/* ── Tab Bar ───────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-4 border-b border-[var(--border)] bg-[var(--bg-base)] flex-shrink-0">
        <div className="flex items-center gap-0">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                if (isCollapsed) setIsCollapsed(false);
              }}
              className={`flex items-center gap-1.5 px-4 py-3 text-xs font-semibold border-b-2 transition-all ${
                activeTab === tab.id && !isCollapsed
                  ? 'border-[var(--accent)] text-[var(--text-primary)]'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
          {result.status !== 'idle' && !isCollapsed && (
            <span className={`ml-3 text-xs font-bold ${resultColor}`}>
              {resultLabel}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Run Test Button */}
          {!isCollapsed && (
            <button
              onClick={runTest}
              disabled={result.status === 'running'}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs font-semibold transition-all disabled:opacity-50"
            >
              <Play size={12} className={result.status === 'running' ? 'animate-pulse' : ''} />
              Run
            </button>
          )}

          {/* Collapse toggle */}
          <button
            onClick={() => setIsCollapsed(v => !v)}
            className="p-1.5 text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors"
          >
            <motion.div animate={{ rotate: isCollapsed ? 180 : 0 }} transition={{ duration: 0.2 }}>
              <ChevronUp size={16} />
            </motion.div>
          </button>
        </div>
      </div>

      {/* ── Panel Content ─────────────────────────────────────────────── */}
      <AnimatePresence>
        {!isCollapsed && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="flex-1 overflow-hidden"
          >
            {/* Testcase Tab */}
            {activeTab === 'testcase' && (
              <div className="flex h-full">
                {/* Test case selector sidebar */}
                <div className="w-32 flex flex-col border-r border-[var(--border)] bg-[var(--bg-surface)] overflow-y-auto">
                  {testCases.map((tc, idx) => (
                    <div
                      key={tc.id}
                      onClick={() => setActiveTestIdx(idx)}
                      className={`flex items-center justify-between px-3 py-2.5 text-xs cursor-pointer transition-colors group ${
                        idx === activeTestIdx
                          ? 'bg-[var(--bg-hover)] text-[var(--text-primary)] font-semibold'
                          : 'text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-secondary)]'
                      }`}
                    >
                      <span>Case {idx + 1}</span>
                      {testCases.length > 1 && (
                        <button
                          onClick={(e) => { e.stopPropagation(); deleteTestCase(idx); }}
                          className="opacity-0 group-hover:opacity-100 p-0.5 hover:text-red-400 transition-all"
                        >
                          <Trash2 size={10} />
                        </button>
                      )}
                    </div>
                  ))}
                  <button
                    onClick={addTestCase}
                    className="flex items-center gap-1 px-3 py-2.5 text-xs text-[var(--text-muted)] hover:text-[var(--accent)] hover:bg-[var(--bg-hover)] transition-colors"
                  >
                    <Plus size={12} />
                    Add
                  </button>
                </div>

                {/* Test input */}
                <div className="flex-1 flex flex-col p-4 overflow-hidden">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                    Input
                  </label>
                  <textarea
                    value={testCases[activeTestIdx]?.input ?? ''}
                    onChange={(e) => updateTestInput(activeTestIdx, e.target.value)}
                    spellCheck={false}
                    className="flex-1 bg-[var(--bg-editor)] border border-[var(--border)] rounded-lg p-3 text-xs font-mono text-[var(--text-primary)] resize-none focus:outline-none focus:border-[var(--accent)] focus:ring-1 focus:ring-[var(--accent)] transition-colors placeholder-[var(--text-muted)]"
                    placeholder="Enter test input..."
                  />
                </div>
              </div>
            )}

            {/* Result Tab */}
            {activeTab === 'result' && (
              <div className="flex-1 p-4 overflow-y-auto h-full">
                {result.status === 'idle' && (
                  <div className="flex flex-col items-center justify-center h-full gap-2 text-[var(--text-muted)]">
                    <Play size={24} className="opacity-30" />
                    <p className="text-xs">Run a test case to see the result</p>
                  </div>
                )}
                {result.status === 'running' && (
                  <div className="flex flex-col items-center justify-center h-full gap-2">
                    <div className="w-6 h-6 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
                    <p className="text-xs text-blue-400 font-medium">Running...</p>
                  </div>
                )}
                {(result.status === 'passed' || result.status === 'wrong' || result.status === 'error' || result.status === 'tle') && (
                  <div className="space-y-3">
                    <div className={`text-sm font-bold ${resultColor}`}>{resultLabel}</div>
                    {result.runtime && (
                      <div className="text-xs text-[var(--text-muted)]">Runtime: {result.runtime}</div>
                    )}
                    {result.output && (
                      <div className="space-y-1">
                        <div className="text-[10px] uppercase tracking-wider font-bold text-[var(--text-muted)]">Output</div>
                        <pre className="text-xs font-mono bg-[var(--bg-editor)] border border-[var(--border)] rounded-lg p-3 text-[var(--text-primary)] whitespace-pre-wrap overflow-x-auto">
                          {result.output}
                        </pre>
                      </div>
                    )}
                    {result.expected && (
                      <div className="space-y-1">
                        <div className="text-[10px] uppercase tracking-wider font-bold text-[var(--text-muted)]">Expected</div>
                        <pre className="text-xs font-mono bg-[var(--bg-editor)] border border-[var(--border)] rounded-lg p-3 text-emerald-400 whitespace-pre-wrap overflow-x-auto">
                          {result.expected}
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Console Tab */}
            {activeTab === 'console' && (
              <div className="flex-1 p-4 overflow-y-auto h-full font-mono">
                {consoleLogs.map((log, i) => (
                  <div key={i} className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                    {log}
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
