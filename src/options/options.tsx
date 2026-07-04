import React, { useState, useEffect } from 'react';
import { getSettings, saveSettings, clearCache } from '../storage/chromeStorage';
import { UserSettings, AIProvider } from '../types';
import { Save, Trash2, Key, Code, HelpCircle, Shield, Settings, Info, Check } from 'lucide-react';

const PROVIDERS = [
  { value: 'gemini', label: 'Google Gemini AI' },
  { value: 'openai', label: 'OpenAI GPT' },
  { value: 'chrome-prompt', label: 'Chrome Prompt API (Local Gemini Nano)' },
];

const LANGUAGES = [
  { value: 'cpp', label: 'C++' },
  { value: 'java', label: 'Java' },
  { value: 'python', label: 'Python' },
  { value: 'javascript', label: 'JavaScript' },
  { value: 'go', label: 'Go' },
];

const FONT_SIZES = [
  { value: 'xs', label: 'Extra Small (12px)' },
  { value: 'sm', label: 'Small (14px)' },
  { value: 'base', label: 'Medium (16px)' },
  { value: 'lg', label: 'Large (18px)' },
];

export const Options: React.FC = () => {
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [cacheSuccess, setCacheSuccess] = useState(false);

  useEffect(() => {
    getSettings().then((loaded) => {
      setSettings(loaded);
    });
  }, []);

  const handleChange = <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => {
    if (!settings) return;
    setSettings({
      ...settings,
      [key]: value,
    });
  };

  const handleSave = async () => {
    if (!settings) return;
    await saveSettings(settings);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2000);
  };

  const handleClearCache = async () => {
    if (!confirm('Are you sure you want to clear the CodeBridge cache? This will delete all saved problem translations.')) {
      return;
    }
    await clearCache();
    setCacheSuccess(true);
    setTimeout(() => setCacheSuccess(false), 2000);
  };

  if (!settings) {
    return (
      <div className="min-h-screen bg-neutral-950 text-neutral-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#070709] text-neutral-200 py-10 px-4">
      <div className="max-w-2xl mx-auto space-y-8">
        
        {/* Header Title */}
        <div className="flex items-center gap-3 pb-6 border-b border-neutral-900">
          <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center font-bold text-lg text-white shadow-lg shadow-blue-600/30">
            CB
          </div>
          <div>
            <h1 className="text-xl font-bold text-neutral-100 tracking-tight">CodeBridge Settings</h1>
            <p className="text-xs text-neutral-500 mt-0.5">Customize your competitive programming reading experience.</p>
          </div>
        </div>

        {/* Section: AI Service Provider */}
        <div className="bg-[#0b0b0f] border border-neutral-900 rounded-xl p-5 space-y-4 shadow-sm">
          <h2 className="text-sm font-semibold text-neutral-300 flex items-center gap-2">
            <Shield size={16} className="text-blue-500" />
            AI Service & Model
          </h2>

          <div className="space-y-4">
            {/* AI Provider */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-neutral-400">AI Provider</label>
              <select
                value={settings.aiProvider}
                onChange={(e) => {
                  const val = e.target.value as AIProvider;
                  handleChange('aiProvider', val);
                  // Autofill sensible default model name
                  if (val === 'gemini') handleChange('modelName', 'gemini-2.5-flash');
                  else if (val === 'openai') handleChange('modelName', 'gpt-4o-mini');
                  else if (val === 'chrome-prompt') handleChange('modelName', 'gemini-nano');
                }}
                className="w-full bg-[#131317] border border-neutral-800 rounded-lg p-2.5 text-xs text-neutral-200 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
              >
                {PROVIDERS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Conditionally show API Key */}
            {settings.aiProvider !== 'chrome-prompt' && (
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-neutral-400 flex items-center gap-1">
                  <Key size={12} />
                  API Key
                </label>
                <input
                  type="password"
                  value={settings.apiKey}
                  onChange={(e) => handleChange('apiKey', e.target.value)}
                  placeholder={`Enter your ${settings.aiProvider === 'gemini' ? 'Gemini' : 'OpenAI'} API Key`}
                  className="w-full bg-[#131317] border border-neutral-800 rounded-lg p-2.5 text-xs text-neutral-200 focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono"
                />
                <span className="text-[10px] text-neutral-500 leading-normal">
                  Your key is stored securely on your local device and is only used to execute translation tasks.
                </span>
              </div>
            )}

            {/* Model Name */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-neutral-400">Model Name</label>
              <input
                type="text"
                value={settings.modelName}
                onChange={(e) => handleChange('modelName', e.target.value)}
                placeholder="Model identifier (e.g. gemini-2.5-flash)"
                disabled={settings.aiProvider === 'chrome-prompt'}
                className="w-full bg-[#131317] border border-neutral-800 rounded-lg p-2.5 text-xs text-neutral-200 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-40"
              />
            </div>
          </div>
        </div>

        {/* Section: Workspace Preferences */}
        <div className="bg-[#0b0b0f] border border-neutral-900 rounded-xl p-5 space-y-4 shadow-sm">
          <h2 className="text-sm font-semibold text-neutral-300 flex items-center gap-2">
            <Code size={16} className="text-blue-500" />
            Preferences
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Default Language */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-neutral-400">Preferred Language</label>
              <select
                value={settings.defaultLanguage}
                onChange={(e) => handleChange('defaultLanguage', e.target.value as any)}
                className="w-full bg-[#131317] border border-neutral-800 rounded-lg p-2.5 text-xs text-neutral-200 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.value} value={l.value}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Font Size */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-neutral-400">Sidebar Font Size</label>
              <select
                value={settings.fontSize}
                onChange={(e) => handleChange('fontSize', e.target.value as any)}
                className="w-full bg-[#131317] border border-neutral-800 rounded-lg p-2.5 text-xs text-neutral-200 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
              >
                {FONT_SIZES.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Hints Toggle */}
            <div className="flex items-center justify-between p-3 bg-[#131317] border border-neutral-800/80 rounded-lg">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-semibold text-neutral-300">Enable Hints</span>
                <span className="text-[10px] text-neutral-500">Provide one guided hint per problem.</span>
              </div>
              <input
                type="checkbox"
                checked={settings.hintsEnabled}
                onChange={(e) => handleChange('hintsEnabled', e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 accent-blue-600 cursor-pointer"
              />
            </div>

            {/* Auto Generate Toggle */}
            <div className="flex items-center justify-between p-3 bg-[#131317] border border-neutral-800/80 rounded-lg">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-semibold text-neutral-300">Auto Generate Summary</span>
                <span className="text-[10px] text-neutral-500">Analyze immediately on page load.</span>
              </div>
              <input
                type="checkbox"
                checked={settings.autoGenerate}
                onChange={(e) => handleChange('autoGenerate', e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 accent-blue-600 cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Section: Cache & Utilities */}
        <div className="bg-[#0b0b0f] border border-neutral-900 rounded-xl p-5 space-y-4 shadow-sm">
          <h2 className="text-sm font-semibold text-neutral-300 flex items-center gap-2">
            <Trash2 size={16} className="text-red-500" />
            Storage & Cache Management
          </h2>
          <div className="flex items-center justify-between bg-neutral-900/30 p-3 rounded-lg border border-neutral-900">
            <div className="space-y-0.5 max-w-[400px]">
              <h3 className="text-xs font-semibold text-neutral-300">Clear Cache</h3>
              <p className="text-[10px] text-neutral-500 leading-normal">
                Delete all locally saved problem explanations. This releases storage space but requires calling AI endpoints again.
              </p>
            </div>
            <button
              onClick={handleClearCache}
              className="px-3.5 py-2 bg-red-950/20 hover:bg-red-950/40 text-red-400 hover:text-red-300 border border-red-900/50 hover:border-red-800/80 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 size={13} />
              {cacheSuccess ? 'Cleared!' : 'Clear Cache'}
            </button>
          </div>
        </div>

        {/* Buttons Bar */}
        <div className="flex items-center justify-end gap-3 pt-4">
          {saveSuccess && (
            <span className="text-xs text-emerald-400 flex items-center gap-1 animate-fade-in font-medium">
              <Check size={14} />
              Settings saved!
            </span>
          )}
          <button
            onClick={handleSave}
            className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-xs font-semibold rounded-lg text-white shadow-lg shadow-blue-600/20 transition-all flex items-center gap-2 cursor-pointer"
          >
            <Save size={14} />
            Save Configuration
          </button>
        </div>

      </div>
    </div>
  );
};
export default Options;
