import React, { useState } from 'react';
import { Play, Search } from 'lucide-react';
import type { SmartChapter } from '../../utils/chapters';
import { formatTimestamp } from '../../utils/format';

interface Props {
  chapters: SmartChapter[];
  activeTimeSeconds: number;
  onJumpToTime: (seconds: number) => void;
}

export const ChaptersPanel: React.FC<Props> = ({ chapters, activeTimeSeconds, onJumpToTime }) => {
  const [filter, setFilter] = useState('');

  if (chapters.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-slate-500 dark:text-[#A9ABAF]">
        Smart chapters will appear once transcript segments finish processing.
      </div>
    );
  }

  const q = filter.trim().toLowerCase();
  const visible = q
    ? chapters.filter(
        (c) => c.title.toLowerCase().includes(q) || c.description.toLowerCase().includes(q)
      )
    : chapters;

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="h-4 w-4 text-slate-400 dark:text-[#A9ABAF] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter chapters or topics..."
          aria-label="Filter chapters"
          className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-[#2B322E] bg-slate-50 dark:bg-[#191C1F] text-sm text-slate-900 dark:text-[#E1E2E7] placeholder:text-slate-400 dark:placeholder:text-[#717974] focus:outline-none focus:border-[#3A5E4E] dark:focus:border-[#A8CFBB]"
        />
      </div>

      <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
        {visible.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500 dark:text-[#A9ABAF]">
            No chapters match &ldquo;{filter}&rdquo;.
          </p>
        ) : (
          visible.map((ch) => {
            const isActive =
              activeTimeSeconds >= ch.startSeconds && activeTimeSeconds <= ch.endSeconds + 0.5;
            return (
              <button
                key={ch.index}
                type="button"
                onClick={() => onJumpToTime(ch.startSeconds)}
                className={`w-full text-left p-3.5 rounded-xl border transition-colors ${
                  isActive
                    ? 'bg-emerald-50/70 border-[#3A5E4E] dark:bg-[#22262A] dark:border-[#A8CFBB]'
                    : 'bg-slate-50/70 border-slate-200 hover:border-[#3A5E4E] dark:bg-[#191C1F] dark:border-[#2B322E] dark:hover:border-[#A8CFBB]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {isActive && (
                      <Play className="h-3.5 w-3.5 text-[#D67845] fill-current shrink-0" />
                    )}
                    <span className="text-sm font-semibold text-slate-900 dark:text-[#E1E2E7] truncate">
                      {ch.index + 1}. {ch.title}
                    </span>
                  </div>
                  <span
                    className={`text-xs font-mono tabular-nums shrink-0 ${
                      isActive
                        ? 'text-[#3A5E4E] dark:text-[#A8CFBB] font-semibold'
                        : 'text-slate-500 dark:text-[#A9ABAF]'
                    }`}
                  >
                    {formatTimestamp(ch.startSeconds)}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-[#A9ABAF] mt-1 leading-relaxed">
                  {ch.description}
                </p>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
