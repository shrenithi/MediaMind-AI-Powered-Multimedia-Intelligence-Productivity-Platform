import { api, tokenStorage } from './api';
import type {
  ActionItem,
  AiConversation,
  ApiResponse,
  AuthResponse,
  BookmarkItem,
  ContentItem,
  DashboardOverview,
  DifficultyLevel,
  Flashcard,
  FlashcardRating,
  Folder,
  GlobalSearchResult,
  LearningProgress,
  MeetingMinutes,
  NoteItem,
  NotificationItem,
  PagedResponse,
  PriorityLevel,
  ProcessingJob,
  QuestionType,
  Quiz,
  QuizAttemptResult,
  SummaryItem,
  SummaryType,
  Tag,
  TaskItem,
  TaskStatus,
  Transcript,
  User,
  UserPreferences,
} from '../types';

export const authService = {
  register: (data: { fullName: string; email: string; password: string }) =>
    api.post<ApiResponse<AuthResponse>>('/auth/register', data).then((r) => r.data.data),
  login: (data: { email: string; password: string }) =>
    api.post<ApiResponse<AuthResponse>>('/auth/login', data).then((r) => r.data.data),
  logout: (refreshToken?: string | null) =>
    api.post<ApiResponse<void>>('/auth/logout', { refreshToken }).then((r) => r.data),
  forgotPassword: (email: string) =>
    api.post<ApiResponse<void>>('/auth/forgot-password', { email }).then((r) => r.data),
  resetPassword: (token: string, newPassword: string) =>
    api.post<ApiResponse<void>>('/auth/reset-password', { token, newPassword }).then((r) => r.data),
};

export const userService = {
  me: () => api.get<ApiResponse<User>>('/users/me').then((r) => r.data.data),
  updateProfile: (data: { fullName: string; jobTitle?: string; organization?: string; bio?: string; timezone?: string }) =>
    api.put<ApiResponse<User>>('/users/me', data).then((r) => r.data.data),
  uploadAvatar: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.post<ApiResponse<User>>('/users/me/avatar', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then((r) => r.data.data);
  },
  updatePreferences: (data: UserPreferences) =>
    api.put<ApiResponse<UserPreferences>>('/users/me/preferences', data).then((r) => r.data.data),
  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    api.post<ApiResponse<void>>('/users/me/change-password', data).then((r) => r.data),
};

export const dashboardService = {
  overview: () => api.get<ApiResponse<DashboardOverview>>('/dashboard').then((r) => r.data.data),
};

export const contentService = {
  upload: (formData: FormData, onProgress?: (pct: number) => void) =>
    api.post<ApiResponse<ContentItem>>('/contents/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (e) => {
        if (onProgress && e.total) {
          onProgress(Math.round((e.loaded * 100) / e.total));
        }
      },
    }).then((r) => r.data.data),
  submitYoutube: (data: {
    title: string;
    sourceUrl: string;
    category: string;
    description?: string;
    folderId?: number;
    tags?: string[];
    fallbackTranscriptText?: string;
  }) => api.post<ApiResponse<ContentItem>>('/contents/youtube', data).then((r) => r.data.data),
  list: (params?: Record<string, unknown>) =>
    api.get<ApiResponse<PagedResponse<ContentItem>>>('/contents', { params }).then((r) => r.data.data),
  get: (id: number) => api.get<ApiResponse<ContentItem>>(`/contents/${id}`).then((r) => r.data.data),
  update: (id: number, data: Partial<ContentItem> & { folderId?: number; tags?: string[] }) =>
    api.put<ApiResponse<ContentItem>>(`/contents/${id}`, data).then((r) => r.data.data),
  retry: (id: number, fallbackTranscriptText?: string) =>
    api.post<ApiResponse<ContentItem>>(`/contents/${id}/retry`, { fallbackTranscriptText }).then((r) => r.data.data),
  jobs: (id: number) => api.get<ApiResponse<ProcessingJob[]>>(`/contents/${id}/jobs`).then((r) => r.data.data),
  delete: (id: number) => api.delete<ApiResponse<void>>(`/contents/${id}`).then((r) => r.data),
  folders: () => api.get<ApiResponse<Folder[]>>('/folders').then((r) => r.data.data),
  createFolder: (data: { name: string; color?: string }) =>
    api.post<ApiResponse<Folder>>('/folders', data).then((r) => r.data.data),
  deleteFolder: (id: number) => api.delete<ApiResponse<void>>(`/folders/${id}`).then((r) => r.data),
  tags: () => api.get<ApiResponse<Tag[]>>('/tags').then((r) => r.data.data),
};

export const transcriptService = {
  get: (contentId: number, search?: string) =>
    api.get<ApiResponse<Transcript>>(`/contents/${contentId}/transcript`, { params: { search } }).then((r) => r.data.data),
  toggleHighlight: (segmentId: number) =>
    api.patch<ApiResponse<Transcript['segments'][0]>>(`/transcript-segments/${segmentId}/highlight`).then((r) => r.data.data),
  renameSpeaker: (contentId: number, speakerId: number, displayName: string) =>
    api.patch(`/contents/${contentId}/speakers/${speakerId}`, { displayName }).then((r) => r.data.data),
  bookmarks: (contentId: number) =>
    api.get<ApiResponse<BookmarkItem[]>>(`/contents/${contentId}/bookmarks`).then((r) => r.data.data),
  createBookmark: (contentId: number, data: { segmentId?: number; title: string; timestampSeconds?: number; noteText?: string }) =>
    api.post<ApiResponse<BookmarkItem>>(`/contents/${contentId}/bookmarks`, data).then((r) => r.data.data),
  deleteBookmark: (bookmarkId: number) =>
    api.delete(`/bookmarks/${bookmarkId}`).then((r) => r.data),
};

export const knowledgeService = {
  summaries: (contentId: number) =>
    api.get<ApiResponse<SummaryItem[]>>(`/contents/${contentId}/summaries`).then((r) => r.data.data),
  generateSummary: (contentId: number, summaryType: SummaryType) =>
    api.post<ApiResponse<SummaryItem>>(`/contents/${contentId}/summaries/generate`, null, { params: { summaryType } }).then((r) => r.data.data),
  updateSummary: (summaryId: number, data: { title?: string; contentMarkdown: string }) =>
    api.put<ApiResponse<SummaryItem>>(`/summaries/${summaryId}`, data).then((r) => r.data.data),
  notes: (contentId: number) =>
    api.get<ApiResponse<NoteItem[]>>(`/contents/${contentId}/notes`).then((r) => r.data.data),
  generateNotes: (contentId: number) =>
    api.post<ApiResponse<NoteItem>>(`/contents/${contentId}/notes/generate`).then((r) => r.data.data),
  updateNote: (noteId: number, data: { title?: string; contentMarkdown?: string; personalNotes?: string; bookmarked?: boolean }) =>
    api.put<ApiResponse<NoteItem>>(`/notes/${noteId}`, data).then((r) => r.data.data),
};

export const studyService = {
  conversations: (contentId: number) =>
    api.get<ApiResponse<AiConversation[]>>(`/contents/${contentId}/conversations`).then((r) => r.data.data),
  ask: (contentId: number, data: { conversationId?: number; question: string }) =>
    api.post<ApiResponse<{ conversationId: number; userMessage: AiConversation['messages'][0]; assistantMessage: AiConversation['messages'][0] }>>(
      `/contents/${contentId}/ask`, data
    ).then((r) => r.data.data),
  quizzes: (contentId?: number) =>
    api.get<ApiResponse<Quiz[]>>(contentId ? `/contents/${contentId}/quizzes` : '/study/quizzes').then((r) => r.data.data),
  generateQuiz: (contentId: number, data: { difficulty: DifficultyLevel; questionType: QuestionType; questionCount: number }) =>
    api.post<ApiResponse<Quiz>>(`/contents/${contentId}/quizzes/generate`, data).then((r) => r.data.data),
  submitQuiz: (quizId: number, answers: Record<number, string>) =>
    api.post<ApiResponse<QuizAttemptResult>>(`/quizzes/${quizId}/submit`, { answers }).then((r) => r.data.data),
  flashcards: (contentId?: number) =>
    api.get<ApiResponse<Flashcard[]>>(contentId ? `/contents/${contentId}/flashcards` : '/study/flashcards').then((r) => r.data.data),
  generateFlashcards: (contentId: number, count = 8) =>
    api.post<ApiResponse<Flashcard[]>>(`/contents/${contentId}/flashcards/generate`, null, { params: { count } }).then((r) => r.data.data),
  reviewFlashcard: (flashcardId: number, rating: FlashcardRating) =>
    api.patch<ApiResponse<Flashcard>>(`/flashcards/${flashcardId}/review`, { rating }).then((r) => r.data.data),
  progress: () =>
    api.get<ApiResponse<LearningProgress>>('/study/progress').then((r) => r.data.data),
};

export const meetingService = {
  list: () => api.get<ApiResponse<MeetingMinutes[]>>('/meetings').then((r) => r.data.data),
  get: (contentId: number) => api.get<ApiResponse<MeetingMinutes>>(`/contents/${contentId}/meeting`).then((r) => r.data.data),
  analyze: (contentId: number) => api.post<ApiResponse<MeetingMinutes>>(`/contents/${contentId}/meeting/analyze`).then((r) => r.data.data),
  actionItems: (contentId?: number) =>
    api.get<ApiResponse<ActionItem[]>>(contentId ? `/contents/${contentId}/action-items` : '/action-items').then((r) => r.data.data),
  convertToTask: (actionItemId: number) =>
    api.post<ApiResponse<{ taskId: number }>>(`/action-items/${actionItemId}/convert-task`).then((r) => r.data.data),
};

export const taskService = {
  list: (params?: { status?: TaskStatus; priority?: PriorityLevel; query?: string; contentId?: number }) =>
    api.get<ApiResponse<TaskItem[]>>('/tasks', { params }).then((r) => r.data.data),
  create: (data: { title: string; description?: string; status?: TaskStatus; priority?: PriorityLevel; dueDate?: string; contentId?: number }) =>
    api.post<ApiResponse<TaskItem>>('/tasks', data).then((r) => r.data.data),
  update: (taskId: number, data: { title: string; description?: string; status?: TaskStatus; priority?: PriorityLevel; dueDate?: string }) =>
    api.put<ApiResponse<TaskItem>>(`/tasks/${taskId}`, data).then((r) => r.data.data),
  updateStatus: (taskId: number, status: TaskStatus) =>
    api.patch<ApiResponse<TaskItem>>(`/tasks/${taskId}/status`, { status }).then((r) => r.data.data),
  delete: (taskId: number) => api.delete<ApiResponse<void>>(`/tasks/${taskId}`).then((r) => r.data),
};

export const notificationService = {
  list: (page = 0, size = 20) =>
    api.get<ApiResponse<PagedResponse<NotificationItem>>>('/notifications', { params: { page, size } }).then((r) => r.data.data),
  unreadCount: () => api.get<ApiResponse<{ unreadCount: number }>>('/notifications/unread-count').then((r) => r.data.data.unreadCount),
  markRead: (id: number) => api.patch(`/notifications/${id}/read`).then((r) => r.data),
  markAllRead: () => api.post('/notifications/read-all').then((r) => r.data),
};

export const searchService = {
  globalSearch: (q: string) => api.get<ApiResponse<GlobalSearchResult>>('/search', { params: { q } }).then((r) => r.data.data),
};

export async function downloadAuthenticatedExport(path: string, filename: string): Promise<void> {
  const token = tokenStorage.getAccess();
  const base = import.meta.env.VITE_API_BASE_URL || '/api/v1';
  const res = await fetch(`${base}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error('Failed to download export');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
