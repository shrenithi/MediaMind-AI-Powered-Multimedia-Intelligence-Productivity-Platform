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

  it('allows switching between File and YouTube modes on UploadPage', async () => {
    vi.spyOn(apiModule.contentService, 'folders').mockResolvedValue([]);
    wrapWithProviders(<UploadPage />, '/upload');

    expect(screen.getByText(/Drag and drop your media file here/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /YouTube Link/i }));
    expect(screen.getByPlaceholderText(/youtube\.com\/watch/i)).toBeInTheDocument();
  });
});
