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
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => handleAsk(s)}
            className="text-xs px-3 py-1.5 rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-950/50 dark:text-brand-300 hover:bg-brand-100 font-medium"
          >
            {s}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 h-96 overflow-y-auto space-y-3">
        {!activeConv?.messages.length ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-slate-500">
            <Sparkles className="h-7 w-7 text-brand-600 mb-2" />
            <p className="text-sm font-medium">Ask anything about this recording</p>
            <p className="text-xs max-w-sm mt-1">
              Answers are grounded in your transcript with timestamped source citations.
            </p>
          </div>
        ) : (
          activeConv.messages.map((m) => (
            <div key={m.id} className={`flex ${m.role === 'USER' ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                  m.role === 'USER'
                    ? 'bg-brand-600 text-white'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="whitespace-pre-wrap leading-relaxed">{m.messageText}</div>
                {m.role === 'ASSISTANT' && m.citations?.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-1.5">
                    {m.citations.map((c, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => onJumpToTime(c.start_seconds)}
                        className="text-[11px] px-2 py-0.5 rounded bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300 font-mono"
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
          placeholder="Ask a question grounded in the transcript..."
          className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
        />
        <button
          type="submit"
          disabled={sending || !question.trim()}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm font-semibold"
        >
          <Send className="h-4 w-4" /> {sending ? 'Thinking...' : 'Ask'}
        </button>
      </form>
    </div>
  );
};
