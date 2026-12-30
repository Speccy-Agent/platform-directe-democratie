
import React from 'react';

interface CompactVoteProgressBarProps {
  votes_voor: number;
  votes_tegen: number;
  votes_onthouden: number;
  total_votes: number;
}

const CompactVoteProgressBar = ({ votes_voor, votes_tegen, votes_onthouden, total_votes }: CompactVoteProgressBarProps) => {
  const voorPercentage = total_votes > 0 ? (votes_voor / total_votes) * 100 : 0;

  return (
    <div className="mb-2">
      <div className="relative h-1.5 bg-gray-200 dark:bg-surface2 rounded-full overflow-hidden">
        <div 
          className="absolute left-0 top-0 h-full bg-gradient-to-r from-green-400 to-green-600 transition-all duration-1000 ease-out"
          style={{ width: `${voorPercentage}%` }}
        ></div>
        <div 
          className="absolute right-0 top-0 h-full bg-gradient-to-l from-red-400 to-red-600 transition-all duration-1000 ease-out"
          style={{ width: `${100 - voorPercentage}%` }}
        ></div>
      </div>
      <div className="flex justify-between text-[10px] text-muted-foreground mt-0.5">
        <span className="text-green-600 font-medium">{Math.round(voorPercentage)}% voor</span>
        <span className="text-red-600 font-medium">{Math.round(100 - voorPercentage)}% tegen</span>
      </div>
    </div>
  );
};

export default CompactVoteProgressBar;
