import React, { useState } from 'react';
import { ExampleCase } from '../types';
import { Copy, Check, CornerDownRight } from 'lucide-react';

interface ExampleCardProps {
  example: ExampleCase;
  index: number;
}

export const ExampleCard: React.FC<ExampleCardProps> = ({ example, index }) => {
  const [copiedInput, setCopiedInput] = useState(false);
  const [copiedOutput, setCopiedOutput] = useState(false);

  const copyToClipboard = async (text: string, isInput: boolean) => {
    try {
      await navigator.clipboard.writeText(text);
      if (isInput) {
        setCopiedInput(true);
        setTimeout(() => setCopiedInput(false), 2000);
      } else {
        setCopiedOutput(true);
        setTimeout(() => setCopiedOutput(false), 2000);
      }
    } catch (err) {
      console.error('Failed to copy text: ', err);
    }
  };

  return (
    <div className="bg-neutral-900/60 border border-neutral-800/80 rounded-xl p-4 space-y-3.5">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider">
          Example {index + 1}
        </h4>
      </div>

      {/* Input section */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-neutral-400">
          <span className="font-medium">Input</span>
          <button
            onClick={() => copyToClipboard(example.input, true)}
            className="p-1 hover:bg-neutral-800 rounded transition-colors text-neutral-500 hover:text-neutral-300"
            title="Copy Input"
          >
            {copiedInput ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
          </button>
        </div>
        <pre className="p-3 bg-neutral-950/70 border border-neutral-900 rounded-lg text-neutral-200 text-xs font-mono overflow-x-auto whitespace-pre-wrap leading-relaxed">
          {example.input}
        </pre>
      </div>

      {/* Optional Visualization */}
      {example.visualization && (
        <div className="space-y-1.5">
          <div className="flex items-center text-xs text-neutral-500">
            <CornerDownRight size={14} className="mr-1 text-brand-500" />
            <span className="font-medium">Data Flow Visualization</span>
          </div>
          <pre className="p-3 bg-neutral-950/40 border border-neutral-900/50 rounded-lg text-brand-400/90 text-xs font-mono overflow-x-auto whitespace-pre leading-relaxed">
            {example.visualization}
          </pre>
        </div>
      )}

      {/* Output section */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-neutral-400">
          <span className="font-medium">Output</span>
          <button
            onClick={() => copyToClipboard(example.output, false)}
            className="p-1 hover:bg-neutral-800 rounded transition-colors text-neutral-500 hover:text-neutral-300"
            title="Copy Output"
          >
            {copiedOutput ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
          </button>
        </div>
        <pre className="p-3 bg-neutral-950/70 border border-neutral-900 rounded-lg text-emerald-400/90 text-xs font-mono overflow-x-auto whitespace-pre-wrap leading-relaxed">
          {example.output}
        </pre>
      </div>

      {/* Optional Explanation */}
      {example.explanation && (
        <div className="text-xs text-neutral-400 bg-neutral-950/30 p-2.5 rounded-lg border border-neutral-900/30">
          <span className="font-medium text-neutral-300">Explanation: </span>
          <span className="leading-relaxed">{example.explanation}</span>
        </div>
      )}
    </div>
  );
};
