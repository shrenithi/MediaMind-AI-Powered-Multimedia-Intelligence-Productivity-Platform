import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Send, Sparkles } from 'lucide-react';
import { studyService } from '../../services/mediamindApi';
import { formatTimestamp } from '../../utils/format';

const SUGGESTIONS = [
  'Explain the main concept in simple language.',
  'What are the most important points discussed?',
  'What examples were mentioned?',
  'What key decisions or conclusions were reached?',
];

export const AiAssistantTab: React.FC<{ contentId: number; onJumpToTime: (s: number) => void }> = ({
  contentId,
  onJumpToTime,
}) => {
  const queryClient = useQueryClient();
  const [question, setQuestion] = useState('');
  const [sending, setSending] = useState(false);

  const { data: conversations = [] } = useQuery({
    queryKey: ['conversations', contentId],
    queryFn: () => studyService.conversations(contentId),
  });

  const activeConv = conversations[0];

  const handleAsk = async (promptText?: string) => {
    const q = (promptText ?? question).trim();
    if (!q || sending) return;
    setSending(true);
    if (!promptText) setQuestion('');
    try {
      await studyService.ask(contentId, {
        conversationId: activeConv?.id,
        question: q,
      });
      queryClient.invalidateQueries({ queryKey: ['conversations', contentId] });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap gap-1.5">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => handleAsk(s)}
            className="text-xs px-2.5 py-1.5 rounded-full bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-[#3A5E4E] dark:bg-[#191C1F] dark:text-[#A9ABAF] dark:hover:text-[#A8CFBB] border border-slate-200 dark:border-[#2B322E] transition-colors"
          >
            {s}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-[#2B322E] bg-slate-50/70 dark:bg-[#191C1F] p-3.5 h-80 overflow-y-auto space-y-3">
        {!activeConv?.messages.length ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 dark:text-[#A9ABAF] px-4">
            <Sparkles className="h-6 w-6 text-[#D67845] mb-2" />
            <p className="text-sm font-medium text-slate-800 dark:text-[#E1E2E7]">Ask AI about this recording</p>
            <p className="text-xs max-w-xs mt-1">
              Answers are grounded in the transcript with clickable timestamp citations.
            </p>
          </div>
        ) : (
          activeConv.messages.map((m) => (
            <div key={m.id} className={`flex ${m.role === 'USER' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-sm ${
                  m.role === 'USER'
                    ? 'bg-[#3A5E4E] text-[#D1FAE5]'
                    : 'bg-white dark:bg-[#22262A] border border-slate-200 dark:border-[#2B322E] text-slate-800 dark:text-[#E1E2E7]'
                }`}
              >
                <div className="whitespace-pre-wrap leading-relaxed">{m.messageText}</div>
                {m.role === 'ASSISTANT' && m.citations?.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-slate-100 dark:border-[#2B322E] flex flex-wrap gap-1.5">
                    {m.citations.map((c, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => onJumpToTime(c.start_seconds)}
                        className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-50 text-[#3A5E4E] dark:bg-[#111417] dark:text-[#A8CFBB] border border-emerald-200 dark:border-[#2B322E] font-mono tabular-nums"
                      >
                        [{formatTimestamp(c.start_seconds)}]
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleAsk();
        }}
        className="flex gap-2"
      >
        <input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask anything about this recording..."
          aria-label="Ask AI a question"
          className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#2B322E] bg-white dark:bg-[#191C1F] text-sm text-slate-900 dark:text-[#E1E2E7] placeholder:text-slate-400 dark:placeholder:text-[#717974] focus:outline-none focus:border-[#3A5E4E] dark:focus:border-[#A8CFBB]"
        />
        <button
          type="submit"
          disabled={sending || !question.trim()}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D67845] hover:bg-[#FFB692] disabled:opacity-50 text-[#111417] text-sm font-semibold transition-colors shrink-0"
        >
          <Send className="h-4 w-4" /> {sending ? 'Thinking...' : 'Ask AI'}
        </button>
      </form>
    </div>
  );
};
