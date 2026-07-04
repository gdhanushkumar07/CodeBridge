import React from 'react';
import { motion } from 'framer-motion';

interface TopicChipsProps {
  topics: string[];
}

export const TopicChips: React.FC<TopicChipsProps> = ({ topics }) => {
  if (!topics || topics.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-1.5">
      {topics.map((topic, index) => (
        <motion.span
          key={topic + index}
          whileHover={{ scale: 1.03, backgroundColor: 'rgba(59, 130, 246, 0.15)' }}
          whileTap={{ scale: 0.98 }}
          className="cursor-default inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-neutral-900 border border-neutral-800 text-neutral-300 transition-colors"
        >
          {topic}
        </motion.span>
      ))}
    </div>
  );
};
