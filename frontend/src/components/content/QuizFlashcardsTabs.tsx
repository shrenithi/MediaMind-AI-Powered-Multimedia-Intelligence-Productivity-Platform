import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, CheckCircle2, Layers, RefreshCw, RotateCw, ThumbsDown, ThumbsUp, XCircle } from 'lucide-react';
import { studyService } from '../../services/mediamindApi';
import type { DifficultyLevel, QuestionType, Quiz, QuizAttemptResult } from '../../types';

export const QuizTab: React.FC<{ contentId: number }> = ({ contentId }) => {
  const queryClient = useQueryClient();
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('MEDIUM');
  const [questionType, setQuestionType] = useState<QuestionType>('MIXED');
  const [questionCount, setQuestionCount] = useState(5);
  const [generating, setGenerating] = useState(false);

  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [result, setResult] = useState<QuizAttemptResult | null>(null);

  const { data: quizzes = [] } = useQuery({
    queryKey: ['quizzes', contentId],
    queryFn: () => studyService.quizzes(contentId),
  });

  const currentQuiz = activeQuiz || quizzes[0] || null;

  const handleGenerate = async () => {
    setGenerating(true);
    setResult(null);
    setAnswers({});
    try {
      const q = await studyService.generateQuiz(contentId, { difficulty, questionType, questionCount });
      setActiveQuiz(q);
      queryClient.invalidateQueries({ queryKey: ['quizzes', contentId] });
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmit = async () => {
    if (!currentQuiz) return;
    const res = await studyService.submitQuiz(currentQuiz.id, answers);
    setResult(res);
    queryClient.invalidateQueries({ queryKey: ['study-progress'] });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
        <div>
          <label className="block text-xs font-medium mb-1">Difficulty</label>
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)} className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
            <option value="EASY">Easy</option>
            <option value="MEDIUM">Medium</option>
            <option value="HARD">Hard</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Question Type</label>
          <select value={questionType} onChange={(e) => setQuestionType(e.target.value as QuestionType)} className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs">
            <option value="MIXED">Mixed</option>
            <option value="MCQ">Multiple Choice</option>
            <option value="TRUE_FALSE">True / False</option>
            <option value="SHORT_ANSWER">Short Answer</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium mb-1">Questions</label>
          <input type="number" min={1} max={15} value={questionCount} onChange={(e) => setQuestionCount(Number(e.target.value))} className="w-20 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
        </div>
        <button
          type="button"
          disabled={generating}
          onClick={handleGenerate}
          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${generating ? 'animate-spin' : ''}`} />
          {generating ? 'Generating...' : 'Generate Quiz'}
        </button>
      </div>

      {!currentQuiz ? (
        <p className="text-sm text-slate-500 text-center py-8">Generate a quiz above to test your comprehension of this recording.</p>
      ) : result ? (
        <div className="space-y-4">
          <div className="p-5 rounded-2xl bg-brand-50/70 dark:bg-brand-950/30 border border-brand-200 dark:border-brand-800 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Award className="h-8 w-8 text-brand-600" />
              <div>
                <h3 className="font-bold text-lg">Score: {result.score} / {result.totalQuestions} ({result.percentage}%)</h3>
                {result.weakAreas.length > 0 && (
                  <p className="text-xs text-amber-700 dark:text-amber-300">Areas to review: {result.weakAreas.join(', ')}</p>
                )}
              </div>
            </div>
            <button type="button" onClick={() => { setResult(null); setAnswers({}); }} className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs font-semibold">
              Retake Quiz
            </button>
          </div>

          <div className="space-y-3">
            {result.feedback.map((f, idx) => (
              <div key={f.questionId} className={`p-4 rounded-xl border ${f.correct ? 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-800 dark:bg-emerald-950/20' : 'border-rose-200 bg-rose-50/40 dark:border-rose-800 dark:bg-rose-950/20'}`}>
                <div className="flex items-start gap-2">
                  {f.correct ? <CheckCircle2 className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" /> : <XCircle className="h-4 w-4 text-rose-600 mt-0.5 shrink-0" />}
                  <div className="text-sm space-y-1">
                    <p className="font-medium">Q{idx + 1}. {f.questionText}</p>
                    <p className="text-xs">Your answer: <strong>{f.userAnswer || '—'}</strong> • Correct: <strong>{f.correctAnswer}</strong></p>
                    {f.explanation && <p className="text-xs text-slate-600 dark:text-slate-300">{f.explanation}</p>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {currentQuiz.questions.map((q, idx) => (
            <div key={q.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-brand-600 dark:text-brand-400">Question {idx + 1} • {q.questionType.replace('_', ' ')}</span>
                {q.topic && <span className="text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">{q.topic}</span>}
              </div>
              <p className="text-sm font-medium">{q.questionText}</p>

              {q.options.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {q.options.map((opt) => (
                    <label
                      key={opt}
                      className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs cursor-pointer ${
                        answers[q.id] === opt
                          ? 'border-brand-600 bg-brand-50/70 dark:bg-brand-950/40'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`q-${q.id}`}
                        checked={answers[q.id] === opt}
                        onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <input
                  value={answers[q.id] || ''}
                  onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                  placeholder="Type your short answer..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              )}
            </div>
          ))}
          <button type="button" onClick={handleSubmit} className="px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold">
            Submit Quiz Answers
          </button>
        </div>
      )}
    </div>
  );
};

export const FlashcardsTab: React.FC<{ contentId: number }> = ({ contentId }) => {
  const queryClient = useQueryClient();
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [generating, setGenerating] = useState(false);

  const { data: cards = [] } = useQuery({
    queryKey: ['flashcards', contentId],
    queryFn: () => studyService.flashcards(contentId),
  });

  const current = cards[idx];

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      await studyService.generateFlashcards(contentId, 8);
      queryClient.invalidateQueries({ queryKey: ['flashcards', contentId] });
      setIdx(0);
      setFlipped(false);
    } finally {
      setGenerating(false);
    }
  };

  const rate = async (rating: 'EASY' | 'HARD') => {
    if (!current) return;
    await studyService.reviewFlashcard(current.id, rating);
    queryClient.invalidateQueries({ queryKey: ['flashcards', contentId] });
    setFlipped(false);
    if (idx < cards.length - 1) setIdx((i) => i + 1);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-xs text-slate-500 flex items-center gap-1.5">
          <Layers className="h-4 w-4 text-brand-600" />
          {cards.length > 0 ? `Card ${idx + 1} of ${cards.length}` : 'No flashcards yet'}
        </span>
        <button
          type="button"
          disabled={generating}
          onClick={handleGenerate}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${generating ? 'animate-spin' : ''}`} /> Generate More
        </button>
      </div>

      {current && (
        <>
          <div onClick={() => setFlipped((f) => !f)} className="flashcard-perspective cursor-pointer h-56">
            <div className={`flashcard-inner relative w-full h-full ${flipped ? 'flashcard-flipped' : ''}`}>
              <div className="flashcard-face absolute inset-0 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-6 flex flex-col items-center justify-center text-center">
                <span className="text-[11px] font-semibold uppercase text-brand-600 mb-2">{current.topic || 'Concept'} • Click to flip</span>
                <p className="text-base font-medium">{current.question}</p>
              </div>
              <div className="flashcard-face flashcard-back absolute inset-0 rounded-2xl border border-brand-200 dark:border-brand-800 bg-brand-50/50 dark:bg-brand-950/30 p-6 flex flex-col items-center justify-center text-center">
                <span className="text-[11px] font-semibold uppercase text-emerald-600 mb-2">Answer</span>
                <p className="text-sm leading-relaxed">{current.answer}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              <button type="button" disabled={idx === 0} onClick={() => { setIdx((i) => i - 1); setFlipped(false); }} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs disabled:opacity-40">
                Previous
              </button>
              <button type="button" onClick={() => setFlipped((f) => !f)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs">
                <RotateCw className="h-3.5 w-3.5" /> Flip
              </button>
              <button type="button" disabled={idx >= cards.length - 1} onClick={() => { setIdx((i) => i + 1); setFlipped(false); }} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs disabled:opacity-40">
                Next
              </button>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => rate('HARD')} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 text-xs font-medium">
                <ThumbsDown className="h-3.5 w-3.5" /> Mark Difficult
              </button>
              <button type="button" onClick={() => rate('EASY')} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300 text-xs font-medium">
                <ThumbsUp className="h-3.5 w-3.5" /> Mark Easy
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
