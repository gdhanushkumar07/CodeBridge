import React, { useState } from 'react';
import { FunctionSignatures } from '../types';
import { Copy, Check, Code } from 'lucide-react';

interface SignatureSelectorProps {
  signatures: FunctionSignatures;
  defaultLang?: 'cpp' | 'java' | 'python' | 'javascript' | 'go';
  onLanguageChange?: (lang: 'cpp' | 'java' | 'python' | 'javascript' | 'go') => void;
}

const LANGUAGE_LABELS = {
  cpp: 'C++',
  java: 'Java',
  python: 'Python',
  javascript: 'JavaScript',
  go: 'Go',
};

export const SignatureSelector: React.FC<SignatureSelectorProps> = ({
  signatures,
  defaultLang = 'cpp',
  onLanguageChange,
}) => {
  const [lang, setLang] = useState<'cpp' | 'java' | 'python' | 'javascript' | 'go'>(defaultLang);
  const [copied, setCopied] = useState(false);

  const activeSignature = signatures[lang] || '';

  const handleLangChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selected = e.target.value as 'cpp' | 'java' | 'python' | 'javascript' | 'go';
    setLang(selected);
    if (onLanguageChange) {
      onLanguageChange(selected);
    }
  };

  const copyToClipboard = async () => {
    if (!activeSignature) return;
    try {
      await navigator.clipboard.writeText(activeSignature);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy: ', err);
    }
  };

  return (
    <div className="bg-neutral-900/60 border border-neutral-800/80 rounded-xl overflow-hidden">
      {/* Header Bar */}
      <div className="bg-neutral-950/60 px-4 py-2 border-b border-neutral-850 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs text-neutral-400 font-medium">
          <Code size={14} className="text-blue-400" />
          <span>Boilerplate Signature</span>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={lang}
            onChange={handleLangChange}
            className="bg-neutral-900 border border-neutral-800 text-neutral-300 text-[11px] font-medium rounded-md px-2 py-1 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer"
          >
            {Object.entries(LANGUAGE_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          <button
            onClick={copyToClipboard}
            className="p-1 hover:bg-neutral-800 rounded transition-colors text-neutral-500 hover:text-neutral-300"
            title="Copy Signature"
          >
            {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
          </button>
        </div>
      </div>

      {/* Code Container */}
      <div className="p-4 bg-neutral-950/80">
        <pre className="font-mono text-xs text-blue-400/90 whitespace-pre overflow-x-auto select-all leading-relaxed">
          {activeSignature}
        </pre>
      </div>
    </div>
  );
};
export default SignatureSelector;
