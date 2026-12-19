export type SourceType = 'AUDIO' | 'VIDEO' | 'YOUTUBE' | 'MEETING';
export type ContentCategory = 'LECTURE' | 'MEETING' | 'INTERVIEW' | 'TRAINING' | 'PODCAST' | 'RESEARCH' | 'OTHER';
export type ProcessingStatus = 'UPLOADED' | 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
export type SummaryType = 'SHORT' | 'DETAILED' | 'BULLET' | 'EXECUTIVE' | 'MEETING' | 'STUDY';
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'COMPLETED' | 'OVERDUE';
export type PriorityLevel = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type DifficultyLevel = 'EASY' | 'MEDIUM' | 'HARD';
export type QuestionType = 'MCQ' | 'TRUE_FALSE' | 'SHORT_ANSWER' | 'MIXED';
export type FlashcardRating = 'NEW' | 'EASY' | 'HARD' | 'MASTERED';

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  timestamp: string;
}

export interface PagedResponse<T> {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

export interface UserPreferences {
  theme: 'light' | 'dark' | 'system';
  defaultSummaryType: SummaryType;
  emailNotifications: boolean;
  deadlineReminderHours: number;
  autoExtractTasks: boolean;
}

export interface User {
  id: number;
  email: string;
  fullName: string;
  role: string;
  avatarUrl?: string;
  jobTitle?: string;
  organization?: string;
  bio?: string;
  timezone?: string;
  preferences: UserPreferences;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresInMs: number;
  user: User;
}

export interface Folder {
  id: number;
  name: string;
  color: string;
  parentId?: number;
  createdAt: string;
}

export interface Tag {
  id: number;
  name: string;
  color: string;
}

export interface ProcessingJob {
  id: number;
  jobType: string;
  status: ProcessingStatus;
  progressPercent: number;
  currentStage?: string;
  errorMessage?: string;
  attempts: number;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
}

export interface ContentItem {
  id: number;
  title: string;
  description?: string;
  sourceType: SourceType;
  category: ContentCategory;
  status: ProcessingStatus;
  sourceUrl?: string;
  externalVideoId?: string;
  durationSeconds?: number;
  language?: string;
  thumbnailUrl?: string;
  favorite: boolean;
  archived: boolean;
  lastViewedAt?: string;
  errorMessage?: string;
  folder?: Folder;
  tags: Tag[];
  originalFilename?: string;
  fileSizeBytes?: number;
  mimeType?: string;
  latestJob?: ProcessingJob;
  createdAt: string;
  updatedAt: string;
}

export interface TranscriptSegment {
  id: number;
  segmentIndex: number;
  startSeconds: number;
  endSeconds: number;
  text: string;
  highlighted: boolean;
  speakerId?: number;
  speakerName?: string;
}

export interface Transcript {
  id: number;
  contentId: number;
  fullText: string;
  detectedLanguage?: string;
  wordCount: number;
  durationSeconds?: number;
  provider?: string;
  speakers: { id: number; speakerLabel: string; displayName?: string }[];
  segments: TranscriptSegment[];
  createdAt: string;
}

export interface BookmarkItem {
  id: number;
  contentId: number;
  segmentId?: number;
  title: string;
  timestampSeconds?: number;
  noteText?: string;
  createdAt: string;
}

export interface SummaryItem {
  id: number;
  contentId: number;
  summaryType: SummaryType;
  title: string;
  contentMarkdown: string;
  mainIdeas: string[];
  keyDecisions: string[];
  definitions: string[];
  examples: string[];
  conclusions: string[];
  edited: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NoteItem {
  id: number;
  contentId: number;
  title: string;
  contentMarkdown: string;
  topics: string[];
  keywords: string[];
  definitions: string[];
  personalNotes?: string;
  bookmarked: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Citation {
  segment_index: number;
  start_seconds: number;
  end_seconds: number;
  excerpt: string;
}

export interface AiMessage {
  id: number;
  role: 'USER' | 'ASSISTANT';
  messageText: string;
  citations: Citation[];
  grounded: boolean;
  createdAt: string;
}

export interface AiConversation {
  id: number;
  contentId?: number;
  title: string;
  messages: AiMessage[];
  updatedAt: string;
}

export interface QuizQuestion {
  id: number;
  questionIndex: number;
  questionType: 'MCQ' | 'TRUE_FALSE' | 'SHORT_ANSWER';
  questionText: string;
  options: string[];
  topic?: string;
}

export interface Quiz {
  id: number;
  contentId: number;
  title: string;
  difficulty: DifficultyLevel;
  questionType: QuestionType;
  totalQuestions: number;
  questions: QuizQuestion[];
  createdAt: string;
}

export interface QuizAttemptResult {
  attemptId: number;
  quizId: number;
  quizTitle: string;
  score: number;
  totalQuestions: number;
  percentage: number;
  weakAreas: string[];
  feedback: {
    questionId: number;
    questionText: string;
    userAnswer: string;
    correctAnswer: string;
    correct: boolean;
    explanation?: string;
    topic?: string;
  }[];
  completedAt: string;
}

export interface Flashcard {
  id: number;
  contentId: number;
  question: string;
  answer: string;
  topic?: string;
  difficultyRating: FlashcardRating;
  reviewCount: number;
  lastReviewedAt?: string;
}

export interface LearningProgress {
  completedQuizzes: number;
  averageQuizScore: number;
  totalFlashcards: number;
  masteredFlashcards: number;
  needsReviewFlashcards: number;
  topicsStudied: string[];
  recentAttempts: {
    id: number;
    quizId: number;
    quizTitle: string;
    contentId: number;
    contentTitle: string;
    score: number;
    totalQuestions: number;
    percentage: number;
    weakAreas: string[];
    completedAt: string;
  }[];
}

export interface MeetingDecision {
  id: number;
  title: string;
  description: string;
  relatedTopic?: string;
  timestampSeconds?: number;
}

export interface ActionItem {
  id: number;
  contentId: number;
  contentTitle: string;
  description: string;
  assignee: string;
  dueDate?: string;
  priority: PriorityLevel;
  relatedDiscussion?: string;
  timestampSeconds?: number;
  convertedTaskId?: number;
  createdAt: string;
}

export interface MeetingMinutes {
  id: number;
  contentId: number;
  meetingTitle: string;
  meetingDate?: string;
  participants: string[];
  agenda: string[];
  discussionPoints: string[];
  conclusions: string[];
  followUps: string[];
  unresolvedQuestions: string[];
  decisions: MeetingDecision[];
  actionItems: ActionItem[];
  createdAt: string;
}

export interface TaskItem {
  id: number;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: PriorityLevel;
  dueDate?: string;
  completedAt?: string;
  contentId?: number;
  contentTitle?: string;
  actionItemId?: number;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: number;
  type: string;
  title: string;
  message: string;
  referenceType?: string;
  referenceId?: number;
  read: boolean;
  createdAt: string;
}

export interface DashboardOverview {
  stats: {
    totalFiles: number;
    processedRecordings: number;
    generatedSummaries: number;
    completedTasks: number;
    pendingTasks: number;
    upcomingDeadlines: number;
    totalFlashcards: number;
    completedQuizzes: number;
  };
  recentContent: ContentItem[];
  upcomingTasks: TaskItem[];
  recentSummaries: {
    id: number;
    contentId: number;
    contentTitle: string;
    summaryType: string;
    title: string;
    createdAt: string;
  }[];
  recentActivities: {
    id: number;
    contentId: number;
    contentTitle: string;
    stage: string;
    status: string;
    progressPercent: number;
    timestamp: string;
  }[];
  contentTypeDistribution: { name: string; value: number }[];
  taskBreakdown: { name: string; value: number }[];
  weeklyActivity: { date: string; uploads: number; tasksCompleted: number; studySessions: number }[];
}

export interface GlobalSearchResult {
  query: string;
  results: {
    type: 'CONTENT' | 'TRANSCRIPT' | 'SUMMARY' | 'NOTE' | 'TASK' | 'DECISION';
    id: number;
    contentId?: number;
    title: string;
    snippet: string;
    timestampSeconds?: number;
  }[];
}
