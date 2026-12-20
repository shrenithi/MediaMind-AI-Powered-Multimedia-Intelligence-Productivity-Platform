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
      <div className="flex flex-wrap items-end gap-3 p-4 rounded-xl bg-slate-50 dark:bg-[#191C1F] border border-slate-200 dark:border-[#2B322E]">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-[#A9ABAF] mb-1">Difficulty</label>
          <select value={difficulty} onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B322E] bg-white dark:bg-[#111417] text-xs text-slate-900 dark:text-[#E1E2E7]">
            <option value="EASY">Easy</option>
            <option value="MEDIUM">Medium</option>
            <option value="HARD">Hard</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-[#A9ABAF] mb-1">Question Type</label>
          <select value={questionType} onChange={(e) => setQuestionType(e.target.value as QuestionType)} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B322E] bg-white dark:bg-[#111417] text-xs text-slate-900 dark:text-[#E1E2E7]">
            <option value="MIXED">Mixed</option>
            <option value="MCQ">Multiple Choice</option>
            <option value="TRUE_FALSE">True / False</option>
            <option value="SHORT_ANSWER">Short Answer</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-[#A9ABAF] mb-1">Questions</label>
          <input type="number" min={1} max={15} value={questionCount} onChange={(e) => setQuestionCount(Number(e.target.value))} className="w-20 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#2B322E] bg-white dark:bg-[#111417] text-xs text-slate-900 dark:text-[#E1E2E7]" />
        </div>
        <button
          type="button"
          disabled={generating}
          onClick={handleGenerate}
          className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#D67845] hover:bg-[#FFB692] text-[#111417] text-xs font-semibold transition-colors"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${generating ? 'animate-spin' : ''}`} />
          {generating ? 'Generating...' : 'Generate Quiz'}
        </button>
      </div>

      {!currentQuiz ? (
        <p className="text-sm text-slate-500 dark:text-[#A9ABAF] text-center py-8">Generate a quiz above to test your comprehension of this recording.</p>
      ) : result ? (
        <div className="space-y-4">
          <div className="p-5 rounded-xl bg-emerald-50/70 dark:bg-[#191C1F] border border-emerald-200 dark:border-[#3A5E4E] flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Award className="h-8 w-8 text-[#D67845]" />
              <div>
                <h3 className="font-bold text-lg text-slate-900 dark:text-[#E1E2E7]">Score: {result.score} / {result.totalQuestions} ({result.percentage}%)</h3>
                {result.weakAreas.length > 0 && (
                  <p className="text-xs text-amber-700 dark:text-[#FFB692]">Areas to review: {result.weakAreas.join(', ')}</p>
                )}
              </div>
            </div>
            <button type="button" onClick={() => { setResult(null); setAnswers({}); }} className="px-3.5 py-1.5 rounded-full bg-white dark:bg-[#22262A] border border-slate-300 dark:border-[#2B322E] text-xs font-semibold">
              Retake Quiz
            </button>
          </div>

          <div className="space-y-3">
            {result.feedback.map((f, idx) => (
              <div key={f.questionId} className={`p-4 rounded-xl border ${f.correct ? 'border-emerald-200 bg-emerald-50/40 dark:border-[#3A5E4E] dark:bg-[#191C1F]' : 'border-rose-200 bg-rose-50/40 dark:border-[#793101] dark:bg-[#221a15]'}`}>
                <div className="flex items-start gap-2">
                  {f.correct ? <CheckCircle2 className="h-4 w-4 text-emerald-500 mt-0.5 shrink-0" /> : <XCircle className="h-4 w-4 text-[#D67845] mt-0.5 shrink-0" />}
                  <div className="text-sm space-y-1">
                    <p className="font-medium text-slate-900 dark:text-[#E1E2E7]">Q{idx + 1}. {f.questionText}</p>
                    <p className="text-xs text-slate-700 dark:text-[#A9ABAF]">Your answer: <strong>{f.userAnswer || '—'}</strong> • Correct: <strong>{f.correctAnswer}</strong></p>
                    {f.explanation && <p className="text-xs text-slate-600 dark:text-[#A9ABAF]">{f.explanation}</p>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {currentQuiz.questions.map((q, idx) => (
            <div key={q.id} className="p-4 rounded-xl border border-slate-200 dark:border-[#2B322E] bg-white dark:bg-[#191C1F] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#3A5E4E] dark:text-[#A8CFBB]">Question {idx + 1} • {q.questionType.replace('_', ' ')}</span>
                {q.topic && <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-[#22262A] text-slate-600 dark:text-[#A9ABAF]">{q.topic}</span>}
              </div>
              <p className="text-sm font-medium text-slate-900 dark:text-[#E1E2E7]">{q.questionText}</p>

              {q.options.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {q.options.map((opt) => (
                    <label
                      key={opt}
                      className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                        answers[q.id] === opt
                          ? 'border-[#3A5E4E] bg-emerald-50/70 dark:border-[#A8CFBB] dark:bg-[#22262A]'
                          : 'border-slate-200 dark:border-[#2B322E]'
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
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-[#2B322E] bg-white dark:bg-[#111417] text-sm"
                />
              )}
            </div>
          ))}
          <button type="button" onClick={handleSubmit} className="px-5 py-2.5 rounded-full bg-[#D67845] hover:bg-[#FFB692] text-[#111417] text-sm font-semibold transition-colors">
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
        <span className="text-xs text-slate-500 dark:text-[#A9ABAF] flex items-center gap-1.5">
          <Layers className="h-4 w-4 text-[#D67845]" />
          {cards.length > 0 ? `Card ${idx + 1} of ${cards.length}` : 'No flashcards yet'}
        </span>
        <button
          type="button"
          disabled={generating}
          onClick={handleGenerate}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-slate-300 dark:border-[#2B322E] bg-white dark:bg-[#191C1F] text-xs font-medium"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${generating ? 'animate-spin' : ''}`} /> Generate More
        </button>
      </div>

      {current && (
        <>
          <div onClick={() => setFlipped((f) => !f)} className="flashcard-perspective cursor-pointer h-56">
            <div className={`flashcard-inner relative w-full h-full ${flipped ? 'flashcard-flipped' : ''}`}>
              <div className="flashcard-face absolute inset-0 rounded-2xl border border-slate-200 dark:border-[#2B322E] bg-slate-50 dark:bg-[#191C1F] p-6 flex flex-col items-center justify-center text-center">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#D67845] mb-2">{current.topic || 'Concept'} • Click to flip</span>
                <p className="text-base font-medium text-slate-900 dark:text-[#E1E2E7]">{current.question}</p>
              </div>
              <div className="flashcard-face flashcard-back absolute inset-0 rounded-2xl border border-emerald-200 dark:border-[#3A5E4E] bg-emerald-50/50 dark:bg-[#22262A] p-6 flex flex-col items-center justify-center text-center">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#3A5E4E] dark:text-[#A8CFBB] mb-2">Answer</span>
                <p className="text-sm leading-relaxed text-slate-800 dark:text-[#E1E2E7]">{current.answer}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              <button type="button" disabled={idx === 0} onClick={() => { setIdx((i) => i - 1); setFlipped(false); }} className="px-3 py-1.5 rounded-full border border-slate-300 dark:border-[#2B322E] text-xs disabled:opacity-40">
                Previous
              </button>
              <button type="button" onClick={() => setFlipped((f) => !f)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-slate-300 dark:border-[#2B322E] text-xs">
                <RotateCw className="h-3.5 w-3.5" /> Flip
              </button>
              <button type="button" disabled={idx >= cards.length - 1} onClick={() => { setIdx((i) => i + 1); setFlipped(false); }} className="px-3 py-1.5 rounded-full border border-slate-300 dark:border-[#2B322E] text-xs disabled:opacity-40">
                Next
              </button>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => rate('HARD')} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-rose-50 text-rose-700 dark:bg-[#221a15] dark:text-[#FFB692] border border-rose-200 dark:border-[#793101] text-xs font-medium">
                <ThumbsDown className="h-3.5 w-3.5" /> Mark Difficult
              </button>
              <button type="button" onClick={() => rate('EASY')} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-[#192620] dark:text-[#A8CFBB] border border-emerald-200 dark:border-[#3A5E4E] text-xs font-medium">
                <ThumbsUp className="h-3.5 w-3.5" /> Mark Easy
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
