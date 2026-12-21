import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BellRing,
  BookOpen,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Eye,
  LogOut,
  MessageSquare,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Timer,
  Wallet,
  XCircle,
  X,
} from 'lucide-react';
import {
  apiFetch,
  formatMonthLabel,
  formatOrdinalClass,
  formatOrdinalDay,
  getTodayISO,
} from '../api.js';
import AttendanceCalendar from './AttendanceCalendar.jsx';

export default function StudentPortal({
  user,
  onLogout,
  previewStudentId = null,
  onExitPreview = null,
}) {
  const isPreview = Boolean(previewStudentId);
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Take Holiday Modal state
  const [holidayModalOpen, setHolidayModalOpen] = useState(false);
  const [holidayDate, setHolidayDate] = useState(getTodayISO());
  const [holidayReason, setHolidayReason] = useState('');
  const [submittingHoliday, setSubmittingHoliday] = useState(false);
  const [holidaySuccess, setHolidaySuccess] = useState('');
  const [holidayError, setHolidayError] = useState('');

  // Study Focus Timer state
  const [timerMinutes, setTimerMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [studySubject, setStudySubject] = useState('Mathematics & Problem Solving');
  const timerRef = useRef(null);

  const loadDashboard = useCallback(async () => {
    try {
      const endpoint = previewStudentId
        ? `/api/teacher/students/${previewStudentId}/preview`
        : '/api/student/dashboard';
      const data = await apiFetch(endpoint);
      setDashboard(data);
      setError('');
    } catch (err) {
      setError(err.message || 'Could not load student sanctuary.');
    } finally {
      setLoading(false);
    }
  }, [previewStudentId]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        loadDashboard();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [loadDashboard]);

  // Study Focus Timer loop
  useEffect(() => {
    if (!timerRunning) return;
    timerRef.current = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timerRef.current);
          setTimerRunning(false);
          if (!isPreview) {
            apiFetch('/api/student/study-sessions', {
              method: 'POST',
              body: JSON.stringify({ subject: studySubject, minutes: timerMinutes }),
            })
              .then(() => loadDashboard())
              .catch(() => {});
          }
          return timerMinutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [timerRunning, studySubject, timerMinutes, loadDashboard, isPreview]);

  const handleSelectPreset = (mins) => {
    setTimerRunning(false);
    setTimerMinutes(mins);
    setSecondsLeft(mins * 60);
  };

  const handleLogQuickSession = async () => {
    if (isPreview) return;
    const elapsedMins = Math.max(1, Math.round((timerMinutes * 60 - secondsLeft) / 60) || 5);
    try {
      await apiFetch('/api/student/study-sessions', {
        method: 'POST',
        body: JSON.stringify({ subject: studySubject, minutes: elapsedMins }),
      });
      setTimerRunning(false);
      setSecondsLeft(timerMinutes * 60);
      loadDashboard();
    } catch {
      // ignore
    }
  };

  const handleHolidaySubmit = async (e) => {
    e.preventDefault();
    if (!holidayReason.trim() || isPreview) return;
    setHolidayError('');
    setSubmittingHoliday(true);
    try {
      await apiFetch('/api/student/holiday-request', {
        method: 'POST',
        body: JSON.stringify({ holidayDate, reason: holidayReason.trim() }),
      });
      setHolidayReason('');
      setHolidayModalOpen(false);
      setHolidaySuccess('Holiday request sent to your teacher for approval.');
      setTimeout(() => setHolidaySuccess(''), 4000);
      loadDashboard();
    } catch (err) {
      setHolidayError(err.message || 'Could not send holiday request.');
    } finally {
      setSubmittingHoliday(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 rounded-full border-2 border-[var(--accent-primary)] border-t-transparent animate-spin mx-auto" />
          <p className="text-xs uppercase tracking-[0.24em] text-[var(--text-secondary)] font-semibold">
            Opening Study Sanctuary...
          </p>
        </div>
      </div>
    );
  }

  if (error || !dashboard) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="paper-card p-8 max-w-md text-center space-y-4">
          <p className="text-[var(--status-err-text)] text-sm">{error || 'Unable to load dashboard.'}</p>
          <button
            onClick={onLogout}
            className="btn-primary px-5 py-2.5 font-semibold text-sm cursor-pointer"
          >
            Return to Login
          </button>
        </div>
      </div>
    );
  }

  const { student, fee, attendance, saturdayTests, holidayRequests, messages, study } = dashboard;
  const testMarks = saturdayTests?.marks || [];
  const minsStr = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secsStr = String(secondsLeft % 60).padStart(2, '0');
  const timerPct = Math.round(((timerMinutes * 60 - secondsLeft) / (timerMinutes * 60)) * 100);

  return (
    <div className="min-h-screen text-[var(--text-primary)] relative pb-16">
      {/* Sticky Top Wrapper (Preview Banner + Header) */}
      <div className="sticky top-0 z-30">
        {isPreview && (
          <div className="bg-[var(--status-warn-bg)] border-b border-[var(--border-edge)] px-4 py-2.5">
            <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs sm:text-sm text-[var(--text-primary)]">
                <Eye className="w-4 h-4 text-[var(--accent-primary)]" />
                <span>
                  <strong>Teacher Preview:</strong> Viewing the Student Page as{' '}
                  <strong>{student.name}</strong> (Class {formatOrdinalClass(student.classLevel)})
                </span>
              </div>
              <button
                onClick={onExitPreview}
                className="btn-primary flex items-center gap-1.5 px-3.5 py-1.5 font-semibold text-xs cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Teacher Admin Panel</span>
              </button>
            </div>
          </div>
        )}

        {/* Top Warm Stationery Header */}
        <header className="border-b border-[var(--border-edge)] bg-[var(--bg-surface)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-[4.5rem] py-2 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-[6px] bg-[var(--bg-page)] border border-[var(--border-edge)] flex items-center justify-center">
                <BookOpen className="w-5 h-5 text-[var(--accent-primary)]" />
              </div>
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="font-luxury text-2xl font-bold tracking-wide brand-ink-title">
                    SR CLASS
                  </span>
                  <span className="px-2.5 py-0.5 rounded-[4px] text-[11px] font-semibold bg-[var(--bg-page)] border border-[var(--border-edge)] text-[var(--accent-primary)]">
                    Class {formatOrdinalClass(student.classLevel)}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  Welcome, <span className="text-[var(--text-primary)] font-semibold">{student.name}</span> • ID:{' '}
                  <span className="font-mono-code text-[var(--text-primary)]">{student.userId}</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {!isPreview && (
                <button
                  onClick={() => {
                    setHolidayError('');
                    setHolidayModalOpen(true);
                  }}
                  className="btn-primary flex items-center gap-2 px-4 py-2 font-semibold text-xs sm:text-sm cursor-pointer"
                >
                  <CalendarPlus className="w-4 h-4" />
                  <span>Take Holiday</span>
                </button>
              )}

              {isPreview ? (
                <button
                  onClick={onExitPreview}
                  className="btn-primary flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Admin Panel</span>
                </button>
              ) : (
                <button
                  onClick={onLogout}
                  className="btn-secondary flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium hover:border-[var(--status-err-border)] hover:text-[var(--status-err-text)] cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              )}
            </div>
          </div>
        </header>
      </div>

      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-7 space-y-7">
        {/* Feedback toast */}
        {holidaySuccess && (
          <div className="rounded-[6px] bg-[var(--status-ok-bg)] border border-[var(--status-ok-border)] px-5 py-3.5 text-sm text-[var(--status-ok-text)] flex items-center gap-2.5 shadow-[var(--shadow-card)]">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>{holidaySuccess}</span>
          </div>
        )}

        {/* Monthly Fee Reminder Hero Card */}
        <section
          className={`paper-card p-6 ${
            fee.status === 'paid'
              ? 'border-[var(--status-ok-border)]'
              : fee.reminderState === 'due_today' || fee.reminderState === 'overdue'
              ? 'border-[var(--status-warn-border)]'
              : ''
          }`}
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-start gap-4">
              <div
                className={`w-12 h-12 rounded-[6px] flex items-center justify-center shrink-0 border ${
                  fee.status === 'paid'
                    ? 'bg-[var(--status-ok-bg)] border-[var(--status-ok-border)] text-[var(--status-ok-text)]'
                    : 'bg-[var(--status-warn-bg)] border-[var(--status-warn-border)] text-[var(--status-warn-text)]'
                }`}
              >
                {fee.status === 'paid' ? (
                  <CheckCircle2 className="w-6 h-6" />
                ) : (
                  <BellRing className="w-6 h-6" />
                )}
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-[11px] uppercase tracking-[0.2em] font-semibold text-[var(--accent-primary)]">
                    Monthly Fee Reminder • Every {formatOrdinalDay(fee.reminderDay)} of the Month
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-[4px] text-[11px] font-semibold uppercase tracking-wide border ${
                      fee.status === 'paid'
                        ? 'bg-[var(--status-ok-bg)] text-[var(--status-ok-text)] border-[var(--status-ok-border)]'
                        : 'bg-[var(--status-err-bg)] text-[var(--status-err-text)] border-[var(--status-err-border)]'
                    }`}
                  >
                    {fee.status === 'paid' ? 'Paid' : 'Unpaid'}
                  </span>
                </div>

                <h2 className="font-luxury text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-1">
                  {fee.status === 'paid'
                    ? `${formatMonthLabel(fee.currentMonthKey)} Fee Received`
                    : fee.reminderState === 'due_today'
                    ? `Fee Reminder: Today is the ${formatOrdinalDay(fee.reminderDay)} — Monthly Fee Due`
                    : fee.reminderState === 'overdue'
                    ? `Monthly Fee Reminder (${formatOrdinalDay(fee.reminderDay)}) — Payment Pending`
                    : `Upcoming Fee Reminder on the ${formatOrdinalDay(fee.reminderDay)} of ${formatMonthLabel(fee.currentMonthKey)}`}
                </h2>

                <p className="text-sm text-[var(--text-secondary)] mt-1">
                  Monthly Fee:{' '}
                  <span className="font-semibold text-[var(--text-primary)]">
                    ₹{Number(fee.amount || 0).toLocaleString()}
                  </span>{' '}
                  • Recurring reminder date:{' '}
                  <span className="font-semibold text-[var(--text-primary)]">
                    {formatOrdinalDay(fee.reminderDay)} of every month
                  </span>
                  {fee.paidAt && (
                    <span className="text-[var(--status-ok-text)] font-medium">
                      {' '}
                      • Paid on {new Date(fee.paidAt).toLocaleDateString()}
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="paper-inset px-5 py-3 text-right">
                <div className="text-[11px] uppercase tracking-wider text-[var(--text-secondary)] font-medium">
                  {formatMonthLabel(fee.currentMonthKey)}
                </div>
                <div className="text-xl font-bold text-[var(--text-primary)] flex items-center gap-1.5 justify-end">
                  <Wallet className="w-4 h-4 text-[var(--accent-primary)]" />
                  <span>₹{Number(fee.amount || 0).toLocaleString()}</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Saturday Test Marks Section (Clears automatically every Friday) */}
        <section className="paper-card p-6 sm:p-7">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-[6px] bg-[var(--bg-page)] border border-[var(--border-edge)] flex items-center justify-center">
                <Award className="w-5 h-5 text-[var(--accent-primary)]" />
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-[0.2em] text-[var(--accent-primary)] font-semibold">
                  Weekly Assessment
                </span>
                <h2 className="font-luxury text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
                  Saturday Test Marks
                </h2>
              </div>
            </div>

            <div className="paper-inset px-3.5 py-1.5 text-[11px] font-medium text-[var(--text-secondary)]">
              Clears every Friday • Updated after Saturday&apos;s exam
            </div>
          </div>

          {testMarks.length === 0 ? (
            <div className="paper-inset p-7 text-center space-y-1.5">
              <div className="text-sm font-semibold text-[var(--text-primary)]">
                {saturdayTests?.isFriday
                  ? 'Cleared for This Friday — Ready for Saturday’s Exam'
                  : 'No Saturday Test Marks Posted Yet'}
              </div>
              <p className="text-xs text-[var(--text-secondary)] max-w-lg mx-auto">
                This section resets every Friday so you never confuse last week&apos;s score with the
                upcoming test. Your teacher will publish your marks here after Saturday&apos;s exam.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {testMarks.map((m) => {
                const pct = m.maxMarks > 0 ? Math.round((m.marksObtained / m.maxMarks) * 100) : 0;
                return (
                  <div
                    key={m.id}
                    className="paper-inset p-5 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-[4px] text-[11px] font-semibold bg-[var(--bg-surface)] border border-[var(--border-edge)] text-[var(--text-primary)]">
                        Date: {m.testDate}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-[4px] text-[11px] font-semibold border ${
                          pct >= 75
                            ? 'bg-[var(--status-ok-bg)] text-[var(--status-ok-text)] border-[var(--status-ok-border)]'
                            : pct >= 40
                            ? 'bg-[var(--status-warn-bg)] text-[var(--status-warn-text)] border-[var(--status-warn-border)]'
                            : 'bg-[var(--status-err-bg)] text-[var(--status-err-text)] border-[var(--status-err-border)]'
                        }`}
                      >
                        {pct}%
                      </span>
                    </div>

                    <div>
                      <div className="text-xs font-medium text-[var(--text-secondary)]">{m.subject}</div>
                      <div className="text-3xl font-bold text-[var(--text-primary)] mt-1">
                        {m.marksObtained}{' '}
                        <span className="text-base font-medium text-[var(--text-secondary)]">/ {m.maxMarks}</span>
                      </div>
                    </div>

                    {m.remarks && (
                      <div className="text-xs text-[var(--status-warn-text)] bg-[var(--status-warn-bg)] border border-[var(--status-warn-border)] rounded-[5px] px-3 py-2">
                        {m.remarks}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Attendance ("Presenty") 2-Month Calendar */}
        <AttendanceCalendar
          currentMonthKey={attendance.currentMonthKey}
          prevMonthKey={attendance.prevMonthKey}
          records={attendance.records}
          totals={attendance.totals}
        />

        {/* 3-Column Bento: Take Holiday Status + Class Messages + Focus Sanctuary */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* 1. Holiday Requests & Approval Status */}
          <section className="paper-card p-6 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-5">
              <div>
                <span className="text-[10px] uppercase tracking-[0.2em] text-[var(--accent-primary)] font-semibold">
                  Leave Permissions
                </span>
                <h3 className="font-luxury text-2xl font-bold text-[var(--text-primary)]">
                  Take Holiday Status
                </h3>
              </div>
              {!isPreview && (
                <button
                  onClick={() => setHolidayModalOpen(true)}
                  className="btn-secondary px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  + Take Holiday
                </button>
              )}
            </div>

            <div className="space-y-3 flex-1 overflow-y-auto max-h-[380px] pr-1">
              {holidayRequests.length === 0 ? (
                <div className="paper-inset p-6 text-center text-sm text-[var(--text-secondary)]">
                  No holiday requests yet. Click &ldquo;Take Holiday&rdquo; to submit a reason to your teacher.
                </div>
              ) : (
                holidayRequests.map((req) => (
                  <div
                    key={req.id}
                    className="paper-inset p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--text-primary)]">
                        Date: {req.holidayDate}
                      </span>
                      {req.status === 'approved' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-[4px] text-[11px] font-semibold bg-[var(--status-ok-bg)] border border-[var(--status-ok-border)] text-[var(--status-ok-text)]">
                          <CheckCircle2 className="w-3 h-3" /> Approved
                        </span>
                      )}
                      {req.status === 'denied' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-[4px] text-[11px] font-semibold bg-[var(--status-err-bg)] border border-[var(--status-err-border)] text-[var(--status-err-text)]">
                          <XCircle className="w-3 h-3" /> Denied
                        </span>
                      )}
                      {req.status === 'pending' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-[4px] text-[11px] font-semibold bg-[var(--status-warn-bg)] border border-[var(--status-warn-border)] text-[var(--status-warn-text)]">
                          <Clock className="w-3 h-3" /> Pending Teacher Review
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-primary)] leading-relaxed">{req.reason}</p>
                    {req.teacherNote && (
                      <div className="text-[11px] text-[var(--status-warn-text)] bg-[var(--status-warn-bg)] border border-[var(--status-warn-border)] rounded-[5px] px-3 py-2">
                        Teacher Note: {req.teacherNote}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>

          {/* 2. Class-Targeted Messages */}
          <section className="paper-card p-6 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-5">
              <div>
                <span className="text-[10px] uppercase tracking-[0.2em] text-[var(--accent-primary)] font-semibold">
                  Class Dispatch
                </span>
                <h3 className="font-luxury text-2xl font-bold text-[var(--text-primary)]">
                  Teacher Messages
                </h3>
              </div>
              <div className="w-9 h-9 rounded-[6px] bg-[var(--bg-page)] border border-[var(--border-edge)] flex items-center justify-center">
                <MessageSquare className="w-4 h-4 text-[var(--accent-primary)]" />
              </div>
            </div>

            <div className="space-y-3 flex-1 overflow-y-auto max-h-[380px] pr-1">
              {messages.length === 0 ? (
                <div className="paper-inset p-6 text-center text-sm text-[var(--text-secondary)]">
                  No messages for Class {formatOrdinalClass(student.classLevel)} right now.
                </div>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className="paper-inset p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-[4px] text-[10px] font-semibold uppercase tracking-wider border ${
                          m.targetType === 'class'
                            ? 'bg-[var(--status-warn-bg)] text-[var(--status-warn-text)] border-[var(--status-warn-border)]'
                            : m.targetType === 'student'
                            ? 'bg-[var(--status-ok-bg)] text-[var(--status-ok-text)] border-[var(--status-ok-border)]'
                            : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-edge)]'
                        }`}
                      >
                        {m.targetType === 'class'
                          ? `Class ${formatOrdinalClass(m.targetClass)} Only`
                          : m.targetType === 'student'
                          ? 'Personal Note'
                          : 'All Classes'}
                      </span>
                      <span className="text-[11px] text-[var(--text-secondary)]">
                        {new Date(m.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <h4 className="text-sm font-semibold text-[var(--text-primary)]">{m.title}</h4>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{m.body}</p>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* 3. Study Focus Sanctuary */}
          <section className="paper-card p-6 flex flex-col justify-between relative">
            <div className="flex items-center justify-between mb-4">
              <div>
                <span className="text-[10px] uppercase tracking-[0.2em] text-[var(--accent-primary)] font-semibold flex items-center gap-1">
                  <Sparkles className="w-3 h-3" /> Study Timer
                </span>
                <h3 className="font-luxury text-2xl font-bold text-[var(--text-primary)]">
                  Focus Sanctuary
                </h3>
              </div>
              <div className="px-3 py-1.5 rounded-[5px] bg-[var(--status-ok-bg)] border border-[var(--status-ok-border)] text-xs text-[var(--status-ok-text)] font-semibold">
                {study.totalMinutes} mins logged
              </div>
            </div>

            {/* Subject & Presets */}
            <div className="space-y-3">
              <input
                type="text"
                value={studySubject}
                onChange={(e) => setStudySubject(e.target.value)}
                placeholder="What are you studying?"
                className="paper-input w-full px-3.5 py-2.5 text-xs"
              />

              <div className="grid grid-cols-3 gap-2">
                {[15, 25, 45].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleSelectPreset(m)}
                    className={`py-1.5 text-xs font-semibold cursor-pointer ${
                      timerMinutes === m ? 'btn-primary' : 'btn-secondary'
                    }`}
                  >
                    {m} min
                  </button>
                ))}
              </div>
            </div>

            {/* Circular Timer Display */}
            <div className="my-5 flex flex-col items-center justify-center">
              <div className="relative w-36 h-36 rounded-full flex items-center justify-center bg-[var(--bg-page)] border border-[var(--border-edge)]">
                <svg className="w-full h-full -rotate-90 absolute inset-0" viewBox="0 0 100 100">
                  <circle
                    cx="50"
                    cy="50"
                    r="44"
                    fill="none"
                    stroke="#D8D2C5"
                    strokeWidth="4"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="44"
                    fill="none"
                    stroke="#2D5A43"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 44}
                    strokeDashoffset={2 * Math.PI * 44 * (1 - timerPct / 100)}
                    className="transition-all duration-500"
                  />
                </svg>
                <div className="text-center z-10">
                  <div className="font-mono-code text-3xl font-semibold text-[var(--text-primary)]">
                    {minsStr}:{secsStr}
                  </div>
                  <div className="text-[10px] uppercase tracking-widest text-[var(--accent-primary)] font-semibold">
                    {timerRunning ? 'Deep Focus' : 'Ready'}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTimerRunning(!timerRunning)}
                className="btn-primary flex-1 py-2.5 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{timerRunning ? 'Pause' : 'Start Focus'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectPreset(timerMinutes)}
                title="Reset timer"
                className="btn-secondary p-2.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleLogQuickSession}
                disabled={isPreview}
                title="Save focus progress"
                className="px-3 py-2.5 rounded-[5px] bg-[var(--status-ok-bg)] hover:bg-[#dce8e0] border border-[var(--status-ok-border)] text-xs font-semibold text-[var(--status-ok-text)] flex items-center gap-1 cursor-pointer disabled:opacity-50 transition"
              >
                <Timer className="w-3.5 h-3.5" />
                <span>Log</span>
              </button>
            </div>
          </section>
        </div>
      </main>

      {/* Take Holiday Modal */}
      {holidayModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#1F2421]/45 flex items-center justify-center p-4">
          <div className="paper-card w-full max-w-md p-7 relative">
            <button
              onClick={() => setHolidayModalOpen(false)}
              className="btn-secondary absolute top-5 right-5 p-2 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="mb-5">
              <span className="text-[10px] uppercase tracking-[0.22em] text-[var(--accent-primary)] font-semibold">
                Student Leave Application
              </span>
              <h3 className="font-luxury text-3xl font-bold text-[var(--text-primary)] mt-1">
                Take Holiday
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                Type your reason below. Your teacher can Approve or Deny this request.
              </p>
            </div>

            <form onSubmit={handleHolidaySubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                  Holiday Date
                </label>
                <input
                  type="date"
                  value={holidayDate}
                  onChange={(e) => setHolidayDate(e.target.value)}
                  required
                  className="paper-input w-full px-4 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                  Reason for Holiday
                </label>
                <textarea
                  rows={4}
                  value={holidayReason}
                  onChange={(e) => setHolidayReason(e.target.value)}
                  placeholder="Explain why you need a holiday..."
                  required
                  className="paper-input w-full px-4 py-2.5 text-sm resize-none"
                />
              </div>

              {holidayError && (
                <div className="rounded-[5px] bg-[var(--status-err-bg)] border border-[var(--status-err-border)] px-4 py-2.5 text-xs text-[var(--status-err-text)]">
                  {holidayError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setHolidayModalOpen(false)}
                  className="btn-secondary px-4 py-2.5 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingHoliday}
                  className="btn-primary px-5 py-2.5 font-semibold text-xs cursor-pointer"
                >
                  {submittingHoliday ? 'Sending...' : 'Send to Teacher'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
