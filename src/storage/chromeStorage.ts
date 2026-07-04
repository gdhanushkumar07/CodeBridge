import { UserSettings, StructuredProblem, CachedProblem, CodeSnapshot, SupportedLanguage } from '../types';

export const DEFAULT_SETTINGS: UserSettings = {
  theme: 'dark',
  sidebarWidth: 450,
  defaultLanguage: 'cpp',
  aiProvider: 'gemini',
  apiKey: '',
  modelName: 'gemini-2.5-flash',
  fontSize: 'sm',
  hintsEnabled: true,
  autoGenerate: true,
  editorFontSize: 14,
  editorWordWrap: false,
  editorMinimap: false,
  editorTabSize: 4,
};

// Safe storage access helper
const isExtensionContext = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local;

// ── Settings ──────────────────────────────────────────────────────────────────

export const getSettings = (): Promise<UserSettings> => {
  return new Promise((resolve) => {
    if (!isExtensionContext) {
      const local = localStorage.getItem('codebridge_settings');
      resolve(local ? { ...DEFAULT_SETTINGS, ...JSON.parse(local) } : DEFAULT_SETTINGS);
      return;
    }
    chrome.storage.local.get('settings', (result) => {
      resolve({ ...DEFAULT_SETTINGS, ...(result.settings || {}) });
    });
  });
};

export const saveSettings = (settings: Partial<UserSettings>): Promise<UserSettings> => {
  return new Promise(async (resolve) => {
    const current = await getSettings();
    const updated = { ...current, ...settings };
    if (!isExtensionContext) {
      localStorage.setItem('codebridge_settings', JSON.stringify(updated));
      resolve(updated);
      return;
    }
    chrome.storage.local.set({ settings: updated }, () => {
      resolve(updated);
    });
  });
};

// ── Problem Cache ─────────────────────────────────────────────────────────────

export const getCachedProblem = (contestId: string, problemId: string): Promise<StructuredProblem | null> => {
  const key = `cache_${contestId}_${problemId}`.toLowerCase();
  return new Promise((resolve) => {
    if (!isExtensionContext) {
      const cached = localStorage.getItem(key);
      if (cached) {
        try {
          const parsed: CachedProblem = JSON.parse(cached);
          if (Date.now() - parsed.timestamp < 259200000) {
            resolve(parsed.problem);
            return;
          }
        } catch (e) {
          console.error('Error parsing cached data', e);
        }
      }
      resolve(null);
      return;
    }
    chrome.storage.local.get(key, (result) => {
      const cached: CachedProblem | undefined = result[key];
      if (cached && Date.now() - cached.timestamp < 259200000) {
        resolve(cached.problem);
        return;
      }
      resolve(null);
    });
  });
};

export const setCachedProblem = (
  contestId: string,
  problemId: string,
  problem: StructuredProblem
): Promise<void> => {
  const key = `cache_${contestId}_${problemId}`.toLowerCase();
  const cachedData: CachedProblem = {
    problemKey: `${contestId}_${problemId}`.toLowerCase(),
    problem,
    timestamp: Date.now(),
  };
  return new Promise((resolve) => {
    if (!isExtensionContext) {
      localStorage.setItem(key, JSON.stringify(cachedData));
      resolve();
      return;
    }
    chrome.storage.local.set({ [key]: cachedData }, () => resolve());
  });
};

// ── Code Snapshots ────────────────────────────────────────────────────────────

const codeKey = (contestId: string, problemId: string, lang: SupportedLanguage) =>
  `code_${contestId}_${problemId}_${lang}`.toLowerCase();

export const saveCode = (
  contestId: string,
  problemId: string,
  lang: SupportedLanguage,
  code: string
): Promise<void> => {
  const key = codeKey(contestId, problemId, lang);
  const snapshot: CodeSnapshot = { code, language: lang, timestamp: Date.now() };
  return new Promise((resolve) => {
    if (!isExtensionContext) {
      localStorage.setItem(key, JSON.stringify(snapshot));
      resolve();
      return;
    }
    chrome.storage.local.set({ [key]: snapshot }, () => resolve());
  });
};

export const loadCode = (
  contestId: string,
  problemId: string,
  lang: SupportedLanguage
): Promise<string | null> => {
  const key = codeKey(contestId, problemId, lang);
  return new Promise((resolve) => {
    if (!isExtensionContext) {
      const stored = localStorage.getItem(key);
      if (stored) {
        try {
          const snap: CodeSnapshot = JSON.parse(stored);
          resolve(snap.code);
          return;
        } catch {}
      }
      resolve(null);
      return;
    }
    chrome.storage.local.get(key, (result) => {
      const snap: CodeSnapshot | undefined = result[key];
      resolve(snap ? snap.code : null);
    });
  });
};

// ── Cache Clearing ────────────────────────────────────────────────────────────

export const clearCache = (): Promise<void> => {
  return new Promise((resolve) => {
    if (!isExtensionContext) {
      const settings = localStorage.getItem('codebridge_settings');
      localStorage.clear();
      if (settings) localStorage.setItem('codebridge_settings', settings);
      resolve();
      return;
    }
    chrome.storage.local.get(null, (items) => {
      const keysToRemove = Object.keys(items).filter((key) => key.startsWith('cache_'));
      chrome.storage.local.remove(keysToRemove, () => resolve());
    });
  });
};
