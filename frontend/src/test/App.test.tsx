import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '../context/ThemeContext';
import { AuthProvider } from '../context/AuthContext';
import { LoginPage } from '../pages/LoginPage';
import { RegisterPage } from '../pages/RegisterPage';
import { UploadPage } from '../pages/UploadPage';
import { buildSmartChapters } from '../utils/chapters';
import * as apiModule from '../services/mediamindApi';

function wrapWithProviders(ui: React.ReactElement, initialRoute = '/') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ThemeProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={[initialRoute]}>
            <Routes>
              <Route path="*" element={ui} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

describe('MediaMind Frontend Core Flows', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('renders login form and validates input submission', async () => {
    const loginSpy = vi.spyOn(apiModule.authService, 'login').mockResolvedValue({
      accessToken: 'abc',
      refreshToken: 'def',
      tokenType: 'Bearer',
      expiresInMs: 900000,
      user: {
        id: 1,
        email: 'user@mediamind.ai',
        fullName: 'Test User',
        role: 'USER',
        preferences: {
          theme: 'light',
          defaultSummaryType: 'DETAILED',
          emailNotifications: true,
          deadlineReminderHours: 24,
          autoExtractTasks: true,
        },
      },
    });

    wrapWithProviders(<LoginPage />, '/login');
    expect(screen.getByText(/Welcome back to MediaMind/i)).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText(/Email address/i), 'user@mediamind.ai');
    await userEvent.type(screen.getByLabelText(/Password/i), 'Password123!');
    await userEvent.click(screen.getByRole('button', { name: /Sign in/i }));

    await waitFor(() => expect(loginSpy).toHaveBeenCalledWith({ email: 'user@mediamind.ai', password: 'Password123!' }));
  });

  it('validates password length on registration form', async () => {
    wrapWithProviders(<RegisterPage />, '/register');
    await userEvent.type(screen.getByLabelText(/Full name/i), 'Alice');
    await userEvent.type(screen.getByLabelText(/Email address/i), 'alice@test.com');
    await userEvent.type(screen.getByLabelText(/Password/i), 'short');
    await userEvent.click(screen.getByRole('button', { name: /Create account/i }));

    expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();
  });

  it('allows switching between File and YouTube modes on UploadPage and validates inputs', async () => {
    vi.spyOn(apiModule.contentService, 'folders').mockResolvedValue([]);
    wrapWithProviders(<UploadPage />, '/upload');

    expect(screen.getByRole('heading', { level: 1, name: /Turn every recording/i })).toBeInTheDocument();
    expect(screen.getByText(/Drag and drop your media file here/i)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Audio waveform visualization/i })).toBeInTheDocument();
    expect(screen.getByText('Uploading')).toBeInTheDocument();
    expect(screen.getByText('Transcribing')).toBeInTheDocument();
    expect(screen.getByText('Summarizing')).toBeInTheDocument();
    expect(screen.getByText('Extracting Insights')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: /YouTube Link/i }));
    expect(screen.getByPlaceholderText(/youtube\.com\/watch/i)).toBeInTheDocument();
  });

  it('derives smart chapters strictly from transcript segments and topics', () => {
    const chapters = buildSmartChapters(
      {
        id: 1,
        contentId: 1,
        fullText: 'First segment. Second segment. Third segment. Fourth segment. Fifth segment.',
        wordCount: 10,
        speakers: [],
        segments: [
          { id: 1, segmentIndex: 0, startSeconds: 0, endSeconds: 10, text: 'First segment about architecture.', highlighted: false },
          { id: 2, segmentIndex: 1, startSeconds: 10, endSeconds: 20, text: 'Second segment about databases.', highlighted: false },
          { id: 3, segmentIndex: 2, startSeconds: 20, endSeconds: 30, text: 'Third segment about caching.', highlighted: false },
          { id: 4, segmentIndex: 3, startSeconds: 30, endSeconds: 40, text: 'Fourth segment about scaling.', highlighted: false },
          { id: 5, segmentIndex: 4, startSeconds: 40, endSeconds: 50, text: 'Fifth segment about deployment.', highlighted: false },
        ],
        createdAt: new Date().toISOString(),
      },
      [
        {
          id: 1,
          contentId: 1,
          title: 'Notes',
          contentMarkdown: '# Notes',
          topics: ['Architecture & Storage', 'Scaling & Deployment'],
          keywords: [],
          definitions: [],
          bookmarked: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ]
    );

    expect(chapters.length).toBe(2);
    expect(chapters[0].title).toBe('Architecture & Storage');
    expect(chapters[0].startSeconds).toBe(0);
    expect(chapters[1].title).toBe('Scaling & Deployment');
    expect(chapters[1].startSeconds).toBe(30);
  });

  it('guides user to paste transcript or upload media instead of blind retrying blocked YouTube errors', async () => {
    vi.spyOn(apiModule.contentService, 'folders').mockResolvedValue([]);
    vi.spyOn(apiModule.contentService, 'submitYoutube').mockResolvedValue({
      id: 99,
      title: 'Blocked Video',
      sourceType: 'YOUTUBE',
      category: 'LECTURE',
      status: 'FAILED',
      favorite: false,
      archived: false,
      tags: [],
      errorMessage: "YouTube blocked automated caption retrieval from this server's cloud IP. Please paste the video's transcript manually in the Manual Transcript Fallback field and retry.",
      latestJob: { id: 1, jobType: 'YOUTUBE_PIPELINE', status: 'FAILED', progressPercent: 25, currentStage: 'Failed', attempts: 1, createdAt: new Date().toISOString() },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    const retrySpy = vi.spyOn(apiModule.contentService, 'retry').mockResolvedValue({
      id: 99,
      title: 'Blocked Video',
      sourceType: 'YOUTUBE',
      category: 'LECTURE',
      status: 'QUEUED',
      favorite: false,
      archived: false,
      tags: [],
      latestJob: { id: 2, jobType: 'YOUTUBE_PIPELINE', status: 'QUEUED', progressPercent: 5, currentStage: 'Retry queued', attempts: 2, createdAt: new Date().toISOString() },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    wrapWithProviders(<UploadPage />, '/upload');
    await userEvent.click(screen.getByRole('tab', { name: /YouTube Link/i }));
    await userEvent.type(screen.getByPlaceholderText(/youtube\.com\/watch/i), 'https://www.youtube.com/watch?v=Ol1yCwCsFco');
    await userEvent.click(screen.getByRole('button', { name: /Generate Insights/i }));

    await waitFor(() => expect(screen.getByText(/Automated YouTube Captions Blocked/i)).toBeInTheDocument());
    expect(screen.queryByRole('button', { name: /Retry Processing/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Upload Audio\/Video/i })).toBeInTheDocument();

    const pasteBtn = screen.getByRole('button', { name: /Paste Transcript & Process/i });
    expect(pasteBtn).toBeDisabled();

    await userEvent.type(screen.getByLabelText(/Paste Transcript or Subtitle File/i), 'Manual caption line one.');
    expect(pasteBtn).toBeEnabled();
    await userEvent.click(pasteBtn);

    await waitFor(() => expect(retrySpy).toHaveBeenCalledWith(99, 'Manual caption line one.'));
  });
});
