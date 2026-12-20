import React, { useState } from 'react';
import { BookOpen, Eye, EyeOff, GraduationCap, KeyRound, User, LogIn, ShieldCheck } from 'lucide-react';
import { apiFetch, setStoredToken } from '../api.js';

export default function LoginView({ onLogin }) {
  const [loginMode, setLoginMode] = useState('student'); // 'student' | 'teacher'
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!userId.trim() || !password) {
      setError('Please enter both your User ID / Username and Password.');
      return;
    }
    setLoading(true);
    try {
      const data = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ userId: userId.trim(), password }),
      });
      setStoredToken(data.token);
      onLogin(data.user);
    } catch (err) {
      setError(err.message || 'Invalid User ID or Password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen relative flex flex-col items-center justify-center px-4 py-10 text-[var(--text-primary)]">
      {/* Main Warm Stationery Login Card */}
      <div className="relative z-10 w-full max-w-md paper-card p-8 sm:p-10">
        {/* Crest & Title */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-[6px] bg-[var(--bg-page)] border border-[var(--border-edge)] mb-4">
            <BookOpen className="w-7 h-7 text-[var(--accent-primary)]" />
          </div>
          <p className="text-[11px] uppercase tracking-[0.24em] text-[var(--accent-primary)] font-semibold mb-1.5">
            Study Sanctuary
          </p>
          <h1 className="font-luxury text-4xl sm:text-5xl font-bold tracking-wide brand-ink-title">
            SR CLASS
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-2 leading-relaxed">
            {loginMode === 'student'
              ? 'Sign in with your teacher-assigned User ID & Password to open your Student Page.'
              : 'Sign in with your Teacher Admin credentials to manage students, fees & classes.'}
          </p>
        </div>

        {/* Physical Segmented Control: Student Page vs Teacher Admin */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-[6px] bg-[var(--bg-page)] border border-[var(--border-edge)] mb-6">
          <button
            type="button"
            onClick={() => {
              setLoginMode('student');
              setError('');
            }}
            className={`py-2 px-3 rounded-[4px] text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              loginMode === 'student'
                ? 'bg-[var(--accent-primary)] text-[var(--bg-surface)] border border-[var(--accent-hover)] shadow-[var(--shadow-control)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            <span>Student Page</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setLoginMode('teacher');
              setError('');
            }}
            className={`py-2 px-3 rounded-[4px] text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
              loginMode === 'teacher'
                ? 'bg-[var(--accent-primary)] text-[var(--bg-surface)] border border-[var(--accent-hover)] shadow-[var(--shadow-control)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Teacher Admin</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
              {loginMode === 'student' ? 'Student User ID or Name' : 'Teacher User ID'}
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                placeholder={
                  loginMode === 'student'
                    ? 'Enter your Student User ID or Name'
                    : 'Enter your Teacher User ID'
                }
                autoComplete="username"
                className="paper-input w-full pl-10 pr-4 py-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
              Password
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                className="paper-input w-full pl-10 pr-10 py-3 text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] p-1 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-[5px] bg-[var(--status-err-bg)] border border-[var(--status-err-border)] px-4 py-3 text-xs text-[var(--status-err-text)]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full py-3 font-semibold text-sm tracking-wide disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>
              {loading
                ? 'Verifying Access...'
                : loginMode === 'student'
                ? 'Open Student Page'
                : 'Open Teacher Admin Panel'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
