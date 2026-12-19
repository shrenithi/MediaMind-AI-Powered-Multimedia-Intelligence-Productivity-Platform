import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, BookOpen, Download, Layers, RotateCw, ThumbsDown, ThumbsUp } from 'lucide-react';
import { downloadAuthenticatedExport, studyService } from '../services/mediamindApi';
import { EmptyState } from '../components/UiPrimitives';

export const StudyHubPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const { data: progress } = useQuery({
    queryKey: ['study-progress'],
    queryFn: studyService.progress,
  });

  const { data: flashcards = [] } = useQuery({
    queryKey: ['all-flashcards'],
    queryFn: () => studyService.flashcards(),
  });

  const currentCard = flashcards[cardIdx];

  const handleRate = async (rating: 'EASY' | 'HARD' | 'MASTERED') => {
    if (!currentCard) return;
    await studyService.reviewFlashcard(currentCard.id, rating);
    queryClient.invalidateQueries({ queryKey: ['all-flashcards'] });
    queryClient.invalidateQueries({ queryKey: ['study-progress'] });
    setFlipped(false);
    if (cardIdx < flashcards.length - 1) setCardIdx((i) => i + 1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">AI Study Assistant & Learning Hub</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">Practice flashcards, review quiz performance, and track studied topics across your recordings.</p>
        </div>
        <button
          type="button"
          onClick={() => downloadAuthenticatedExport('/exports/quiz-performance.pdf', 'quiz-performance-report.pdf')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium w-fit"
        >
          <Download className="h-4 w-4" /> Export Quiz Report PDF
        </button>
      </div>

      {/* Progress Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs text-slate-500 uppercase">Completed Quizzes</p>
          <p className="text-2xl font-bold mt-1">{progress?.completedQuizzes ?? 0}</p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs text-slate-500 uppercase">Average Quiz Score</p>
          <p className="text-2xl font-bold mt-1">{progress?.averageQuizScore ?? 0}%</p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs text-slate-500 uppercase">Total Flashcards</p>
          <p className="text-2xl font-bold mt-1">{progress?.totalFlashcards ?? 0}</p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <p className="text-xs text-slate-500 uppercase">Mastered Cards</p>
          <p className="text-2xl font-bold mt-1 text-emerald-600">{progress?.masteredFlashcards ?? 0}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Flashcard Deck */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <Layers className="h-4 w-4 text-brand-600" /> Flashcard Practice Deck
            </h2>
            {flashcards.length > 0 && (
              <span className="text-xs text-slate-500">Card {cardIdx + 1} of {flashcards.length}</span>
            )}
          </div>

          {!currentCard ? (
            <EmptyState
              icon={<BookOpen className="h-6 w-6" />}
              title="No flashcards yet"
              description="Upload a lecture or recording, and MediaMind will generate flashcards automatically."
              action={<Link to="/upload" className="px-4 py-2 rounded-xl bg-brand-600 text-white text-xs font-semibold">Upload Recording</Link>}
            />
          ) : (
            <>
              <div
                onClick={() => setFlipped((f) => !f)}
                className="flashcard-perspective cursor-pointer h-56"
              >
                <div className={`flashcard-inner relative w-full h-full ${flipped ? 'flashcard-flipped' : ''}`}>
                  <div className="flashcard-face absolute inset-0 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-6 flex flex-col items-center justify-center text-center">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-400 mb-2">
                      {currentCard.topic || 'Question'} • Click to flip
                    </span>
                    <p className="text-base font-medium">{currentCard.question}</p>
                  </div>
                  <div className="flashcard-face flashcard-back absolute inset-0 rounded-2xl border border-brand-200 dark:border-brand-800 bg-brand-50/50 dark:bg-brand-950/30 p-6 flex flex-col items-center justify-center text-center">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-2">
                      Answer
                    </span>
                    <p className="text-sm leading-relaxed">{currentCard.answer}</p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={cardIdx === 0}
                    onClick={() => { setCardIdx((i) => i - 1); setFlipped(false); }}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    onClick={() => setFlipped((f) => !f)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
                  >
                    <RotateCw className="h-3.5 w-3.5" /> Flip
                  </button>
                  <button
                    type="button"
                    disabled={cardIdx >= flashcards.length - 1}
                    onClick={() => { setCardIdx((i) => i + 1); setFlipped(false); }}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleRate('HARD')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 text-xs font-medium"
                  >
                    <ThumbsDown className="h-3.5 w-3.5" /> Hard
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRate('EASY')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 text-xs font-medium"
                  >
                    <ThumbsUp className="h-3.5 w-3.5" /> Easy
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Quiz Attempts & Topics */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-semibold flex items-center gap-2">
            <Award className="h-4 w-4 text-brand-600" /> Recent Quiz Attempts & Topics
          </h2>

          {progress?.topicsStudied?.length ? (
            <div className="flex flex-wrap gap-1.5">
              {progress.topicsStudied.map((t) => (
                <span key={t} className="text-xs px-2.5 py-1 rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-950/50 dark:text-brand-300 font-medium">
                  {t}
                </span>
              ))}
            </div>
          ) : null}

          {!progress?.recentAttempts?.length ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              Open any recording in your Library and generate a quiz to test your understanding.
            </p>
          ) : (
            <div className="space-y-2.5">
              {progress.recentAttempts.map((a) => (
                <Link
                  key={a.id}
                  to={`/library/${a.contentId}?tab=quiz`}
                  className="block p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 hover:border-brand-300"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">{a.quizTitle}</span>
                    <span className="text-sm font-bold text-brand-600 dark:text-brand-400">
                      {a.score}/{a.totalQuestions} ({a.percentage}%)
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{a.contentTitle}</p>
                  {a.weakAreas.length > 0 && (
                    <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                      Review: {a.weakAreas.join(', ')}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
