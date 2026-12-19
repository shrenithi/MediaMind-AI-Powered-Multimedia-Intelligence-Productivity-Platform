import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { authService } from '../services/mediamindApi';
import { getApiErrorMessage } from '../services/api';

export const ForgotPasswordPage: React.FC = () => {
  const [mode, setMode] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      const res = await authService.forgotPassword(email.trim());
      setMessage(res.message || 'Reset instructions issued.');
      setMode('reset');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setSubmitting(true);
    try {
      await authService.resetPassword(token.trim(), newPassword);
      setMessage('Password reset successfully. You can now sign in.');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-4 py-12">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-brand-600 text-white flex items-center justify-center">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold">Password Recovery</h1>
            <p className="text-xs text-slate-500">Request or apply a password reset token</p>
          </div>
        </div>

        {message && <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-sm text-emerald-700 dark:text-emerald-300">{message}</div>}
        {error && <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-300">{error}</div>}

        <div className="flex gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium">
          <button type="button" onClick={() => setMode('request')} className={`flex-1 py-1.5 rounded-lg ${mode === 'request' ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'}`}>
            1. Request Token
          </button>
          <button type="button" onClick={() => setMode('reset')} className={`flex-1 py-1.5 rounded-lg ${mode === 'reset' ? 'bg-white dark:bg-slate-900 shadow-sm' : 'text-slate-500'}`}>
            2. Reset Password
          </button>
        </div>

        {mode === 'request' ? (
          <form onSubmit={handleRequest} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Account email</label>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
            </div>
            <button type="submit" disabled={submitting} className="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold">
              {submitting ? 'Submitting...' : 'Send Reset Request'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleReset} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Reset token</label>
              <input type="text" required value={token} onChange={(e) => setToken(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">New password</label>
              <input type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
            </div>
            <button type="submit" disabled={submitting} className="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold">
              {submitting ? 'Resetting...' : 'Reset Password'}
            </button>
          </form>
        )}

        <div className="text-center pt-2">
          <Link to="/login" className="text-sm text-brand-600 dark:text-brand-400 hover:underline">Back to Sign in</Link>
        </div>
      </div>
    </div>
  );
};
