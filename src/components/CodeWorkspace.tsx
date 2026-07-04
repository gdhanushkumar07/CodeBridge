import React, { useState, useEffect, useRef } from 'react';
import {
  Copy, Check, RotateCw, Maximize2, Minimize2,
  Settings2, Play, CheckCircle2, ChevronUp
} from 'lucide-react';
import { UserSettings, ExampleCase } from '../types';
import { TestPanel } from './TestPanel';

interface CodeWorkspaceProps {
  contestId: string;
  problemId: string;
  settings: UserSettings;
  examples?: ExampleCase[];
  onSettingsChange?: (patch: Partial<UserSettings>) => void;
  cfElements: {
    form: HTMLFormElement;
    select: HTMLSelectElement;
    editor: HTMLElement;
    submitBtn: HTMLInputElement | HTMLButtonElement;
  } | null;
}

export const CodeWorkspace: React.FC<CodeWorkspaceProps> = ({
  contestId,
  problemId,
  settings,
  examples = [],
  onSettingsChange,
  cfElements,
}) => {
  const [copied, setCopied] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [activeTab, setActiveTab] = useState<'testcase' | 'result' | 'verdict'>('testcase');
  const [verdictData, setVerdictData] = useState<any>(null);
  const [isPollingVerdict, setIsPollingVerdict] = useState(false);
  const [testcaseInput, setTestcaseInput] = useState('');
  const [testResult, setTestResult] = useState<{ status: string; output: string; error?: string }>({ status: 'idle', output: '' });
  const [testPanelHeight, setTestPanelHeight] = useState(240);
  const [isTestPanelCollapsed, setIsTestPanelCollapsed] = useState(false);

  const selectContainerRef = useRef<HTMLDivElement>(null);
  const editorContainerRef = useRef<HTMLDivElement>(null);
  const submitContainerRef = useRef<HTMLDivElement>(null);
  const formContainerRef = useRef<HTMLDivElement>(null);
  const resizerRef = useRef<HTMLDivElement>(null);
  const isResizing = useRef(false);
  const startY = useRef(0);
  const startH = useRef(240);

  // ── Reparent elements on mount ───────────────────────────────────────────
  useEffect(() => {
    if (cfElements) {
      const { form, select, editor, submitBtn } = cfElements;
      
      // Move form into workspace root
      if (formContainerRef.current) {
        formContainerRef.current.appendChild(form);
      }
      
      // Move inputs into specific containers
      if (selectContainerRef.current) {
        selectContainerRef.current.appendChild(select);
      }
      if (editorContainerRef.current) {
        editorContainerRef.current.appendChild(editor);
      }
      if (submitContainerRef.current) {
        submitContainerRef.current.appendChild(submitBtn);
      }

      // Also trigger initial Ace resize
      window.postMessage({ source: 'cb-react', action: 'resize' }, '*');
    }
  }, [cfElements]);

  // ── Auto-save / Restore Code ─────────────────────────────────────────────
  useEffect(() => {
    // 1. Initial load of saved code
    const loadSavedCode = () => {
      const currentLang = cfElements?.select?.value || 'cpp';
      const key = `code_${contestId}_${problemId}_${currentLang}`.toLowerCase();
      chrome.storage.local.get(key, (res) => {
        if (res[key] && res[key].code) {
          window.postMessage({ source: 'cb-react', action: 'setValue', code: res[key].code }, '*');
        }
      });
    };

    setTimeout(loadSavedCode, 500);

    // 2. Poll for editor changes to auto-save code
    const interval = setInterval(() => {
      const textarea = document.querySelector<HTMLTextAreaElement>('textarea[name="source"]');
      const currentLang = cfElements?.select?.value || 'cpp';
      if (textarea && textarea.value) {
        const key = `code_${contestId}_${problemId}_${currentLang}`.toLowerCase();
        chrome.storage.local.set({ [key]: { code: textarea.value, timestamp: Date.now() } });
      }
    }, 2000);

    // 3. Setup language select listener to restore language-specific code
    const onLangChange = () => {
      loadSavedCode();
    };
    cfElements?.select?.addEventListener('change', onLangChange);

    return () => {
      clearInterval(interval);
      cfElements?.select?.removeEventListener('change', onLangChange);
    };
  }, [contestId, problemId, cfElements]);

  // ── Toolbar Actions ──────────────────────────────────────────────────────
  const handleReset = () => {
    if (confirm('Are you sure you want to reset your editor code?')) {
      window.postMessage({ source: 'cb-react', action: 'reset' }, '*');
    }
  };

  const handleCopy = async () => {
    const textarea = document.querySelector<HTMLTextAreaElement>('textarea[name="source"]');
    if (textarea) {
      try {
        await navigator.clipboard.writeText(textarea.value);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {}
    }
  };

  const handleShowSettings = () => {
    window.postMessage({ source: 'cb-react', action: 'showSettings' }, '*');
  };

  // ── Poll submissions ─────────────────────────────────────────────────────
  const pollSubmissionVerdict = async () => {
    setIsPollingVerdict(true);
    setActiveTab('verdict');
    
    // Find username handle
    const profileLink = document.querySelector('a[href^="/profile/"]');
    const handle = profileLink ? profileLink.getAttribute('href')?.replace('/profile/', '') : null;
    
    const url = contestId
      ? `https://codeforces.com/contest/${contestId}/my`
      : `https://codeforces.com/submissions/${handle}`;

    let pollCount = 0;
    const interval = setInterval(async () => {
      pollCount++;
      try {
        const res = await fetch(url);
        const html = await res.text();
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');
        
        const row = doc.querySelector('tr[data-submission-id], .status-frame-datatable tr[submissionid]');
        if (row) {
          const submissionId = row.getAttribute('data-submission-id') || row.getAttribute('submissionid') || '';
          const verdictEl = row.querySelector('.verdict-accepted, .verdict-rejected, [class*="verdict-"], .status-cell');
          const timeEl = row.querySelector('.time-consumed, .time-consumed-cell');
          const memoryEl = row.querySelector('.memory-consumed, .memory-consumed-cell');
          
          let verdict = verdictEl?.textContent?.trim() || 'Testing...';
          verdict = verdict.replace(/\s+/g, ' ');

          const time = timeEl?.textContent?.trim() || '—';
          const memory = memoryEl?.textContent?.trim() || '—';

          setVerdictData({ id: submissionId, verdict, time, memory });

          const isFinal = !verdict.toLowerCase().includes('queue') && 
                          !verdict.toLowerCase().includes('running') && 
                          !verdict.toLowerCase().includes('testing');
          
          if (isFinal || pollCount > 40) {
            clearInterval(interval);
            setIsPollingVerdict(false);
          }
        }
      } catch (e) {
        console.error(e);
      }
    }, 1500);
  };

  // Setup click listener on submit button to trigger polling
  useEffect(() => {
    const onSubmitClick = () => {
      setTimeout(pollSubmissionVerdict, 1000);
    };
    cfElements?.submitBtn?.addEventListener('click', onSubmitClick);
    return () => {
      cfElements?.submitBtn?.removeEventListener('click', onSubmitClick);
    };
  }, [cfElements]);

  // ── Run Custom Test via background iframe ─────────────────────────────────
  const runCustomTest = () => {
    const iframe = document.querySelector<HTMLIFrameElement>('#cb-customtest-iframe');
    if (!iframe) {
      setTestResult({ status: 'error', output: 'Test runner not loaded. Reload the page.' });
      return;
    }

    const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!iframeDoc) {
      setTestResult({ status: 'error', output: 'Cross-origin block or iframe loading.' });
      return;
    }

    setTestResult({ status: 'running', output: '' });
    setActiveTab('result');

    // 1. Sync code
    const mainCode = document.querySelector<HTMLTextAreaElement>('textarea[name="source"]')?.value || '';
    const mainLang = cfElements?.select?.value || '54';

    // Set code in customtest page
    const aceSetScript = iframeDoc.createElement('script');
    aceSetScript.textContent = `
      try {
        var aceEditor = ace.edit(document.querySelector('.editor, #editor'));
        aceEditor.setValue(${JSON.stringify(mainCode)}, -1);
      } catch(e) {
        var ta = document.querySelector('textarea[name="source"]');
        if (ta) ta.value = ${JSON.stringify(mainCode)};
      }
    `;
    iframeDoc.documentElement.appendChild(aceSetScript);
    aceSetScript.remove();

    // Set language select
    const langSelect = iframeDoc.querySelector<HTMLSelectElement>('select[name="programTypeId"]');
    if (langSelect) {
      langSelect.value = mainLang;
      langSelect.dispatchEvent(new Event('change', { bubbles: true }));
    }

    // Set input
    const inputArea = iframeDoc.querySelector<HTMLTextAreaElement>('textarea[name="input"], #input');
    if (inputArea) {
      inputArea.value = testcaseInput;
      inputArea.dispatchEvent(new Event('input', { bubbles: true }));
    }

    // Click submit in iframe
    const runBtn = iframeDoc.querySelector<HTMLButtonElement>('input[type="submit"], .submit, #submit');
    if (runBtn) {
      runBtn.click();
      
      let pollCount = 0;
      const poll = setInterval(() => {
        pollCount++;
        const verdictEl = iframeDoc.querySelector('.custom-invocation-verdict') || iframeDoc.querySelector('#customInvocationVerdict');
        const outputEl = iframeDoc.querySelector('pre.output, #output');

        const verdict = verdictEl?.textContent?.trim() || '';
        const output = outputEl?.textContent?.trim() || '';

        if (verdict && !verdict.toLowerCase().includes('running') && !verdict.toLowerCase().includes('queue')) {
          clearInterval(poll);
          setTestResult({ status: 'done', output: output || 'No stdout output.', error: verdict });
        } else if (pollCount > 40) {
          clearInterval(poll);
          setTestResult({ status: 'done', output: 'Test execution timed out.' });
        }
      }, 1000);
    } else {
      setTestResult({ status: 'error', output: 'Custom test form submission error.' });
    }
  };

  // ── Vertical Resizer for bottom panel ─────────────────────────────────────
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!isResizing.current) return;
      const delta = startY.current - e.clientY;
      const newH = Math.max(160, Math.min(startH.current + delta, window.innerHeight * 0.7));
      setTestPanelHeight(newH);
      window.postMessage({ source: 'cb-react', action: 'resize' }, '*');
    };
    const onUp = () => {
      isResizing.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    return () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
  }, []);

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    isResizing.current = true;
    startY.current = e.clientY;
    startH.current = testPanelHeight;
    document.body.style.cursor = 'row-resize';
    document.body.style.userSelect = 'none';
  };

  // Load first example input by default
  useEffect(() => {
    if (examples.length > 0 && !testcaseInput) {
      setTestcaseInput(examples[0].input);
    }
  }, [examples]);

  return (
    <div className={`flex flex-col bg-[var(--bg-base)] h-full relative ${isFullscreen ? 'fixed inset-0 z-[999999]' : ''}`}>
      
      {/* Target form element gets appended inside this hidden container so DOM structure is completely preserved */}
      <div ref={formContainerRef} style={{ display: 'none' }} />

      {/* ── Toolbar Header ────────────────────────────────────────────── */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)] bg-[var(--bg-surface)] flex-shrink-0 gap-3">
        {/* Language select slot */}
        <div ref={selectContainerRef} className="cb-select-slot" />

        {/* Toolbar Buttons */}
        <div className="flex items-center gap-2">
          <button onClick={handleReset} className="p-2 rounded-lg border border-[var(--border)] bg-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] hover:bg-[var(--bg-hover)] transition-all" title="Reset Code">
            <RotateCw size={14} />
          </button>
          
          <button onClick={handleCopy} className="p-2 rounded-lg border border-[var(--border)] bg-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] hover:bg-[var(--bg-hover)] transition-all" title="Copy Code">
            {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
          </button>

          <button onClick={handleShowSettings} className="p-2 rounded-lg border border-[var(--border)] bg-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] hover:bg-[var(--bg-hover)] transition-all" title="Editor Settings">
            <Settings2 size={14} />
          </button>

          <button onClick={() => { setIsFullscreen(!isFullscreen); setTimeout(() => window.postMessage({ source: 'cb-react', action: 'resize' }, '*'), 200); }} className="p-2 rounded-lg border border-[var(--border)] bg-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] hover:bg-[var(--bg-hover)] transition-all" title="Fullscreen">
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </div>

      {/* ── Original CF Editor Host ────────────────────────────────────── */}
      <div ref={editorContainerRef} className="flex-1 min-h-0 bg-[var(--bg-editor)] relative">
        {!cfElements && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-8 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500">
              <Settings2 size={32} />
            </div>
            <div className="space-y-2">
              <h3 className="text-lg font-bold text-[var(--text-primary)]">Codeforces Editor Not Found</h3>
              <p className="text-sm text-[var(--text-muted)] max-w-sm leading-relaxed">
                We couldn't detect the Codeforces submit form. Make sure you are logged in to Codeforces.
              </p>
            </div>
            <a
              href="https://codeforces.com/enter"
              className="px-6 py-3 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-sm font-bold rounded-xl text-white shadow-lg transition-all"
            >
              Log In to Codeforces
            </a>
          </div>
        )}
      </div>

      {/* ── Resizable Bottom Panel ─────────────────────────────────────── */}
      <div className="flex flex-col border-t border-[var(--border)] bg-[var(--bg-surface)]" style={{ height: isTestPanelCollapsed ? '45px' : `${testPanelHeight}px` }}>
        {/* Resize Handle */}
        {!isTestPanelCollapsed && (
          <div ref={resizerRef} onMouseDown={startResize} className="h-1.5 w-full cursor-row-resize hover:bg-[var(--accent)] transition-colors group flex items-center justify-center">
            <div className="w-12 h-0.5 bg-[var(--border-hover)] rounded group-hover:bg-[var(--accent)]" />
          </div>
        )}

        {/* Tab Headers */}
        <div className="flex items-center justify-between px-6 py-2 border-b border-[var(--border)]">
          <div className="flex items-center gap-1">
            <button onClick={() => { setActiveTab('testcase'); setIsTestPanelCollapsed(false); }} className={`px-4 py-2 text-sm font-semibold border-b-2 transition-all ${activeTab === 'testcase' && !isTestPanelCollapsed ? 'border-[var(--accent)] text-[var(--text-primary)]' : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]'}`}>
              Testcase
            </button>
            <button onClick={() => { setActiveTab('result'); setIsTestPanelCollapsed(false); }} className={`px-4 py-2 text-sm font-semibold border-b-2 transition-all ${activeTab === 'result' && !isTestPanelCollapsed ? 'border-[var(--accent)] text-[var(--text-primary)]' : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]'}`}>
              Test Result
            </button>
            <button onClick={() => { setActiveTab('verdict'); setIsTestPanelCollapsed(false); }} className={`px-4 py-2 text-sm font-semibold border-b-2 transition-all ${activeTab === 'verdict' && !isTestPanelCollapsed ? 'border-[var(--accent)] text-[var(--text-primary)]' : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)]'}`}>
              Verdict
            </button>
          </div>

          <div className="flex items-center gap-3">
            <button onClick={runCustomTest} className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[var(--bg-hover)] border border-[var(--border)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-hover)] transition-all">
              <Play size={12} />
              Run
            </button>
            
            {/* Native CF Submit button slot */}
            <div ref={submitContainerRef} className="cb-submit-slot" />

            <button onClick={() => setIsTestPanelCollapsed(!isTestPanelCollapsed)} className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors">
              <ChevronUp size={16} style={{ transform: isTestPanelCollapsed ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
            </button>
          </div>
        </div>

        {/* Tab Contents */}
        {!isTestPanelCollapsed && (
          <div className="flex-1 overflow-hidden p-6 bg-[var(--bg-base)]">
            {activeTab === 'testcase' && (
              <div className="flex flex-col h-full gap-2">
                <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Custom Testcase Input</span>
                <textarea
                  value={testcaseInput}
                  onChange={(e) => setTestcaseInput(e.target.value)}
                  className="flex-1 bg-[var(--bg-editor)] border border-[var(--border)] rounded-xl p-4 text-sm font-mono text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)] resize-none"
                  placeholder="Enter test input..."
                />
              </div>
            )}

            {activeTab === 'result' && (
              <div className="h-full overflow-y-auto cb-scrollbar space-y-4">
                {testResult.status === 'idle' && (
                  <div className="flex flex-col items-center justify-center h-full gap-2 text-[var(--text-muted)]">
                    <Play size={24} className="opacity-40" />
                    <span className="text-sm">Click Run to execute custom test</span>
                  </div>
                )}
                {testResult.status === 'running' && (
                  <div className="flex flex-col items-center justify-center h-full gap-3">
                    <div className="w-8 h-8 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
                    <span className="text-sm text-[var(--accent)] font-semibold">Running test case on Codeforces...</span>
                  </div>
                )}
                {testResult.status === 'done' && (
                  <div className="space-y-4">
                    {testResult.error && (
                      <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-400 text-xs font-bold font-mono">
                        {testResult.error}
                      </div>
                    )}
                    <div className="space-y-2">
                      <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider block">Standard Output</span>
                      <pre className="p-4 bg-[var(--bg-editor)] border border-[var(--border)] rounded-xl text-sm font-mono text-[var(--text-primary)] whitespace-pre overflow-x-auto">
                        {testResult.output}
                      </pre>
                    </div>
                  </div>
                )}
                {testResult.status === 'error' && (
                  <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/25 text-red-400 text-sm font-mono">
                    {testResult.output}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'verdict' && (
              <div className="h-full flex flex-col justify-center">
                {!verdictData && !isPollingVerdict ? (
                  <div className="text-center text-[var(--text-muted)] py-8">
                    <CheckCircle2 size={24} className="mx-auto mb-2 opacity-40" />
                    <p className="text-sm">No submission verdict requested. Click Submit to post code.</p>
                  </div>
                ) : (
                  <div className="p-6 bg-[var(--bg-surface)] border border-[var(--border)] rounded-2xl space-y-4 max-w-lg mx-auto w-full">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[var(--text-muted)] uppercase">Submission ID</span>
                      <span className="text-xs font-mono font-bold text-[var(--text-primary)]">#{verdictData?.id || 'Pending'}</span>
                    </div>
                    <div className="flex items-center justify-between border-t border-[var(--border)] pt-3">
                      <span className="text-xs font-bold text-[var(--text-muted)] uppercase">Verdict</span>
                      <span className={`text-sm font-bold ${
                        verdictData?.verdict?.toLowerCase().includes('accepted') || verdictData?.verdict?.toLowerCase().includes('ok')
                          ? 'text-emerald-400'
                          : verdictData?.verdict?.toLowerCase().includes('queue') || verdictData?.verdict?.toLowerCase().includes('run')
                          ? 'text-blue-400 animate-pulse'
                          : 'text-red-400'
                      }`}>
                        {verdictData?.verdict || 'In Queue...'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-4 border-t border-[var(--border)] pt-3">
                      <div>
                        <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase block">Time</span>
                        <span className="text-xs font-bold text-[var(--text-primary)]">{verdictData?.time || '—'}</span>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-[var(--text-muted)] uppercase block">Memory</span>
                        <span className="text-xs font-bold text-[var(--text-primary)]">{verdictData?.memory || '—'}</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
