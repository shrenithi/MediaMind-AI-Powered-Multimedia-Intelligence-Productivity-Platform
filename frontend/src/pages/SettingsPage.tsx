import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { userService } from '../services/mediamindApi';
import { getApiErrorMessage } from '../services/api';
import type { SummaryType } from '../types';

export const SettingsPage: React.FC = () => {
  const { user, setUser } = useAuth();
  const { theme, setTheme } = useTheme();

  const [fullName, setFullName] = useState(user?.fullName || '');
  const [jobTitle, setJobTitle] = useState(user?.jobTitle || '');
  const [organization, setOrganization] = useState(user?.organization || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [timezone, setTimezone] = useState(user?.timezone || 'UTC');

  const [defaultSummaryType, setDefaultSummaryType] = useState<SummaryType>(
    user?.preferences?.defaultSummaryType || 'DETAILED'
  );
  const [emailNotifications, setEmailNotifications] = useState(
    user?.preferences?.emailNotifications ?? true
  );
  const [deadlineReminderHours, setDeadlineReminderHours] = useState(
    user?.preferences?.deadlineReminderHours ?? 24
  );
  const [autoExtractTasks, setAutoExtractTasks] = useState(
    user?.preferences?.autoExtractTasks ?? true
  );

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');
    try {
      const updated = await userService.updateProfile({ fullName, jobTitle, organization, bio, timezone });
      setUser(updated);
      setStatusMsg('Profile updated successfully.');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err));
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg('');
    setErrorMsg('');
    try {
      const updated = await userService.uploadAvatar(file);
      setUser(updated);
      setStatusMsg('Profile picture uploaded.');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err));
    }
  };

  const savePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');
    try {
      const prefs = await userService.updatePreferences({
        theme,
        defaultSummaryType,
        emailNotifications,
        deadlineReminderHours,
        autoExtractTasks,
      });
      if (user) setUser({ ...user, preferences: prefs });
      setStatusMsg('Preferences saved.');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err));
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');
    try {
      await userService.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setStatusMsg('Password updated successfully.');
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err));
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Profile & Account Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Manage your profile, AI processing preferences, theme, and security.</p>
      </div>

      {statusMsg && <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-sm text-emerald-700 dark:text-emerald-300">{statusMsg}</div>}
      {errorMsg && <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-300">{errorMsg}</div>}

      {/* Profile */}
      <form onSubmit={saveProfile} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-full bg-brand-600 text-white font-semibold flex items-center justify-center">
              {user?.fullName?.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <h2 className="text-base font-semibold">Profile Details</h2>
              <p className="text-xs text-slate-500">{user?.email}</p>
            </div>
          </div>
          <label className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
            Upload Picture
            <input type="file" accept=".png,.jpg,.jpeg,.webp" className="hidden" onChange={handleAvatarUpload} />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Full name</label>
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} required className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Job title / Role</label>
            <input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Organization</label>
            <input value={organization} onChange={(e) => setOrganization(e.target.value)} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Timezone</label>
            <input value={timezone} onChange={(e) => setTimezone(e.target.value)} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Bio</label>
          <textarea rows={2} value={bio} onChange={(e) => setBio(e.target.value)} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
        </div>
        <button type="submit" className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold">
          Save Profile
        </button>
      </form>

      {/* Preferences */}
      <form onSubmit={savePreferences} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
        <h2 className="text-base font-semibold">Workspace & AI Preferences</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Theme</label>
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value as 'light' | 'dark' | 'system')}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="system">System</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Default Summary Style</label>
            <select
              value={defaultSummaryType}
              onChange={(e) => setDefaultSummaryType(e.target.value as SummaryType)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              <option value="SHORT">Short</option>
              <option value="DETAILED">Detailed</option>
              <option value="BULLET">Bullet Points</option>
              <option value="EXECUTIVE">Executive</option>
              <option value="MEETING">Meeting</option>
              <option value="STUDY">Study</option>
            </select>
          </div>
        </div>
        <div className="space-y-2">
          <label className="flex items-center gap-2.5 text-sm">
            <input type="checkbox" checked={autoExtractTasks} onChange={(e) => setAutoExtractTasks(e.target.checked)} className="rounded" />
            Automatically create tasks from extracted action items
          </label>
          <label className="flex items-center gap-2.5 text-sm">
            <input type="checkbox" checked={emailNotifications} onChange={(e) => setEmailNotifications(e.target.checked)} className="rounded" />
            Enable deadline & processing notifications
          </label>
        </div>
        <div className="max-w-xs">
          <label className="block text-sm font-medium mb-1">Deadline reminder window (hours)</label>
          <input
            type="number"
            min={1}
            max={168}
            value={deadlineReminderHours}
            onChange={(e) => setDeadlineReminderHours(Number(e.target.value))}
            className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
        </div>
        <button type="submit" className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold">
          Save Preferences
        </button>
      </form>

      {/* Change Password */}
      <form onSubmit={handleChangePassword} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
        <h2 className="text-base font-semibold">Change Password</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Current password</label>
            <input type="password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">New password (min 8 chars)</label>
            <input type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
          </div>
        </div>
        <button type="submit" className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-sm font-semibold">
          Update Password
        </button>
      </form>
    </div>
  );
};
