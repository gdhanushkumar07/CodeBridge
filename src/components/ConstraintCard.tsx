import React from 'react';
import { AlertCircle } from 'lucide-react';

interface ConstraintCardProps {
  constraint: string;
}

export const ConstraintCard: React.FC<ConstraintCardProps> = ({ constraint }) => {
  // Try to split constraint and explanation based on common delimiters
  const delimiters = ['->', '→', '\\rightarrow', '=>', '⇒', ':'];
  let parsedConstraint = constraint;
  let explanation = '';

  for (const delimiter of delimiters) {
    if (constraint.includes(delimiter)) {
      const parts = constraint.split(delimiter);
      parsedConstraint = parts[0].trim();
      explanation = parts.slice(1).join(delimiter).trim();
      break;
    }
  }

  return (
    <div className="bg-neutral-900/40 border border-neutral-800/80 rounded-xl p-3.5 flex flex-col gap-2">
      <div className="font-mono text-xs font-semibold text-neutral-200 tracking-tight">
        {parsedConstraint}
      </div>
      {explanation && (
        <div className="flex items-start gap-1.5 text-[11px] text-neutral-400 leading-normal bg-neutral-950/40 p-2 rounded-lg border border-neutral-900/50">
          <AlertCircle size={12} className="text-blue-400 mt-0.5 shrink-0" />
          <span>{explanation}</span>
        </div>
      )}
    </div>
  );
};
