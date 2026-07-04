import React, { useState, useEffect } from 'react';
import { getSettings, saveSettings } from '../storage/chromeStorage';
import { Settings, Sparkles, ExternalLink, RefreshCw, Power, Check } from 'lucide-react';

export const Popup: React.FC = () => {
  const [enabled, setEnabled] = useState(true);
  const [currentTabUrl, setCurrentTabUrl] = useState('');
  const [isCodeforces, setIsCodeforces] = useState(false);
  const [problemKey, setProblemKey] = useState('');
  const [isCached, setIsCached] = useState(false);

  useEffect(() => {
    // Load enabled status from settings
    getSettings().then((settings) => {
      // By default it is enabled, we can save it as a flag in local storage
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get('extensionEnabled', (result) => {
          setEnabled(result.extensionEnabled !== false);
        });
      }
    });

    // Check active tab
    if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const activeTab = tabs[0];
        if (activeTab && activeTab.url) {
          const url = activeTab.url;
          setCurrentTabUrl(url);
          
          const codeforcesRegex = /codeforces\.com\/(?:problemset\/problem\/|contest\/(\d+)\/problem\/)([a-zA-Z0-9]+)/i;
          const match = url.match(codeforcesRegex);
          
          if (match) {
            setIsCodeforces(true);
            let contestId = match[1] || '';
            let problemLetter = match[2] || '';
            
            // If problemset url, let's extract the numbers
            if (url.includes('problemset/problem/')) {
              const problemsetRegex = /problemset\/problem\/(\d+)\/([a-zA-Z0-9]+)/i;
              const setMatch = url.match(problemsetRegex);
              if (setMatch) {
                contestId = setMatch[1];
                problemLetter = setMatch[2];
              }
            }
            
            const key = `${contestId}_${problemLetter}`.toLowerCase();
            setProblemKey(key.toUpperCase().replace('_', ' '));
            
            // Check if cached
            const cacheKey = `cache_${contestId}_${problemLetter}`.toLowerCase();
            chrome.storage.local.get(cacheKey, (result) => {
              setIsCached(!!result[cacheKey]);
            });
          }
        }
      });
    }
  }, []);

  const toggleExtension = () => {
    const nextState = !enabled;
    setEnabled(nextState);
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.set({ extensionEnabled: nextState }, () => {
        // Send a message to active tab content script to toggle visibility
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
          const activeTab = tabs[0];
          if (activeTab && activeTab.id) {
            chrome.tabs.sendMessage(activeTab.id, { type: 'TOGGLE_EXTENSION', enabled: nextState }).catch(() => {
              // Ignore if content script not loaded
            });
          }
        });
      });
    }
  };

  const handleOpenSettings = () => {
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.openOptionsPage) {
      chrome.runtime.openOptionsPage();
    } else {
      window.open('options.html', '_blank');
    }
  };

  const handleManualTrigger = () => {
    if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.query) {
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const activeTab = tabs[0];
        if (activeTab && activeTab.id) {
          chrome.tabs.sendMessage(activeTab.id, { type: 'TRIGGER_AI_TRANSLATION', force: true }).catch(() => {
            // Ignore
          });
        }
      });
      window.close(); // Close popup
    }
  };

  return (
    <div className="p-4 bg-[#09090b] text-neutral-200 border border-neutral-900 rounded-lg select-none">
      
      {/* Title */}
      <div className="flex items-center justify-between pb-3 border-b border-neutral-900">
        <div className="flex items-center gap-1.5">
          <div className="w-5 h-5 rounded-md bg-blue-600 flex items-center justify-center font-bold text-[10px] text-white">
            CB
          </div>
          <span className="text-xs font-bold text-neutral-100 tracking-wider">CODEBRIDGE</span>
        </div>
        <button
          onClick={handleOpenSettings}
          className="p-1 hover:bg-neutral-900 rounded text-neutral-400 hover:text-neutral-200 transition-colors"
          title="Settings"
        >
          <Settings size={14} />
        </button>
      </div>

      {/* Main Controls */}
      <div className="py-4 space-y-3.5">
        
        {/* Toggle Status */}
        <div className="flex items-center justify-between">
          <span className="text-xs text-neutral-400 font-medium">Extension Status</span>
          <button
            onClick={toggleExtension}
            className={`px-2.5 py-1 text-[11px] font-semibold rounded-md flex items-center gap-1.5 transition-all cursor-pointer ${
              enabled 
                ? 'bg-blue-600/10 border border-blue-500/20 text-blue-400' 
                : 'bg-neutral-900 border border-neutral-850 text-neutral-500'
            }`}
          >
            <Power size={11} />
            {enabled ? 'Active' : 'Disabled'}
          </button>
        </div>

        {/* Current Page info */}
        <div className="p-3 bg-[#0d0d11] border border-neutral-900 rounded-xl space-y-2">
          <span className="text-[10px] text-neutral-500 uppercase tracking-wider font-semibold">
            Active Workspace
          </span>
          {isCodeforces ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-neutral-200">{problemKey}</span>
                {isCached && (
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-[9px] font-semibold text-emerald-400">
                    <Check size={8} />
                    Cached
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={handleManualTrigger}
                  className="flex-1 py-1.5 bg-neutral-900 hover:bg-neutral-800 border border-neutral-850 hover:border-neutral-800 text-[10px] font-semibold rounded-md text-neutral-300 transition-all flex items-center justify-center gap-1 cursor-pointer"
                >
                  <RefreshCw size={10} />
                  Analyze Problem
                </button>
              </div>
            </div>
          ) : (
            <div className="text-[11px] text-neutral-400 leading-normal">
              Not currently viewing a supported Codeforces problem page.
            </div>
          )}
        </div>

      </div>

      {/* Footer Info */}
      <div className="pt-2.5 border-t border-neutral-900 text-center flex items-center justify-center">
        <a
          href="https://codeforces.com"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-[10px] text-neutral-500 hover:text-neutral-400 transition-colors"
        >
          Go to Codeforces
          <ExternalLink size={10} />
        </a>
      </div>

    </div>
  );
};
export default Popup;
