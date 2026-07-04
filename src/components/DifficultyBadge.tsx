import React from 'react';

interface DifficultyBadgeProps {
  difficulty?: string;
  rating?: number | null;
}

export const getDifficultyColorClass = (diff: string): string => {
  switch (diff.toLowerCase()) {
    case 'easy':
      return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20';
    case 'easy+':
      return 'text-blue-400 bg-blue-500/10 border-blue-500/20';
    case 'medium':
      return 'text-amber-400 bg-amber-500/10 border-amber-500/20';
    case 'hard':
      return 'text-red-400 bg-red-500/10 border-red-500/20';
    case 'expert':
      return 'text-purple-400 bg-purple-500/10 border-purple-500/20';
    default:
      return 'text-neutral-400 bg-neutral-500/10 border-neutral-500/20';
  }
};

export const mapRatingToDifficulty = (rating: number | null): string => {
  if (!rating) return 'Medium'; // default if unrated
  if (rating <= 1100) return 'Easy';
  if (rating <= 1500) return 'Easy+';
  if (rating <= 1800) return 'Medium';
  if (rating <= 2200) return 'Hard';
  return 'Expert';
};

export const DifficultyBadge: React.FC<DifficultyBadgeProps> = ({ difficulty, rating }) => {
  const diff = difficulty || (rating ? mapRatingToDifficulty(rating) : 'Medium');
  const colorClass = getDifficultyColorClass(diff);

  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${colorClass}`}>
      {diff}
      {rating ? <span className="ml-1 opacity-60">({rating})</span> : null}
    </span>
  );
};
