console.log("[CodeBridge] Content script loaded");

import React, { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom/client';
import '../index.css';
import { parseProblem, ParsedProblem } from '../parser/codeforces';

// ══════════════════════════════════════════════════════════════
// 1. Theme and Storage Helpers
// ══════════════════════════════════════════════════════════════
const getStoredTheme = (): 'dark' | 'light' => {
  try {
    const val = localStorage.getItem('cb-theme');
    return val === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
};

const setStoredTheme = (theme: 'dark' | 'light') => {
  try {
    localStorage.setItem('cb-theme', theme);
  } catch {}
};

interface CFElements {
  form: HTMLFormElement;
  select: HTMLSelectElement;
  editor: HTMLElement | null; // Editor is optional
  submitBtn: HTMLInputElement | HTMLButtonElement;
}

// ══════════════════════════════════════════════════════════════
// 2. React Root App Component
// ══════════════════════════════════════════════════════════════
interface WorkspaceShellProps {
  parsed: ParsedProblem | null;
  cfElements: CFElements | null;
  contestId: string;
  problemId: string;
  onToggleOriginal: () => void;
  formContainerRef: React.RefObject<HTMLDivElement>;
  selectContainerRef: React.RefObject<HTMLDivElement>;
  editorContainerRef: React.RefObject<HTMLDivElement>;
  submitContainerRef: React.RefObject<HTMLDivElement>;
}

const WorkspaceShell: React.FC<WorkspaceShellProps> = ({
  parsed,
  cfElements,
  contestId,
  problemId,
  onToggleOriginal,
  formContainerRef,
  selectContainerRef,
  editorContainerRef,
  submitContainerRef
}) => {
  const [theme, setTheme] = useState<'dark' | 'light'>(getStoredTheme());
  const [leftWidth, setLeftWidth] = useState(45);
  const [bottomHeight, setBottomHeight] = useState(240);
  const [activeTab, setActiveTab] = useState<'testcase' | 'result' | 'verdict'>('testcase');
  const [isBottomCollapsed, setIsBottomCollapsed] = useState(false);

  // Custom text editor fallback for pages without native editors
  const [fallbackCode, setFallbackCode] = useState('// Write your solution here...\n');

  // Custom run results
  const [testcaseInput, setTestcaseInput] = useState('');
  const [testResult, setTestResult] = useState<{ status: 'idle' | 'running' | 'done' | 'error'; output: string; error?: string }>({
    status: 'idle', output: ''
  });

  // Submission results
  const [verdictData, setVerdictData] = useState<{ id: string; verdict: string; time: string; memory: string } | null>(null);
  const [isPollingVerdict, setIsPollingVerdict] = useState(false);

  // Settings
  const [settings, setSettings] = useState<any>(null);

  // AI Insights states
  const [aiProblem, setAiProblem] = useState<any>(null);
  const [aiStatus, setAiStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [aiError, setAiError] = useState('');
  const [showStoryFree, setShowStoryFree] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const rightContainerRef = useRef<HTMLDivElement>(null);
  const isResizingCol = useRef(false);
  const isResizingRow = useRef(false);

  // Keep a mutable ref of fallbackCode so interval doesn't trigger effect re-run
  const fallbackCodeRef = useRef(fallbackCode);
  useEffect(() => {
    fallbackCodeRef.current = fallbackCode;
  }, [fallbackCode]);

  // Swap theme attribute on document root
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    setStoredTheme(theme);
  }, [theme]);

  // Load first example input by default
  useEffect(() => {
    if (parsed && parsed.examples && parsed.examples.length > 0) {
      setTestcaseInput(parsed.examples[0].input);
    }
  }, [parsed]);

  // Load Settings and AI Cache on mount
  useEffect(() => {
    chrome.storage.local.get('settings', (res) => {
      setSettings(res.settings || {});
    });

    const aiKey = `cache_${contestId}_${problemId}_ai`.toLowerCase();
    chrome.storage.local.get(aiKey, (res) => {
      if (res[aiKey]) {
        setAiProblem(res[aiKey]);
        setAiStatus('success');
        setShowStoryFree(true);
      }
    });
  }, [contestId, problemId]);

  // Col / Row resizer mousemove listeners
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isResizingCol.current && containerRef.current) {
        const containerRect = containerRef.current.getBoundingClientRect();
        const newWidth = ((e.clientX - containerRect.left) / containerRect.width) * 100;
        setLeftWidth(Math.max(25, Math.min(newWidth, 75)));
      }
      if (isResizingRow.current && rightContainerRef.current) {
        const containerRect = rightContainerRef.current.getBoundingClientRect();
        const newHeight = containerRect.bottom - e.clientY;
        setBottomHeight(Math.max(120, Math.min(newHeight, containerRect.height - 80)));
      }
    };

    const handleMouseUp = () => {
      isResizingCol.current = false;
      isResizingRow.current = false;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  const handleColMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    isResizingCol.current = true;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };

  const handleRowMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    isResizingRow.current = true;
    document.body.style.cursor = 'row-resize';
    document.body.style.userSelect = 'none';
  };

  // ── Reparent native elements on mount ─────────────────────────────
  useEffect(() => {
    if (cfElements) {
      const { form, select, editor, submitBtn } = cfElements;
      
      if (formContainerRef.current) formContainerRef.current.appendChild(form);
      if (selectContainerRef.current) selectContainerRef.current.appendChild(select);
      if (submitContainerRef.current) submitContainerRef.current.appendChild(submitBtn);

      if (editor && editorContainerRef.current) {
        editorContainerRef.current.appendChild(editor);
        // Trigger Ace editor resize inside page context
        window.postMessage({ source: 'cb-react', action: 'resize' }, '*');
      }
    }
  }, [cfElements]);

  // ── Load Saved Code per Language ──────────────────────────────────
  useEffect(() => {
    if (!cfElements) return;

    const loadSavedCode = () => {
      const lang = cfElements.select.value;
      const key = `code_${contestId}_${problemId}_${lang}`.toLowerCase();
      chrome.storage.local.get(key, (res) => {
        if (res[key] && res[key].code) {
          if (cfElements.editor) {
            window.postMessage({ source: 'cb-react', action: 'setValue', code: res[key].code }, '*');
          } else {
            setFallbackCode(res[key].code);
          }
        } else {
          const starter = `// Solution in Language: ${cfElements.select.options[cfElements.select.selectedIndex]?.text || 'C++'}\n\n`;
          if (!cfElements.editor) {
            setFallbackCode(starter);
          }
        }
      });
    };

    // Load after component settles
    setTimeout(loadSavedCode, 400);

    cfElements.select.addEventListener('change', loadSavedCode);
    return () => {
      cfElements.select.removeEventListener('change', loadSavedCode);
    };
  }, [cfElements, contestId, problemId]);

  // ── Auto-save Code loop (uses fallbackCodeRef) ────────────────────
  useEffect(() => {
    if (!cfElements) return;

    const interval = setInterval(() => {
      const code = cfElements.editor
        ? (document.querySelector<HTMLTextAreaElement>('textarea[name="source"]')?.value || '')
        : fallbackCodeRef.current;

      if (code && code.trim().length > 0 && !code.startsWith('// Solution in Language:')) {
        const lang = cfElements.select.value;
        const key = `code_${contestId}_${problemId}_${lang}`.toLowerCase();
        chrome.storage.local.set({ [key]: { code, timestamp: Date.now() } });
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [cfElements, contestId, problemId]);

  // ── Submissions Verdict Polling ────────────────────────────────────
  const pollSubmissionVerdict = async () => {
    setIsPollingVerdict(true);
    setActiveTab('verdict');
    setIsBottomCollapsed(false);

    const profile = document.querySelector('a[href^="/profile/"]');
    const handle = profile ? profile.getAttribute('href')?.replace('/profile/', '') : null;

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
          const id = row.getAttribute('data-submission-id') || row.getAttribute('submissionid') || '';
          const verdictEl = row.querySelector('.verdict-accepted, .verdict-rejected, [class*="verdict-"], .status-cell');
          const timeEl = row.querySelector('.time-consumed, .time-consumed-cell');
          const memoryEl = row.querySelector('.memory-consumed, .memory-consumed-cell');

          let verdict = verdictEl?.textContent?.trim() || 'Testing...';
          verdict = verdict.replace(/\s+/g, ' ');

          const time = timeEl?.textContent?.trim() || '—';
          const memory = memoryEl?.textContent?.trim() || '—';

          setVerdictData({ id, verdict, time, memory });

          const isFinal = !verdict.toLowerCase().includes('queue') &&
                          !verdict.toLowerCase().includes('run') &&
                          !verdict.toLowerCase().includes('testing');

          if (isFinal || pollCount > 40) {
            clearInterval(interval);
            setIsPollingVerdict(false);
          }
        }
      } catch (err) {
        console.error("[CodeBridge] Verdict poll failed:", err);
      }
    }, 1500);
  };

  // ── Programmatic Form Submission ──────────────────────────────────
  useEffect(() => {
    if (!cfElements) return;

    const onSubmitClick = (e: MouseEvent) => {
      e.preventDefault();

      // If we are using the fallback editor (no native editor), attach the code string as a File to the file input
      if (!cfElements.editor) {
        const fileInput = cfElements.form.querySelector('input[type="file"]') as HTMLInputElement;
        if (fileInput) {
          const file = new File([fallbackCodeRef.current], "solution.cpp", { type: "text/plain" });
          const dataTransfer = new DataTransfer();
          dataTransfer.items.add(file);
          fileInput.files = dataTransfer.files;
          console.log("[CodeBridge] Form code attached as file:", file.size, "bytes");
        }
      }

      // Sync select dropdowns
      const formSelect = cfElements.form.querySelector('select[name="programTypeId"]') as HTMLSelectElement;
      if (formSelect) {
        formSelect.value = cfElements.select.value;
      }

      console.log("[CodeBridge] Programmatically triggering native form submit.");
      cfElements.form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      cfElements.form.submit();

      // Start verdict polling
      setTimeout(pollSubmissionVerdict, 1000);
    };

    cfElements.submitBtn.addEventListener('click', onSubmitClick);
    return () => {
      cfElements.submitBtn.removeEventListener('click', onSubmitClick);
    };
  }, [cfElements]);

  // ── Run Custom Test via background Iframe ─────────────────────────
  const runCustomTest = () => {
    const iframe = document.querySelector<HTMLIFrameElement>('#cb-customtest-iframe');
    if (!iframe) {
      setTestResult({ status: 'error', output: 'Custom test system not loaded. Reload the page.' });
      return;
    }

    const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!iframeDoc) {
      setTestResult({ status: 'error', output: 'Unable to access custom test iframe.' });
      return;
    }

    setTestResult({ status: 'running', output: '' });
    setActiveTab('result');
    setIsBottomCollapsed(false);

    // Sync parameters
    const code = cfElements?.editor 
      ? (document.querySelector<HTMLTextAreaElement>('textarea[name="source"]')?.value || '')
      : fallbackCodeRef.current;
    const lang = cfElements?.select?.value || '54';

    // Inject code into iframe Ace editor
    const aceSetScript = iframeDoc.createElement('script');
    aceSetScript.textContent = `
      try {
        var aceEditor = ace.edit(document.querySelector('.editor, #editor'));
        aceEditor.setValue(${JSON.stringify(code)}, -1);
      } catch(e) {
        var ta = document.querySelector('textarea[name="source"]');
        if (ta) ta.value = ${JSON.stringify(code)};
      }
    `;
    iframeDoc.documentElement.appendChild(aceSetScript);
    aceSetScript.remove();

    // Set select language
    const langSelect = iframeDoc.querySelector<HTMLSelectElement>('select[name="programTypeId"]');
    if (langSelect) {
      langSelect.value = lang;
      langSelect.dispatchEvent(new Event('change', { bubbles: true }));
    }

    // Set input testcase
    const inputArea = iframeDoc.querySelector<HTMLTextAreaElement>('textarea[name="input"], #input');
    if (inputArea) {
      inputArea.value = testcaseInput;
      inputArea.dispatchEvent(new Event('input', { bubbles: true }));
    }

    // Click submit inside customtest page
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
          setTestResult({ status: 'done', output: 'Custom execution timed out.' });
        }
      }, 1000);
    } else {
      setTestResult({ status: 'error', output: 'Run button not found in Codeforces background page.' });
    }
  };

  // ── AI Insights Generation ────────────────────────────────────────
  const generateAI = async () => {
    if (!parsed) return;
    setAiStatus('loading');
    setAiError('');

    try {
      chrome.storage.local.get('settings', async (res) => {
        const currentSettings = res.settings || {};
        const provider = currentSettings.aiProvider || 'gemini';
        const apiKey = currentSettings.apiKey || '';

        if (!apiKey && provider !== 'chrome-prompt') {
          setAiStatus('error');
          setAiError('Gemini API Key is missing. Configure it in Settings.');
          return;
        }

        chrome.runtime.sendMessage({
          type: 'FETCH_AI_SUMMARY',
          problem: parsed,
          settings: currentSettings
        }, (response) => {
          if (response && response.success) {
            setAiProblem(response.data);
            setAiStatus('success');
            setShowStoryFree(true);
            const aiKey = `cache_${contestId}_${problemId}_ai`.toLowerCase();
            chrome.storage.local.set({ [aiKey]: response.data });
          } else {
            setAiStatus('error');
            setAiError(response?.error || 'Failed to generate AI insights.');
          }
        });
      });
    } catch (err: any) {
      setAiStatus('error');
      setAiError(err.message || 'Failed to generate AI insights.');
    }
  };

  // ── Secondary Controls ────────────────────────────────────────────
  const handleReset = () => {
    if (confirm('Are you sure you want to reset your editor?')) {
      if (cfElements?.editor) {
        window.postMessage({ source: 'cb-react', action: 'reset' }, '*');
      } else {
        setFallbackCode('');
      }
    }
  };

  const handleCopyCode = async () => {
    const code = cfElements?.editor
      ? (document.querySelector<HTMLTextAreaElement>('textarea[name="source"]')?.value || '')
      : fallbackCode;
    if (code) {
      try {
        await navigator.clipboard.writeText(code);
        alert('Code copied to clipboard!');
      } catch {}
    }
  };

  const handleSettings = () => {
    if (cfElements?.editor) {
      window.postMessage({ source: 'cb-react', action: 'showSettings' }, '*');
    } else {
      alert('Settings are only available for native Codeforces Ace Editor.');
    }
  };

  const openOptionsPage = () => {
    window.open(chrome.runtime.getURL('options.html'));
  };

  return (
    <div className="cb-workspace-container">
      
      {/* Target container to host the adopted Codeforces form */}
      <div ref={formContainerRef} style={{ display: 'none' }} />

      {/* ── Top Navigation Bar ─────────────────────────────────── */}
      <div 
        style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '0 24px', height: '50px', background: 'var(--bg-surface)',
          borderBottom: '1px solid var(--border)', flexShrink: 0
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '28px', height: '28px', borderRadius: '6px',
            background: 'linear-gradient(135deg, #2f81f7, #7c3aed)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontWeight: 800, fontSize: '10px', color: '#fff'
          }}>CB</div>
          <span style={{ fontSize: '10px', fontWeight: 800, letterSpacing: '2px', color: 'var(--text-primary)' }}>
            CODEBRIDGE
          </span>
        </div>

        <div className="cb-toggle-container">
          <button className="cb-toggle-btn active">⚡ CodeBridge</button>
          <button className="cb-toggle-btn" onClick={onToggleOriginal}>📄 Original</button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button 
            className="cb-nav-button" 
            title="Toggle Theme"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          >
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
        </div>
      </div>

      {/* ── Main Split Viewport ────────────────────────────────── */}
      <div ref={containerRef} style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        
        {/* Left Panel: Problem Statement */}
        <div 
          className="cb-scrollbar"
          style={{
            width: `${leftWidth}%`, flexShrink: 0, overflowY: 'auto',
            padding: 'var(--spacing-card-padding)', background: 'var(--bg-base)'
          }}
        >
          {/* ⚡ AI Insights Header / Card */}
          <div className="cb-card" style={{ borderColor: 'rgba(124, 58, 237, 0.4)', background: 'rgba(124, 58, 237, 0.02)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="cb-section-title" style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#a78bfa' }}>
                ✨ AI Problem restructurer
              </span>
              {aiStatus === 'success' && aiProblem && (
                <div className="cb-toggle-container">
                  <button 
                    className={`cb-toggle-btn ${showStoryFree ? 'active' : ''}`}
                    onClick={() => setShowStoryFree(true)}
                  >
                    Story-Free
                  </button>
                  <button 
                    className={`cb-toggle-btn ${!showStoryFree ? 'active' : ''}`}
                    onClick={() => setShowStoryFree(false)}
                  >
                    Original
                  </button>
                </div>
              )}
            </div>

            {aiStatus === 'idle' && (
              <div style={{ marginTop: '12px' }}>
                <p className="cb-caption" style={{ marginBottom: '14px', fontSize: '13px' }}>
                  Generate story-free interview description, time/space complexity analysis, pattern deductions, and hints using AI.
                </p>
                {settings?.apiKey || settings?.aiProvider === 'chrome-prompt' ? (
                  <button onClick={generateAI} style={{ padding: '8px 16px', background: 'linear-gradient(135deg, #2f81f7, #7c3aed)', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 600 }}>
                    ⚡ Restructure Problem with AI
                  </button>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <div style={{ padding: '8px 12px', borderRadius: '6px', background: 'rgba(245,158,11,0.1)', color: '#f59e0b', fontSize: '12px', fontWeight: 'bold' }}>
                      Gemini API key is required. Add it in the options page to restructure.
                    </div>
                    <button onClick={openOptionsPage} style={{ alignSelf: 'flex-start', padding: '6px 12px', background: 'var(--bg-hover)', color: 'var(--text-primary)', border: '1px solid var(--border)', borderRadius: '6px', cursor: 'pointer', fontSize: '11px', fontWeight: 600 }}>
                      Configure API Key
                    </button>
                  </div>
                )}
              </div>
            )}

            {aiStatus === 'loading' && (
              <div style={{ marginTop: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span className="cb-caption" style={{ color: 'var(--accent)' }}>Analyzing problem structure and building story-free description...</span>
              </div>
            )}

            {aiStatus === 'error' && (
              <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ padding: '8px 12px', borderRadius: '6px', background: 'rgba(239,68,68,0.1)', color: '#ef4444', fontSize: '12px', fontWeight: 'bold' }}>
                  {aiError}
                </div>
                <button onClick={generateAI} style={{ alignSelf: 'flex-start', padding: '6px 12px', background: 'var(--bg-hover)', color: 'var(--text-primary)', border: '1px solid var(--border)', borderRadius: '6px', cursor: 'pointer', fontSize: '11px', fontWeight: 600 }}>
                  Retry Restructuring
                </button>
              </div>
            )}

            {aiStatus === 'success' && aiProblem && (
              <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '14px', borderTop: '1px solid var(--border)', paddingTop: '16px' }}>
                <div>
                  <span className="cb-caption">Complexity Goals</span>
                  <p className="cb-body-text" style={{ fontWeight: 'bold', color: 'var(--text-primary)', marginTop: '4px' }}>
                    {aiProblem.expectedComplexity || 'Time: O(N), Space: O(1)'}
                  </p>
                </div>
                <div>
                  <span className="cb-caption">Algorithmic Pattern</span>
                  <p className="cb-body-text" style={{ marginTop: '4px', fontSize: '14px', color: 'var(--text-secondary)' }}>
                    {aiProblem.pattern}
                  </p>
                </div>
                <div>
                  <button 
                    onClick={() => setShowHint(!showHint)}
                    style={{ background: 'transparent', border: '1px solid var(--border)', color: '#a78bfa', padding: '6px 12px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 600 }}
                  >
                    {showHint ? 'Hide Hint' : 'Show Hint'}
                  </button>
                  {showHint && (
                    <div style={{ marginTop: '10px', padding: '12px', background: 'var(--bg-hover)', borderRadius: '8px', border: '1px solid var(--border)', fontSize: '14px', color: 'var(--text-secondary)', lineHeight: '1.5' }}>
                      {aiProblem.hint}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {parsed ? (
            <div>
              {/* Problem Info */}
              <div className="cb-card">
                <h1 className="cb-title">{parsed.title}</h1>
                <div style={{ display: 'flex', gap: '12px', marginTop: '12px', flexWrap: 'wrap' }}>
                  {parsed.rating && (
                    <span style={{
                      padding: '4px 10px', borderRadius: '6px', fontSize: '12px', fontWeight: 700,
                      background: parsed.rating >= 1900 ? 'rgba(239,68,68,0.15)' : parsed.rating >= 1500 ? 'rgba(245,158,11,0.15)' : 'rgba(34,197,94,0.15)',
                      color: parsed.rating >= 1900 ? '#ef4444' : parsed.rating >= 1500 ? '#f59e0b' : '#22c55e',
                      border: '1px solid currentColor'
                    }}>
                      Rating: {parsed.rating}
                    </span>
                  )}
                  {(aiProblem?.topics || parsed.tags).map((tag: string, idx: number) => (
                    <span key={idx} style={{
                      padding: '4px 10px', borderRadius: '6px', fontSize: '11px', fontWeight: 600,
                      background: 'var(--bg-hover)', color: 'var(--text-secondary)',
                      border: '1px solid var(--border)'
                    }}>
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              {/* Limits specs */}
              <div className="cb-card" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div>
                  <span className="cb-caption">Time Limit</span>
                  <p className="cb-body-text" style={{ fontWeight: 'bold', marginTop: '4px' }}>{parsed.timeLimit || '—'}</p>
                </div>
                <div>
                  <span className="cb-caption">Memory Limit</span>
                  <p className="cb-body-text" style={{ fontWeight: 'bold', marginTop: '4px' }}>{parsed.memoryLimit || '—'}</p>
                </div>
              </div>

              {/* Statement Description */}
              <div className="cb-card">
                <h2 className="cb-section-title" style={{ marginBottom: '16px' }}>Description</h2>
                {showStoryFree && aiProblem ? (
                  <p className="cb-body-text" style={{ whiteSpace: 'pre-wrap' }}>{aiProblem.description}</p>
                ) : (
                  <div 
                    className="cb-body-text cf-content"
                    dangerouslySetInnerHTML={{ __html: parsed.statementHtml }}
                  />
                )}
              </div>

              {/* Input details */}
              {parsed.inputSpecificationHtml && (
                <div className="cb-card">
                  <h2 className="cb-section-title" style={{ marginBottom: '16px' }}>Input Specification</h2>
                  <div 
                    className="cb-body-text cf-content"
                    dangerouslySetInnerHTML={{ __html: parsed.inputSpecificationHtml }}
                  />
                </div>
              )}

              {/* Output details */}
              {parsed.outputSpecificationHtml && (
                <div className="cb-card">
                  <h2 className="cb-section-title" style={{ marginBottom: '16px' }}>Output Specification</h2>
                  <div 
                    className="cb-body-text cf-content"
                    dangerouslySetInnerHTML={{ __html: parsed.outputSpecificationHtml }}
                  />
                </div>
              )}

              {/* Examples */}
              {parsed.examples && parsed.examples.length > 0 && (
                <div className="cb-card">
                  <h2 className="cb-section-title" style={{ marginBottom: '16px' }}>Examples</h2>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    {parsed.examples.map((ex, idx) => (
                      <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '16px', background: 'var(--bg-hover)', borderRadius: '8px', border: '1px solid var(--border)' }}>
                        <span style={{ fontSize: '12px', fontWeight: 800, color: 'var(--accent)' }}>Example {idx + 1}</span>
                        <div>
                          <span className="cb-caption">Input</span>
                          <pre className="cb-code" style={{ marginTop: '4px' }}>{ex.input}</pre>
                        </div>
                        <div style={{ marginTop: '8px' }}>
                          <span className="cb-caption">Output</span>
                          <pre className="cb-code" style={{ marginTop: '4px' }}>{ex.output}</pre>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Note */}
              {parsed.noteHtml && (
                <div className="cb-card">
                  <h2 className="cb-section-title" style={{ marginBottom: '16px' }}>Note</h2>
                  <div 
                    className="cb-body-text cf-content"
                    dangerouslySetInnerHTML={{ __html: parsed.noteHtml }}
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="cb-card" style={{ border: '1px solid rgba(239,68,68,0.3)', background: 'rgba(239,68,68,0.05)' }}>
              <h1 className="cb-title" style={{ color: '#ef4444' }}>Parsing Fallback</h1>
              <p className="cb-body-text" style={{ marginTop: '12px' }}>
                We were unable to parse the problem statement. Use the Original toggle to view raw Codeforces details.
              </p>
            </div>
          )}
        </div>

        {/* Resizer bar */}
        <div 
          onMouseDown={handleColMouseDown}
          style={{
            width: '6px', background: 'var(--border)', cursor: 'col-resize',
            position: 'relative', flexShrink: 0
          }}
        >
          <div style={{
            position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
            width: '4px', height: '40px', borderRadius: '2px', background: 'var(--border-hover)'
          }} />
        </div>

        {/* Right Panel: Editor & Test Panel */}
        <div 
          ref={rightContainerRef}
          style={{ display: 'flex', flex: 1, flexDirection: 'column', overflow: 'hidden' }}
        >
          {/* Upper Editor Area */}
          <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', background: 'var(--bg-editor)' }}>
            {/* Toolbar */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 24px', borderBottom: '1px solid var(--border)', background: 'var(--bg-surface)', flexShrink: 0 }}>
              <div ref={selectContainerRef} className="cb-select-slot" />
              
              <div style={{ display: 'flex', gap: '8px' }}>
                <button onClick={handleReset} style={{ background: 'transparent', border: '1px solid var(--border)', color: 'var(--text-secondary)', padding: '5px 10px', borderRadius: '6px', cursor: 'pointer', fontSize: '11px' }}>Reset</button>
                <button onClick={handleCopyCode} style={{ background: 'transparent', border: '1px solid var(--border)', color: 'var(--text-secondary)', padding: '5px 10px', borderRadius: '6px', cursor: 'pointer', fontSize: '11px' }}>Copy</button>
                <button onClick={handleSettings} style={{ background: 'transparent', border: '1px solid var(--border)', color: 'var(--text-secondary)', padding: '5px 10px', borderRadius: '6px', cursor: 'pointer', fontSize: '11px' }}>Settings</button>
              </div>
            </div>

            {/* Adopted Editor container or Fallback Textarea */}
            <div ref={editorContainerRef} style={{ flex: 1, minHeight: 0, position: 'relative', display: 'flex', flexDirection: 'column' }}>
              {!cfElements && (
                <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px', textAlign: 'center' }}>
                  <p className="cb-body-text" style={{ marginBottom: '16px' }}>
                    We couldn't detect the Codeforces submit form. Make sure you are logged in to Codeforces.
                  </p>
                  <a href="https://codeforces.com/enter" style={{ padding: '10px 20px', background: 'var(--accent)', color: 'white', fontWeight: 'bold', borderRadius: '8px', textDecoration: 'none' }}>
                    Log In to Codeforces
                  </a>
                </div>
              )}
              {cfElements && !cfElements.editor && (
                <textarea
                  className="cb-scrollbar"
                  value={fallbackCode}
                  onChange={(e) => setFallbackCode(e.target.value)}
                  style={{
                    flex: 1, border: 'none', background: 'var(--bg-editor)',
                    color: 'var(--text-primary)', fontFamily: "'JetBrains Mono', monospace",
                    fontSize: '15px', lineHeight: '1.6', padding: '24px', outline: 'none',
                    resize: 'none', width: '100%', boxSizing: 'border-box'
                  }}
                  placeholder="// Write your solution here..."
                />
              )}
            </div>
          </div>

          {/* Bottom Panel */}
          <div 
            style={{
              height: isBottomCollapsed ? '42px' : `${bottomHeight}px`,
              background: 'var(--bg-surface)', borderTop: '1px solid var(--border)',
              display: 'flex', flexDirection: 'column', flexShrink: 0
            }}
          >
            {!isBottomCollapsed && (
              <div 
                onMouseDown={handleRowMouseDown}
                style={{ height: '4px', cursor: 'row-resize', background: 'var(--border)', width: '100%' }}
              />
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 24px', borderBottom: '1px solid var(--border)', flexShrink: 0 }}>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button 
                  onClick={() => { setActiveTab('testcase'); setIsBottomCollapsed(false); }}
                  style={{ padding: '6px 12px', background: activeTab === 'testcase' ? 'var(--bg-hover)' : 'transparent', color: activeTab === 'testcase' ? 'var(--text-primary)' : 'var(--text-muted)', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 600, fontSize: '13px' }}
                >
                  Testcase
                </button>
                <button 
                  onClick={() => { setActiveTab('result'); setIsBottomCollapsed(false); }}
                  style={{ padding: '6px 12px', background: activeTab === 'result' ? 'var(--bg-hover)' : 'transparent', color: activeTab === 'result' ? 'var(--text-primary)' : 'var(--text-muted)', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 600, fontSize: '13px' }}
                >
                  Test Result
                </button>
                <button 
                  onClick={() => { setActiveTab('verdict'); setIsBottomCollapsed(false); }}
                  style={{ padding: '6px 12px', background: activeTab === 'verdict' ? 'var(--bg-hover)' : 'transparent', color: activeTab === 'verdict' ? 'var(--text-primary)' : 'var(--text-muted)', border: 'none', borderRadius: '4px', cursor: 'pointer', fontWeight: 600, fontSize: '13px' }}
                >
                  Verdict
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {cfElements && (
                  <button onClick={runCustomTest} style={{ padding: '6px 16px', background: 'var(--bg-hover)', color: 'var(--text-primary)', border: '1px solid var(--border)', borderRadius: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 600 }}>Run</button>
                )}
                
                {/* Reparented CF Submit button slot */}
                <div ref={submitContainerRef} className="cb-submit-slot" />

                <button 
                  onClick={() => setIsBottomCollapsed(!isBottomCollapsed)}
                  style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: 'var(--text-muted)' }}
                >
                  {isBottomCollapsed ? '▲' : '▼'}
                </button>
              </div>
            </div>

            {!isBottomCollapsed && (
              <div className="cb-scrollbar" style={{ flex: 1, overflowY: 'auto', padding: '16px 24px', background: 'var(--bg-base)' }}>
                {activeTab === 'testcase' && (
                  <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: '8px' }}>
                    <span className="cb-caption">Custom Testcase Input</span>
                    <textarea 
                      value={testcaseInput}
                      onChange={(e) => setTestcaseInput(e.target.value)}
                      style={{ flex: 1, border: '1px solid var(--border)', background: 'var(--bg-editor)', color: 'var(--text-primary)', fontFamily: 'monospace', borderRadius: '8px', padding: '12px', outline: 'none', resize: 'none' }}
                      placeholder="Write custom input details..."
                    />
                  </div>
                )}
                {activeTab === 'result' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {testResult.status === 'idle' && <p className="cb-body-text" style={{ fontStyle: 'italic' }}>No custom run output. Click Run to execute code.</p>}
                    {testResult.status === 'running' && <p className="cb-body-text" style={{ color: 'var(--accent)', fontWeight: 'bold' }}>Executing custom run on Codeforces...</p>}
                    {testResult.status === 'done' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        {testResult.error && <div style={{ padding: '8px 12px', borderRadius: '6px', background: 'rgba(245,158,11,0.1)', color: '#f59e0b', fontSize: '12px', fontWeight: 'bold' }}>{testResult.error}</div>}
                        <span className="cb-caption">Standard Output</span>
                        <pre className="cb-code" style={{ marginTop: '0' }}>{testResult.output}</pre>
                      </div>
                    )}
                    {testResult.status === 'error' && <p className="cb-body-text" style={{ color: '#ef4444' }}>{testResult.output}</p>}
                  </div>
                )}
                {activeTab === 'verdict' && (
                  <div style={{ display: 'flex', justifyContent: 'center', height: '100%', alignItems: 'center' }}>
                    {!verdictData && !isPollingVerdict ? (
                      <p className="cb-body-text" style={{ fontStyle: 'italic' }}>No submission verdict requested. Click Submit to post code.</p>
                    ) : (
                      <div className="cb-card" style={{ width: '100%', maxWidth: '400px', display: 'flex', flexDirection: 'column', gap: '12px', margin: 0 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                          <span className="cb-caption">Submission ID</span>
                          <span className="cb-body-text" style={{ fontWeight: 'bold' }}>#{verdictData?.id || 'Pending'}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border)', paddingTop: '8px' }}>
                          <span className="cb-caption">Verdict</span>
                          <span style={{
                            fontWeight: 'bold',
                            color: verdictData?.verdict?.toLowerCase().includes('accepted') || verdictData?.verdict?.toLowerCase().includes('ok') ? '#22c55e' : verdictData?.verdict?.toLowerCase().includes('queue') || verdictData?.verdict?.toLowerCase().includes('run') ? '#2f81f7' : '#ef4444'
                          }}>
                            {verdictData?.verdict || 'In Queue...'}
                          </span>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', borderTop: '1px solid var(--border)', paddingTop: '8px' }}>
                          <div>
                            <span className="cb-caption">Runtime</span>
                            <p className="cb-body-text" style={{ fontWeight: 'bold', marginTop: '2px' }}>{verdictData?.time || '—'}</p>
                          </div>
                          <div>
                            <span className="cb-caption">Memory</span>
                            <p className="cb-body-text" style={{ fontWeight: 'bold', marginTop: '2px' }}>{verdictData?.memory || '—'}</p>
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

      </div>
    </div>
  );
};

// URL validation helper
const isProblemPage = (): boolean => {
  const url = window.location.href;
  const isSet = url.includes('/problemset/problem/');
  const isContest = url.includes('/contest/') && url.includes('/problem/');
  return isSet || isContest;
};

// DOM adoption helpers
const findCFElements = (): CFElements | null => {
  const form = document.querySelector('form.submitForm, form[action*="submit"], #submitForm, form[action*="problemset/problem"]') as HTMLFormElement;
  if (!form) return null;

  const select = form.querySelector('select[name="programTypeId"]') as HTMLSelectElement;
  const editor = form.querySelector('.editor, .ace_editor') || form.querySelector('textarea[name="source"]') as HTMLElement || null;
  const submitBtn = form.querySelector('input[type="submit"], button[type="submit"], .submit') as HTMLInputElement | HTMLButtonElement;

  if (!select || !submitBtn) return null;

  // Add target iframe for submissions to prevent redirection
  if (!document.getElementById('cb-submit-target-iframe')) {
    const targetIframe = document.createElement('iframe');
    targetIframe.name = 'cb-submit-target-iframe';
    targetIframe.id = 'cb-submit-target-iframe';
    targetIframe.style.cssText = 'display:none;';
    document.body.appendChild(targetIframe);
  }
  form.target = 'cb-submit-target-iframe';

  return { form, select, editor, submitBtn };
};

const preserveCFElements = () => {
  const sink = document.getElementById('codebridge-cf-sink') || document.createElement('div');
  sink.id = 'codebridge-cf-sink';
  
  const bodyEl = document.getElementById('body') || document.querySelector('.content-with-sidebar');
  if (bodyEl) {
    bodyEl.appendChild(sink);
  }
};

const PAGE_CSS = `
body.codebridge-active #header,
body.codebridge-active #footer,
body.codebridge-active #sidebar,
body.codebridge-active .second-level-menu,
body.codebridge-active .roundbox.menu-box,
body.codebridge-active .content-with-sidebar > div:not(#body):not(#codebridge-root),
body.codebridge-active .problemindexholder,
body.codebridge-active .problem-statement,
body.codebridge-active #pageContent > .content-with-sidebar > #body > *:not(#codebridge-cf-sink):not(#codebridge-root) {
  display: none !important;
}

body.codebridge-active .content-with-sidebar {
  margin: 0 !important;
  padding: 0 !important;
  width: 100% !important;
  max-width: none !important;
}

#codebridge-cf-sink {
  position: absolute !important;
  width: 0 !important;
  height: 0 !important;
  overflow: hidden !important;
  pointer-events: none !important;
  visibility: hidden !important;
  top: -9999px !important;
  left: -9999px !important;
}

body.codebridge-original #header,
body.codebridge-original #footer,
body.codebridge-original #sidebar,
body.codebridge-original .problem-statement,
body.codebridge-original .problemindexholder,
body.codebridge-original .second-level-menu {
  display: block !important;
}
`;

const injectAceBridge = () => {
  const script = document.createElement('script');
  script.textContent = `
    window.addEventListener('message', function(e) {
      if (e.data.source !== 'cb-react') return;
      
      try {
        var editor = ace.edit(document.querySelector('.ace_editor'));
        if (!editor) return;

        if (e.data.action === 'setValue') {
          editor.setValue(e.data.code, -1);
        } else if (e.data.action === 'reset') {
          editor.setValue("", -1);
        } else if (e.data.action === 'showSettings') {
          editor.execCommand("showSettingsMenu");
        } else if (e.data.action === 'resize') {
          setTimeout(function() { editor.resize(); }, 150);
        }
      } catch(err) {
        console.warn('CodeBridge Ace bridge warning:', err);
      }
    });
  `;
  document.documentElement.appendChild(script);
  script.remove();
};

const getProblemKeys = (): { contestId: string; problemId: string } | null => {
  const url = window.location.href;
  const m1 = url.match(/problemset\/problem\/(\d+)\/([a-zA-Z0-9]+)/i);
  if (m1) return { contestId: m1[1], problemId: m1[2] };
  const m2 = url.match(/contest\/(\d+)\/problem\/([a-zA-Z0-9]+)/i);
  if (m2) return { contestId: m2[1], problemId: m2[2] };
  return null;
};

const createCustomTestIframe = (contestId: string | null) => {
  if (document.getElementById('cb-customtest-iframe')) return;
  const iframe = document.createElement('iframe');
  iframe.id = 'cb-customtest-iframe';
  iframe.style.cssText = 'display:none;';
  
  const url = contestId 
    ? `https://codeforces.com/contest/${contestId}/customtest`
    : `https://codeforces.com/problemset/customtest`;
  
  iframe.src = url;
  document.body.appendChild(iframe);
};

const initPhase4 = () => {
  console.log("[CodeBridge] Initializing Phase 4: Adoption and Execution");
  
  if (!isProblemPage()) {
    return;
  }

  const keys = getProblemKeys();
  if (!keys) return;

  // Refs for element parenting (created here and passed so we can re-adopt)
  const formContainerRef = React.createRef<HTMLDivElement>();
  const selectContainerRef = React.createRef<HTMLDivElement>();
  const editorContainerRef = React.createRef<HTMLDivElement>();
  const submitContainerRef = React.createRef<HTMLDivElement>();

  // Poll for native CF components
  let attempts = 0;
  const interval = setInterval(() => {
    attempts++;
    const cfElements = findCFElements();

    if (cfElements || attempts >= 15) {
      clearInterval(interval);
      console.log(`[CodeBridge] Elements poll finished. Found elements: ${!!cfElements}`);

      // Inject content.css stylesheet
      if (!document.getElementById('codebridge-stylesheet')) {
        const link = document.createElement('link');
        link.id = 'codebridge-stylesheet';
        link.rel = 'stylesheet';
        link.href = chrome.runtime.getURL('assets/content.css');
        document.head.appendChild(link);
      }

      // Inject page styles
      if (!document.getElementById('codebridge-page-styles')) {
        const style = document.createElement('style');
        style.id = 'codebridge-page-styles';
        style.textContent = PAGE_CSS;
        document.head.appendChild(style);
      }

      // Load custom test background page
      createCustomTestIframe(keys.contestId);

      // Inject Ace bridge script
      injectAceBridge();

      // Sink preserved elements
      if (cfElements) {
        preserveCFElements();
      }

      // Create root container
      let rootEl = document.getElementById('codebridge-root');
      if (!rootEl) {
        rootEl = document.createElement('div');
        rootEl.id = 'codebridge-root';
        document.body.appendChild(rootEl);
      }

      // Apply active class to body for background styling
      document.body.classList.add('codebridge-active');

      const onToggleOriginal = () => {
        // 1. Return elements back to the native Codeforces form
        if (cfElements) {
          cfElements.form.appendChild(cfElements.select);
          if (cfElements.editor) cfElements.form.appendChild(cfElements.editor);
          cfElements.form.appendChild(cfElements.submitBtn);
          cfElements.form.removeAttribute('target');
        }

        document.body.classList.remove('codebridge-active');
        const root = document.getElementById('codebridge-root');
        if (root) root.style.display = 'none';

        // Show floating button to restore CodeBridge
        if (!document.getElementById('cb-restore-fab')) {
          const fab = document.createElement('button');
          fab.id = 'cb-restore-fab';
          fab.textContent = '⚡ CodeBridge';
          fab.style.cssText = `
            position: fixed; bottom: 24px; right: 24px; z-index: 999999;
            background: linear-gradient(135deg, #2f81f7, #7c3aed);
            color: white; border: none; border-radius: 8px;
            padding: 10px 16px; font-weight: bold; font-size: 13px;
            cursor: pointer; box-shadow: 0 4px 12px rgba(0,0,0,0.3);
          `;
          fab.onclick = () => {
            // Re-adopt elements back into React workspace containers
            if (cfElements) {
              if (formContainerRef.current) formContainerRef.current.appendChild(cfElements.form);
              if (selectContainerRef.current) selectContainerRef.current.appendChild(cfElements.select);
              if (editorContainerRef.current && cfElements.editor) editorContainerRef.current.appendChild(cfElements.editor);
              if (submitContainerRef.current) submitContainerRef.current.appendChild(cfElements.submitBtn);
              cfElements.form.target = 'cb-submit-target-iframe';
            }

            document.body.classList.add('codebridge-active');
            if (root) root.style.display = 'flex';
            fab.remove();
          };
          document.body.appendChild(fab);
        }
      };

      // Parse statement HTML
      let parsed: ParsedProblem | null = null;
      try {
        parsed = parseProblem(document);
      } catch (err) {
        console.error(err);
      }

      const reactRoot = ReactDOM.createRoot(rootEl);
      reactRoot.render(
        <WorkspaceShell 
          parsed={parsed}
          cfElements={cfElements}
          contestId={keys.contestId}
          problemId={keys.problemId}
          onToggleOriginal={onToggleOriginal}
          formContainerRef={formContainerRef}
          selectContainerRef={selectContainerRef}
          editorContainerRef={editorContainerRef}
          submitContainerRef={submitContainerRef}
        />
      );
      console.log("[CodeBridge] React workspace shell mounted successfully.");
    }
  }, 100);
};

try {
  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    initPhase4();
  } else {
    window.addEventListener('DOMContentLoaded', () => {
      initPhase4();
    });
  }
} catch (e) {
  console.error("[CodeBridge] Critical top-level exception in content script:", e);
}
