import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarCheck,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  LogOut,
  MessageSquare,
  Plus,
  Save,
  Search,
  Send,
  Trash2,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import {
  apiFetch,
  formatMonthLabel,
  formatOrdinalClass,
  formatOrdinalDay,
  getCurrentMonthKey,
  getTodayISO,
} from '../api.js';
import StudentPortal from './StudentPortal.jsx';

const CLASSES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export default function TeacherAdmin({ user, onLogout }) {
  const [previewStudentId, setPreviewStudentId] = useState(null);
  const [activeTab, setActiveTab] = useState('students'); // 'students' | 'fees' | 'holidays' | 'messages' | 'tests'
  const [selectedClass, setSelectedClass] = useState(null); // null = All Classes, or 1..12
  const [searchQuery, setSearchQuery] = useState('');
  const [attendanceDate, setAttendanceDate] = useState(getTodayISO());
  const [feeMonth, setFeeMonth] = useState(getCurrentMonthKey());

  const [students, setStudents] = useState([]);
  const [allStudents, setAllStudents] = useState([]);
  const [feesData, setFeesData] = useState({
    paid: [],
    unpaid: [],
    summary: { totalExpected: 0, totalCollected: 0, totalPending: 0, paidCount: 0, unpaidCount: 0 },
  });
  const [holidayRequests, setHolidayRequests] = useState([]);
  const [messages, setMessages] = useState([]);
  const [testDate, setTestDate] = useState('');
  const [testSubject, setTestSubject] = useState('Saturday Weekly Test');
  const [testMaxMarks, setTestMaxMarks] = useState('100');
  const [testSearch, setTestSearch] = useState('');
  const [testMarksData, setTestMarksData] = useState({
    students: [],
    activeMarks: [],
    isFriday: false,
    lastFridayDate: '',
    defaultSaturdayDate: '',
  });
  const [markDrafts, setMarkDrafts] = useState({});
  const [savingMarks, setSavingMarks] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [toast, setToast] = useState('');

  const [revealedIds, setRevealedIds] = useState({});

  // Add / Edit Student Modal
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [formName, setFormName] = useState('');
  const [formUserId, setFormUserId] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formClassLevel, setFormClassLevel] = useState(9);
  const [formMonthlyFee, setFormMonthlyFee] = useState('2500');
  const [formReminderDay, setFormReminderDay] = useState('23');
  const [formError, setFormError] = useState('');
  const [savingStudent, setSavingStudent] = useState(false);

  // Change Teacher Password Modal
  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [pwdError, setPwdError] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  // Message composer state
  const [msgTargetType, setMsgTargetType] = useState('class'); // 'class' | 'all' | 'student'
  const [msgTargetClass, setMsgTargetClass] = useState(9);
  const [msgTargetStudentId, setMsgTargetStudentId] = useState('');
  const [msgTitle, setMsgTitle] = useState('');
  const [msgBody, setMsgBody] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const fetchStudents = useCallback(async () => {
    const params = new URLSearchParams();
    if (selectedClass) params.set('classLevel', String(selectedClass));
    if (searchQuery.trim()) params.set('search', searchQuery.trim());
    params.set('date', attendanceDate);
    params.set('month', feeMonth);
    const data = await apiFetch(`/api/teacher/students?${params.toString()}`);
    setStudents(data.students || []);
  }, [selectedClass, searchQuery, attendanceDate, feeMonth]);

  const fetchAllStudents = useCallback(async () => {
    const data = await apiFetch('/api/teacher/students');
    setAllStudents(data.students || []);
  }, []);

  const fetchFees = useCallback(async () => {
    const params = new URLSearchParams();
    params.set('month', feeMonth);
    if (selectedClass) params.set('classLevel', String(selectedClass));
    const data = await apiFetch(`/api/teacher/fees?${params.toString()}`);
    setFeesData(data);
  }, [feeMonth, selectedClass]);

  const fetchHolidays = useCallback(async () => {
    const data = await apiFetch('/api/teacher/holidays');
    setHolidayRequests(data.requests || []);
  }, []);

  const fetchMessages = useCallback(async () => {
    const data = await apiFetch('/api/teacher/messages');
    setMessages(data.messages || []);
  }, []);

  const fetchTestMarks = useCallback(async () => {
    const params = new URLSearchParams();
    if (testDate) params.set('testDate', testDate);
    if (selectedClass) params.set('classLevel', String(selectedClass));
    if (testSearch.trim()) params.set('search', testSearch.trim());
    const data = await apiFetch(`/api/teacher/test-marks?${params.toString()}`);
    setTestMarksData(data);
    if (!testDate && data.defaultSaturdayDate) {
      setTestDate(data.defaultSaturdayDate);
    }
    const drafts = {};
    for (const s of data.students || []) {
      drafts[s.id] = {
        marksObtained: s.mark ? String(s.mark.marksObtained) : '',
        remarks: s.mark ? s.mark.remarks || '' : '',
      };
    }
    setMarkDrafts(drafts);
  }, [testDate, selectedClass, testSearch]);

  const loadAll = useCallback(async () => {
    setLoadError('');
    try {
      await Promise.all([
        fetchStudents(),
        fetchAllStudents(),
        fetchFees(),
        fetchHolidays(),
        fetchMessages(),
        fetchTestMarks(),
      ]);
    } catch (err) {
      setLoadError(err.message || 'Could not load admin dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [fetchStudents, fetchAllStudents, fetchFees, fetchHolidays, fetchMessages, fetchTestMarks]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openAddModal = () => {
    setEditingStudent(null);
    setFormName('');
    setFormUserId('');
    setFormPassword('');
    setFormClassLevel(selectedClass || 9);
    setFormMonthlyFee('2500');
    setFormReminderDay('23');
    setFormError('');
    setStudentModalOpen(true);
  };

  const openEditModal = (stu) => {
    setEditingStudent(stu);
    setFormName(stu.name);
    setFormUserId(stu.userId);
    setFormPassword(stu.assignedPassword || '');
    setFormClassLevel(stu.classLevel);
    setFormMonthlyFee(String(stu.monthlyFee));
    setFormReminderDay(String(stu.feeReminderDay || 23));
    setFormError('');
    setStudentModalOpen(true);
  };

  const handleSaveStudent = async (e) => {
    e.preventDefault();
    setFormError('');
    setSavingStudent(true);
    try {
      if (editingStudent) {
        await apiFetch(`/api/teacher/students/${editingStudent.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            name: formName,
            userId: formUserId,
            password: formPassword || undefined,
            classLevel: Number(formClassLevel),
            monthlyFee: Number(formMonthlyFee),
            feeReminderDay: Number(formReminderDay),
          }),
        });
        showToast(`Updated ${formName}`);
      } else {
        await apiFetch('/api/teacher/students', {
          method: 'POST',
          body: JSON.stringify({
            name: formName,
            userId: formUserId,
            password: formPassword,
            classLevel: Number(formClassLevel),
            monthlyFee: Number(formMonthlyFee),
            feeReminderDay: Number(formReminderDay),
          }),
        });
        showToast(`Added student ${formName} (Class ${formatOrdinalClass(formClassLevel)})`);
      }
      setStudentModalOpen(false);
      await Promise.all([fetchStudents(), fetchAllStudents(), fetchFees(), fetchTestMarks()]);
    } catch (err) {
      setFormError(err.message);
    } finally {
      setSavingStudent(false);
    }
  };

  const openChangePasswordModal = () => {
    setCurrentPwd('');
    setNewPwd('');
    setConfirmPwd('');
    setPwdError('');
    setPwdModalOpen(true);
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwdError('');
    if (!currentPwd || !newPwd.trim()) {
      setPwdError('Please fill in both your current and new password.');
      return;
    }
    if (newPwd.trim().length < 3) {
      setPwdError('New password must be at least 3 characters.');
      return;
    }
    if (newPwd !== confirmPwd) {
      setPwdError('New password and confirmation do not match.');
      return;
    }
    setSavingPwd(true);
    try {
      await apiFetch('/api/teacher/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword: currentPwd, newPassword: newPwd.trim() }),
      });
      setPwdModalOpen(false);
      showToast('Admin password updated successfully.');
    } catch (err) {
      setPwdError(err.message || 'Could not update password.');
    } finally {
      setSavingPwd(false);
    }
  };

  const handleDeleteStudent = async (stu) => {
    if (!window.confirm(`Remove student "${stu.name}" (${stu.userId}) permanently?`)) return;
    try {
      await apiFetch(`/api/teacher/students/${stu.id}`, { method: 'DELETE' });
      showToast(`Removed ${stu.name}`);
      await Promise.all([fetchStudents(), fetchAllStudents(), fetchFees(), fetchHolidays(), fetchTestMarks()]);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleMarkAttendance = async (studentId, status) => {
    try {
      await apiFetch('/api/teacher/attendance', {
        method: 'POST',
        body: JSON.stringify({ studentId, date: attendanceDate, status }),
      });
      await fetchStudents();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleBulkAttendance = async (mode) => {
    try {
      if (mode === 'remaining-present') {
        await apiFetch('/api/teacher/attendance/mark-remaining-present', {
          method: 'POST',
          body: JSON.stringify({ classLevel: selectedClass, date: attendanceDate }),
        });
        showToast('Marked remaining students Present.');
      } else if (mode === 'official-holiday') {
        await apiFetch('/api/teacher/attendance', {
          method: 'POST',
          body: JSON.stringify({
            classLevel: selectedClass,
            date: attendanceDate,
            status: 'holiday',
          }),
        });
        showToast(
          selectedClass
            ? `Declared Official Class Holiday for Class ${formatOrdinalClass(selectedClass)}.`
            : 'Declared Official Class Holiday for All Classes.'
        );
      }
      await fetchStudents();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleToggleFee = async (studentId, nextStatus) => {
    try {
      await apiFetch('/api/teacher/fees/toggle', {
        method: 'POST',
        body: JSON.stringify({ studentId, monthKey: feeMonth, status: nextStatus }),
      });
      await Promise.all([fetchFees(), fetchStudents()]);
      showToast(nextStatus === 'paid' ? 'Marked fee as Paid.' : 'Marked fee as Unpaid.');
    } catch (err) {
      alert(err.message);
    }
  };

  const handleHolidayDecision = async (reqId, decision) => {
    const teacherNote =
      decision === 'approved'
        ? 'Approved by teacher.'
        : 'Denied by teacher. Please attend regular class.';
    try {
      await apiFetch(`/api/teacher/holidays/${reqId}/decide`, {
        method: 'POST',
        body: JSON.stringify({ decision, teacherNote }),
      });
      showToast(`Holiday request ${decision}.`);
      await fetchHolidays();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!msgTitle.trim() || !msgBody.trim()) return;
    setSendingMsg(true);
    try {
      await apiFetch('/api/teacher/messages', {
        method: 'POST',
        body: JSON.stringify({
          targetType: msgTargetType,
          targetClass: msgTargetType === 'class' ? Number(msgTargetClass) : null,
          targetStudentId: msgTargetType === 'student' ? msgTargetStudentId || null : null,
          title: msgTitle.trim(),
          body: msgBody.trim(),
        }),
      });
      setMsgTitle('');
      setMsgBody('');
      showToast(
        msgTargetType === 'class'
          ? `Message sent exclusively to Class ${formatOrdinalClass(msgTargetClass)}!`
          : msgTargetType === 'all'
          ? 'Broadcast sent to all classes!'
          : 'Personal message sent!'
      );
      await fetchMessages();
    } catch (err) {
      alert(err.message);
    } finally {
      setSendingMsg(false);
    }
  };

  const handleDeleteMessage = async (id) => {
    try {
      await apiFetch(`/api/teacher/messages/${id}`, { method: 'DELETE' });
      showToast('Message removed.');
      await fetchMessages();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSaveSingleMark = async (studentId) => {
    const draft = markDrafts[studentId];
    if (!draft || draft.marksObtained === '') return;
    try {
      await apiFetch('/api/teacher/test-marks', {
        method: 'POST',
        body: JSON.stringify({
          studentId,
          testDate: testDate || testMarksData.defaultSaturdayDate,
          subject: testSubject,
          marksObtained: Number(draft.marksObtained),
          maxMarks: Number(testMaxMarks || 100),
          remarks: draft.remarks || '',
        }),
      });
      showToast('Saved Saturday test mark.');
      await fetchTestMarks();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleSaveAllMarks = async () => {
    const entries = Object.entries(markDrafts)
      .filter(([, d]) => d.marksObtained !== '')
      .map(([studentId, d]) => ({
        studentId,
        marksObtained: Number(d.marksObtained),
        remarks: d.remarks || '',
      }));
    if (entries.length === 0) return;
    setSavingMarks(true);
    try {
      const res = await apiFetch('/api/teacher/test-marks', {
        method: 'POST',
        body: JSON.stringify({
          testDate: testDate || testMarksData.defaultSaturdayDate,
          subject: testSubject,
          maxMarks: Number(testMaxMarks || 100),
          entries,
        }),
      });
      showToast(`Saved marks for ${res.saved} student(s).`);
      await fetchTestMarks();
    } catch (err) {
      alert(err.message);
    } finally {
      setSavingMarks(false);
    }
  };

  const handleDeleteTestMark = async (id) => {
    try {
      await apiFetch(`/api/teacher/test-marks/${id}`, { method: 'DELETE' });
      showToast('Deleted test mark.');
      await fetchTestMarks();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleClearCurrentWeekMarks = async () => {
    if (!window.confirm('Clear all current-week Saturday test marks?')) return;
    try {
      await apiFetch('/api/teacher/test-marks/clear-current', { method: 'POST' });
      showToast('Cleared current week Saturday test marks.');
      await fetchTestMarks();
    } catch (err) {
      alert(err.message);
    }
  };

  const copyCredentials = (stu) => {
    const text = `SR Class Login\nUser ID: ${stu.userId}\nPassword: ${stu.assignedPassword}`;
    navigator.clipboard?.writeText(text);
    showToast(`Copied credentials for ${stu.name}`);
  };

  const pendingHolidayCount = holidayRequests.filter((h) => h.status === 'pending').length;

  if (previewStudentId) {
    return (
      <StudentPortal
        user={user}
        onLogout={onLogout}
        previewStudentId={previewStudentId}
        onExitPreview={() => setPreviewStudentId(null)}
      />
    );
  }

  return (
    <div className="min-h-screen text-[var(--text-primary)] relative pb-16">
      {/* Warm Stationery Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-edge)] bg-[var(--bg-surface)]">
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
                  Teacher Admin Panel
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                {user.name} • ID:{' '}
                <span className="font-mono-code text-[var(--text-primary)] font-medium">{user.userId}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {(allStudents.length > 0 || students.length > 0) && (
              <button
                onClick={() => setPreviewStudentId((students[0] || allStudents[0]).id)}
                title="View Student Page"
                className="btn-secondary flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[var(--accent-primary)] cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Student Page</span>
              </button>
            )}

            <button
              onClick={openAddModal}
              className="btn-primary flex items-center gap-2 px-4 py-2 font-semibold text-xs sm:text-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Student</span>
            </button>

            <button
              onClick={openChangePasswordModal}
              title="Change Teacher Password"
              className="btn-secondary flex items-center gap-1.5 px-3 py-2 text-xs font-medium cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span className="hidden sm:inline">Change Password</span>
            </button>

            <button
              onClick={onLogout}
              className="btn-secondary flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium hover:border-[var(--status-err-border)] hover:text-[var(--status-err-text)] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-7 space-y-6">
        {toast && (
          <div className="fixed bottom-6 right-6 z-50 rounded-[6px] bg-[var(--accent-primary)] text-[var(--bg-surface)] border border-[var(--accent-hover)] px-5 py-3 text-sm shadow-[var(--shadow-card)] flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4" />
            <span>{toast}</span>
          </div>
        )}

        {loadError && (
          <div className="rounded-[6px] bg-[var(--status-err-bg)] border border-[var(--status-err-border)] px-5 py-3.5 text-sm text-[var(--status-err-text)] flex flex-wrap items-center justify-between gap-3">
            <span>{loadError}</span>
            <button
              type="button"
              onClick={loadAll}
              className="btn-secondary px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Top Summary KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="paper-card p-4 sm:p-5">
            <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
              <span>Total Students</span>
              <Users className="w-4 h-4 text-[var(--accent-primary)]" />
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-[var(--text-primary)] mt-2">
              {feesData.summary.totalStudents ?? students.length}
            </div>
            <div className="text-[11px] text-[var(--text-secondary)] mt-1">
              {selectedClass ? `Class ${formatOrdinalClass(selectedClass)} Filter` : 'Classes 1st – 12th'}
            </div>
          </div>

          <div className="paper-card p-4 sm:p-5 border-[var(--status-ok-border)]">
            <div className="flex items-center justify-between text-xs font-medium text-[var(--status-ok-text)]">
              <span>Fee Collected ({formatMonthLabel(feeMonth)})</span>
              <Wallet className="w-4 h-4 text-[var(--status-ok-text)]" />
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-[var(--status-ok-text)] mt-2">
              ₹{Number(feesData.summary.totalCollected || 0).toLocaleString()}
            </div>
            <div className="text-[11px] text-[var(--status-ok-text)] mt-1">
              {feesData.summary.paidCount} students paid
            </div>
          </div>

          <div className="paper-card p-4 sm:p-5 border-[var(--status-err-border)]">
            <div className="flex items-center justify-between text-xs font-medium text-[var(--status-err-text)]">
              <span>Fee Unpaid ({formatMonthLabel(feeMonth)})</span>
              <Wallet className="w-4 h-4 text-[var(--status-err-text)]" />
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-[var(--status-err-text)] mt-2">
              ₹{Number(feesData.summary.totalPending || 0).toLocaleString()}
            </div>
            <div className="text-[11px] text-[var(--status-err-text)] mt-1">
              {feesData.summary.unpaidCount} students unpaid
            </div>
          </div>

          <div className="paper-card p-4 sm:p-5 border-[var(--status-warn-border)]">
            <div className="flex items-center justify-between text-xs font-medium text-[var(--status-warn-text)]">
              <span>Holiday Requests</span>
              <CalendarCheck className="w-4 h-4 text-[var(--status-warn-text)]" />
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-[var(--status-warn-text)] mt-2">
              {pendingHolidayCount}
            </div>
            <div className="text-[11px] text-[var(--text-secondary)] mt-1">Pending Approve / Deny</div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border-edge)] pb-4">
          {[
            { id: 'students', label: 'Students & Quick Absent', icon: Users },
            { id: 'fees', label: 'Fees Paid & Unpaid', icon: Wallet },
            { id: 'tests', label: 'Saturday Test Marks', icon: Award },
            {
              id: 'holidays',
              label: `Holiday Requests${pendingHolidayCount ? ` (${pendingHolidayCount})` : ''}`,
              icon: CalendarCheck,
            },
            { id: 'messages', label: 'Class Messaging', icon: MessageSquare },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id);
                  if (tab.id === 'students') fetchStudents();
                  else if (tab.id === 'fees') fetchFees();
                  else if (tab.id === 'holidays') fetchHolidays();
                  else if (tab.id === 'messages') fetchMessages();
                }}
                className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold cursor-pointer ${
                  active ? 'btn-primary' : 'btn-secondary text-[var(--text-secondary)]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Class 1 to 12th Selector Button Strip */}
        {(activeTab === 'students' || activeTab === 'fees' || activeTab === 'tests') && (
          <div className="paper-card p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--accent-primary)] mr-2">
                <GraduationCap className="w-4 h-4" />
                <span>Class:</span>
              </span>
              <button
                onClick={() => setSelectedClass(null)}
                className={`px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  selectedClass === null ? 'btn-primary' : 'btn-secondary text-[var(--text-secondary)]'
                }`}
              >
                All Classes
              </button>
              {CLASSES.map((c) => (
                <button
                  key={c}
                  onClick={() => setSelectedClass(c)}
                  className={`px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    selectedClass === c ? 'btn-primary' : 'btn-secondary text-[var(--text-secondary)]'
                  }`}
                >
                  {formatOrdinalClass(c)}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ==================== TAB 1: STUDENTS & QUICK ABSENT ==================== */}
        {activeTab === 'students' && (
          <section className="paper-card p-5 sm:p-7 space-y-5">
            {/* Search Bar Up Side + Attendance Date Controls */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="relative flex-1 max-w-xl">
                <Search className="w-4 h-4 text-[var(--text-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search student by name or User ID..."
                  className="paper-input w-full pl-10 pr-4 py-2.5 text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="paper-input flex items-center gap-2 px-3 py-2">
                  <span className="text-[11px] uppercase tracking-wider text-[var(--text-secondary)] font-semibold">
                    Date:
                  </span>
                  <input
                    type="date"
                    value={attendanceDate}
                    onChange={(e) => setAttendanceDate(e.target.value)}
                    className="bg-transparent text-xs text-[var(--text-primary)] font-medium outline-none"
                  />
                </div>

                <button
                  onClick={() => handleBulkAttendance('remaining-present')}
                  className="px-3.5 py-2.5 rounded-[5px] bg-[var(--status-ok-bg)] hover:bg-[#dce8e0] border border-[var(--status-ok-border)] shadow-[var(--shadow-control)] text-xs font-semibold text-[var(--status-ok-text)] transition cursor-pointer"
                >
                  Mark Remaining Present
                </button>

                <button
                  onClick={() => handleBulkAttendance('official-holiday')}
                  className="px-3.5 py-2.5 rounded-[5px] bg-[var(--status-warn-bg)] hover:bg-[#eae0c7] border border-[var(--status-warn-border)] shadow-[var(--shadow-control)] text-xs font-semibold text-[var(--status-warn-text)] transition cursor-pointer"
                >
                  Declare Official Holiday
                </button>
              </div>
            </div>

            {/* Student List Table */}
            {loading ? (
              <div className="py-12 text-center text-sm text-[var(--text-secondary)]">Loading students...</div>
            ) : students.length === 0 ? (
              <div className="paper-inset p-10 text-center space-y-3">
                <p className="text-[var(--text-secondary)] text-sm">
                  No students match your current filter.
                </p>
                <button
                  onClick={openAddModal}
                  className="btn-primary px-4 py-2 font-semibold text-xs cursor-pointer"
                >
                  + Add New Student
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {students.map((stu) => {
                  const isRevealed = Boolean(revealedIds[stu.id]);
                  return (
                    <div
                      key={stu.id}
                      className="paper-inset hover:border-[var(--text-secondary)] p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4 transition"
                    >
                      {/* Left: Student Identity & Credentials */}
                      <div className="flex flex-wrap items-center gap-4 min-w-0">
                        <div className="w-11 h-11 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-edge)] flex items-center justify-center font-luxury text-lg font-bold text-[var(--accent-primary)] shrink-0">
                          {stu.classLevel}
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="font-semibold text-base text-[var(--text-primary)]">{stu.name}</h4>
                            <span className="px-2 py-0.5 rounded-[4px] text-[11px] font-semibold bg-[var(--bg-surface)] border border-[var(--border-edge)] text-[var(--text-secondary)]">
                              Class {formatOrdinalClass(stu.classLevel)}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-[4px] text-[10px] font-semibold uppercase border ${
                                stu.feeStatus === 'paid'
                                  ? 'bg-[var(--status-ok-bg)] text-[var(--status-ok-text)] border-[var(--status-ok-border)]'
                                  : 'bg-[var(--status-err-bg)] text-[var(--status-err-text)] border-[var(--status-err-border)]'
                              }`}
                            >
                              Fee: {stu.feeStatus}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-3 mt-1 text-xs text-[var(--text-secondary)]">
                            <span>
                              ID:{' '}
                              <span className="font-mono-code font-semibold text-[var(--text-primary)]">
                                {stu.userId}
                              </span>
                            </span>
                            <span className="flex items-center gap-1">
                              Pass:{' '}
                              <span className="font-mono-code text-[var(--text-primary)]">
                                {isRevealed ? stu.assignedPassword || '••••••' : '••••••'}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setRevealedIds((prev) => ({ ...prev, [stu.id]: !prev[stu.id] }))
                                }
                                className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] ml-0.5 cursor-pointer"
                                title={isRevealed ? 'Hide password' : 'Show password'}
                              >
                                {isRevealed ? (
                                  <EyeOff className="w-3.5 h-3.5" />
                                ) : (
                                  <Eye className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => copyCredentials(stu)}
                                className="text-[var(--text-secondary)] hover:text-[var(--accent-primary)] ml-0.5 cursor-pointer"
                                title="Copy login credentials"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            </span>
                            <span>
                              Fee: <strong className="text-[var(--text-primary)]">₹{stu.monthlyFee}</strong> (Reminder:{' '}
                              {formatOrdinalDay(stu.feeReminderDay)})
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Right: Direct Quick Attendance (Absent / Present / Holiday) + Student Page / Edit / Remove */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <div className="flex items-center gap-1 bg-[var(--bg-surface)] border border-[var(--border-edge)] rounded-[5px] p-1">
                          <button
                            type="button"
                            onClick={() => handleMarkAttendance(stu.id, 'present')}
                            className={`px-3 py-1.5 rounded-[4px] text-xs font-semibold transition cursor-pointer ${
                              stu.attendanceStatus === 'present'
                                ? 'bg-[var(--accent-primary)] text-[var(--bg-surface)]'
                                : 'text-[var(--status-ok-text)] hover:bg-[var(--status-ok-bg)]'
                            }`}
                          >
                            Present
                          </button>

                          <button
                            type="button"
                            onClick={() => handleMarkAttendance(stu.id, 'absent')}
                            className={`px-3 py-1.5 rounded-[4px] text-xs font-semibold transition cursor-pointer ${
                              stu.attendanceStatus === 'absent'
                                ? 'bg-[var(--status-err-text)] text-[var(--bg-surface)]'
                                : 'text-[var(--status-err-text)] hover:bg-[var(--status-err-bg)]'
                            }`}
                          >
                            Absent
                          </button>

                          <button
                            type="button"
                            onClick={() => handleMarkAttendance(stu.id, 'holiday')}
                            className={`px-3 py-1.5 rounded-[4px] text-xs font-semibold transition cursor-pointer ${
                              stu.attendanceStatus === 'holiday'
                                ? 'bg-[#A37B2D] text-[var(--bg-surface)]'
                                : 'text-[var(--status-warn-text)] hover:bg-[var(--status-warn-bg)]'
                            }`}
                          >
                            Holiday
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => setPreviewStudentId(stu.id)}
                          title="Open this student's Student Page"
                          className="btn-secondary px-2.5 py-2 text-xs font-semibold text-[var(--accent-primary)] flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Student Page</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => openEditModal(stu)}
                          title="Edit student details"
                          className="btn-secondary p-2 text-[var(--text-secondary)] hover:text-[var(--accent-primary)] cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteStudent(stu)}
                          title="Remove student"
                          className="btn-secondary p-2 text-[var(--text-secondary)] hover:text-[var(--status-err-text)] hover:border-[var(--status-err-border)] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* ==================== TAB 2: CLEAN FEE PAID & FEE UNPAID SECTIONS + TOTAL ==================== */}
        {activeTab === 'fees' && (
          <section className="space-y-6">
            {/* Month Selector + Totals Strip */}
            <div className="paper-card p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <span className="text-[10px] uppercase tracking-[0.2em] text-[var(--accent-primary)] font-semibold">
                  Financial Overview
                </span>
                <h2 className="font-luxury text-3xl font-bold text-[var(--text-primary)]">
                  {formatMonthLabel(feeMonth)} — Fee Ledger
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <div className="paper-input flex items-center gap-2 px-3.5 py-2">
                  <span className="text-xs text-[var(--text-secondary)] font-medium">Month:</span>
                  <input
                    type="month"
                    value={feeMonth}
                    onChange={(e) => setFeeMonth(e.target.value)}
                    className="bg-transparent text-xs text-[var(--text-primary)] font-semibold outline-none"
                  />
                </div>

                <div className="paper-inset px-4 py-2.5">
                  <div className="text-[10px] uppercase tracking-wider text-[var(--accent-primary)] font-semibold">
                    Total Monthly Expected
                  </div>
                  <div className="text-lg font-bold text-[var(--text-primary)]">
                    ₹{Number(feesData.summary.totalExpected || 0).toLocaleString()}
                  </div>
                </div>
              </div>
            </div>

            {/* Clean Two-Column Split: Fee Unpaid Section & Fee Paid Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* FEE UNPAID SECTION */}
              <div className="paper-card p-6 border-[var(--status-err-border)]">
                <div className="flex items-center justify-between gap-3 pb-4 mb-4 border-b border-[var(--border-edge)]">
                  <div>
                    <span className="text-[10px] uppercase tracking-[0.2em] text-[var(--status-err-text)] font-semibold">
                      Pending Collection
                    </span>
                    <h3 className="font-luxury text-2xl font-bold text-[var(--status-err-text)]">
                      Fee Unpaid ({feesData.unpaid.length})
                    </h3>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-[var(--text-secondary)]">Total Unpaid</div>
                    <div className="text-xl font-bold text-[var(--status-err-text)]">
                      ₹{Number(feesData.summary.totalPending || 0).toLocaleString()}
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
                  {feesData.unpaid.length === 0 ? (
                    <div className="paper-inset p-8 text-center text-sm text-[var(--status-ok-text)] font-medium">
                      All students in this selection have paid!
                    </div>
                  ) : (
                    feesData.unpaid.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-[6px] bg-[var(--status-err-bg)] border border-[var(--status-err-border)] p-4 flex items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm text-[var(--text-primary)]">{item.name}</span>
                            <span className="px-2 py-0.5 rounded-[4px] text-[10px] font-semibold bg-[var(--bg-surface)] border border-[var(--border-edge)] text-[var(--text-secondary)]">
                              Class {formatOrdinalClass(item.classLevel)}
                            </span>
                          </div>
                          <div className="text-xs text-[var(--text-secondary)] mt-1">
                            ID: <span className="font-mono-code text-[var(--text-primary)]">{item.userId}</span> •
                            Reminder: {formatOrdinalDay(item.feeReminderDay)} •{' '}
                            <span className="text-[var(--status-err-text)] font-semibold">
                              ₹{Number(item.amount).toLocaleString()}
                            </span>
                          </div>
                        </div>

                        <button
                          onClick={() => handleToggleFee(item.id, 'paid')}
                          className="btn-primary px-3.5 py-2 font-semibold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Mark Paid</span>
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* FEE PAID SECTION */}
              <div className="paper-card p-6 border-[var(--status-ok-border)]">
                <div className="flex items-center justify-between gap-3 pb-4 mb-4 border-b border-[var(--border-edge)]">
                  <div>
                    <span className="text-[10px] uppercase tracking-[0.2em] text-[var(--status-ok-text)] font-semibold">
                      Received Payments
                    </span>
                    <h3 className="font-luxury text-2xl font-bold text-[var(--status-ok-text)]">
                      Fee Paid ({feesData.paid.length})
                    </h3>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-[var(--text-secondary)]">Total Collected</div>
                    <div className="text-xl font-bold text-[var(--status-ok-text)]">
                      ₹{Number(feesData.summary.totalCollected || 0).toLocaleString()}
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5 max-h-[500px] overflow-y-auto pr-1">
                  {feesData.paid.length === 0 ? (
                    <div className="paper-inset p-8 text-center text-sm text-[var(--text-secondary)]">
                      No paid fees recorded for this month yet.
                    </div>
                  ) : (
                    feesData.paid.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-[6px] bg-[var(--status-ok-bg)] border border-[var(--status-ok-border)] p-4 flex items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm text-[var(--text-primary)]">{item.name}</span>
                            <span className="px-2 py-0.5 rounded-[4px] text-[10px] font-semibold bg-[var(--bg-surface)] border border-[var(--border-edge)] text-[var(--text-secondary)]">
                              Class {formatOrdinalClass(item.classLevel)}
                            </span>
                          </div>
                          <div className="text-xs text-[var(--text-secondary)] mt-1">
                            ID: <span className="font-mono-code text-[var(--text-primary)]">{item.userId}</span> •{' '}
                            <span className="text-[var(--status-ok-text)] font-semibold">
                              ₹{Number(item.amount).toLocaleString()}
                            </span>
                            {item.paidAt && (
                              <span> • {new Date(item.paidAt).toLocaleDateString()}</span>
                            )}
                          </div>
                        </div>

                        <button
                          onClick={() => handleToggleFee(item.id, 'unpaid')}
                          className="btn-secondary px-3 py-2 text-xs font-medium hover:border-[var(--status-err-border)] hover:text-[var(--status-err-text)] shrink-0 cursor-pointer"
                        >
                          Mark Unpaid
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ==================== TAB 3: HOLIDAY REQUESTS (APPROVE / DENY) ==================== */}
        {activeTab === 'holidays' && (
          <section className="paper-card p-6 sm:p-7 space-y-5">
            <div>
              <span className="text-[10px] uppercase tracking-[0.2em] text-[var(--accent-primary)] font-semibold">
                Student Leave Applications
              </span>
              <h2 className="font-luxury text-3xl font-bold text-[var(--text-primary)]">
                Take Holiday Requests
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                Approve or Deny student holiday applications. Students see your decision immediately.
              </p>
            </div>

            {holidayRequests.length === 0 ? (
              <div className="paper-inset p-10 text-center text-sm text-[var(--text-secondary)]">
                No holiday requests submitted by students yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {holidayRequests.map((req) => (
                  <div
                    key={req.id}
                    className="paper-inset p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <span className="font-semibold text-base text-[var(--text-primary)]">
                            {req.studentName}
                          </span>
                          <span className="ml-2 px-2 py-0.5 rounded-[4px] text-[11px] bg-[var(--bg-surface)] text-[var(--accent-primary)] border border-[var(--border-edge)] font-semibold">
                            Class {formatOrdinalClass(req.classLevel)}
                          </span>
                        </div>
                        <span
                          className={`px-2.5 py-0.5 rounded-[4px] text-[11px] font-semibold uppercase border ${
                            req.status === 'approved'
                              ? 'bg-[var(--status-ok-bg)] text-[var(--status-ok-text)] border-[var(--status-ok-border)]'
                              : req.status === 'denied'
                              ? 'bg-[var(--status-err-bg)] text-[var(--status-err-text)] border-[var(--status-err-border)]'
                              : 'bg-[var(--status-warn-bg)] text-[var(--status-warn-text)] border-[var(--status-warn-border)]'
                          }`}
                        >
                          {req.status}
                        </span>
                      </div>

                      <div className="text-xs text-[var(--text-secondary)]">
                        ID: <span className="font-mono-code text-[var(--text-primary)]">{req.studentUserId}</span> •
                        Requested Date: <strong className="text-[var(--text-primary)]">{req.holidayDate}</strong>
                      </div>

                      <div className="rounded-[5px] bg-[var(--bg-surface)] border border-[var(--border-edge)] p-3 text-sm text-[var(--text-primary)]">
                        {req.reason}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 pt-2">
                      <button
                        onClick={() => handleHolidayDecision(req.id, 'approved')}
                        className={`flex-1 py-2.5 rounded-[5px] font-semibold text-xs flex items-center justify-center gap-1.5 shadow-[var(--shadow-control)] transition cursor-pointer border ${
                          req.status === 'approved'
                            ? 'bg-[var(--accent-primary)] border-[var(--accent-hover)] text-[var(--bg-surface)]'
                            : 'bg-[var(--status-ok-bg)] hover:bg-[#dce8e0] border-[var(--status-ok-border)] text-[var(--status-ok-text)]'
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Approve</span>
                      </button>

                      <button
                        onClick={() => handleHolidayDecision(req.id, 'denied')}
                        className={`flex-1 py-2.5 rounded-[5px] font-semibold text-xs flex items-center justify-center gap-1.5 shadow-[var(--shadow-control)] transition cursor-pointer border ${
                          req.status === 'denied'
                            ? 'bg-[var(--status-err-text)] border-[#6e2b1e] text-[var(--bg-surface)]'
                            : 'bg-[var(--status-err-bg)] hover:bg-[#eed8d3] border-[var(--status-err-border)] text-[var(--status-err-text)]'
                        }`}
                      >
                        <XCircle className="w-4 h-4" />
                        <span>Deny</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* ==================== TAB 4: CLASS-TARGETED MESSAGING ==================== */}
        {activeTab === 'messages' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Compose Class Message */}
            <div className="lg:col-span-5 paper-card p-6 space-y-5">
              <div>
                <span className="text-[10px] uppercase tracking-[0.2em] text-[var(--accent-primary)] font-semibold">
                  Targeted Dispatch
                </span>
                <h2 className="font-luxury text-3xl font-bold text-[var(--text-primary)]">
                  Message by Class
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-1">
                  Send announcements exclusively to a specific class (e.g. Class 9th only) without
                  messaging everyone.
                </p>
              </div>

              <form onSubmit={handleSendMessage} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
                    Recipient Audience
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'class', label: 'Specific Class' },
                      { id: 'all', label: 'All Classes' },
                      { id: 'student', label: 'One Student' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setMsgTargetType(opt.id)}
                        className={`py-2 px-2 text-xs font-semibold cursor-pointer ${
                          msgTargetType === opt.id ? 'btn-primary' : 'btn-secondary text-[var(--text-secondary)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {msgTargetType === 'class' && (
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-2">
                      Select Class (1st to 12th)
                    </label>
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                      {CLASSES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setMsgTargetClass(c)}
                          className={`py-2 text-xs font-semibold cursor-pointer ${
                            msgTargetClass === c ? 'btn-primary' : 'btn-secondary text-[var(--text-secondary)]'
                          }`}
                        >
                          {formatOrdinalClass(c)}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {msgTargetType === 'student' && (
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                      Select Student
                    </label>
                    <select
                      value={msgTargetStudentId}
                      onChange={(e) => setMsgTargetStudentId(e.target.value)}
                      required
                      className="paper-input w-full px-4 py-2.5 text-sm"
                    >
                      <option value="">-- Choose a Student --</option>
                      {(allStudents.length > 0 ? allStudents : students).map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} (Class {formatOrdinalClass(s.classLevel)} • {s.userId})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                    Message Title
                  </label>
                  <input
                    type="text"
                    value={msgTitle}
                    onChange={(e) => setMsgTitle(e.target.value)}
                    placeholder={
                      msgTargetType === 'class'
                        ? `e.g. Class ${formatOrdinalClass(msgTargetClass)} Homework Update`
                        : 'Announcement subject'
                    }
                    required
                    className="paper-input w-full px-4 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                    Message Content
                  </label>
                  <textarea
                    rows={4}
                    value={msgBody}
                    onChange={(e) => setMsgBody(e.target.value)}
                    placeholder="Write your notice for the selected class..."
                    required
                    className="paper-input w-full px-4 py-2.5 text-sm resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={sendingMsg}
                  className="btn-primary w-full py-3 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {sendingMsg
                      ? 'Sending...'
                      : msgTargetType === 'class'
                      ? `Send to Class ${formatOrdinalClass(msgTargetClass)} Only`
                      : msgTargetType === 'all'
                      ? 'Send to All Classes'
                      : 'Send Personal Message'}
                  </span>
                </button>
              </form>
            </div>

            {/* Sent Messages History */}
            <div className="lg:col-span-7 paper-card p-6 flex flex-col">
              <h3 className="font-luxury text-2xl font-bold text-[var(--text-primary)] mb-4">
                Sent Class Dispatches
              </h3>
              <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                {messages.length === 0 ? (
                  <div className="paper-inset p-10 text-center text-sm text-[var(--text-secondary)]">
                    No messages sent yet.
                  </div>
                ) : (
                  messages.map((m) => (
                    <div
                      key={m.id}
                      className="paper-inset p-4 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-[4px] text-[11px] font-semibold border ${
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
                              ? `To: ${m.targetStudentName || 'Student'}`
                              : 'All Classes'}
                          </span>
                          <span className="text-[11px] text-[var(--text-secondary)]">
                            {new Date(m.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <h4 className="font-semibold text-sm text-[var(--text-primary)]">{m.title}</h4>
                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{m.body}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteMessage(m.id)}
                        title="Delete message from students"
                        className="btn-secondary px-2.5 py-1.5 text-xs font-semibold text-[var(--status-err-text)] border-[var(--status-err-border)] hover:bg-[var(--status-err-bg)] flex items-center gap-1 shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </section>
        )}

        {/* ==================== TAB 5: SATURDAY TEST MARKS ==================== */}
        {activeTab === 'tests' && (
          <section className="space-y-6">
            <div className="paper-card p-6 space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <span className="text-[10px] uppercase tracking-[0.2em] text-[var(--accent-primary)] font-semibold">
                    Weekly Exam Ledger
                  </span>
                  <h2 className="font-luxury text-3xl font-bold text-[var(--text-primary)]">
                    Saturday Test Marks
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">
                    Student test cards automatically clear every Friday so students never confuse
                    last week&apos;s marks with this Saturday&apos;s exam.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    onClick={handleClearCurrentWeekMarks}
                    className="px-3.5 py-2.5 rounded-[5px] bg-[var(--status-err-bg)] hover:bg-[#eed8d3] border border-[var(--status-err-border)] shadow-[var(--shadow-control)] text-xs font-semibold text-[var(--status-err-text)] cursor-pointer transition"
                  >
                    Clear Current Week
                  </button>
                  <button
                    onClick={handleSaveAllMarks}
                    disabled={savingMarks}
                    className="btn-primary px-4 py-2.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingMarks ? 'Saving...' : 'Save All Marks'}</span>
                  </button>
                </div>
              </div>

              {/* Test Configuration Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                    Saturday Test Date
                  </label>
                  <input
                    type="date"
                    value={testDate}
                    onChange={(e) => setTestDate(e.target.value)}
                    className="paper-input w-full px-3.5 py-2 text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                    Subject / Test Title
                  </label>
                  <input
                    type="text"
                    value={testSubject}
                    onChange={(e) => setTestSubject(e.target.value)}
                    placeholder="Saturday Weekly Test"
                    className="paper-input w-full px-3.5 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                    Max Marks (Out Of)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={testMaxMarks}
                    onChange={(e) => setTestMaxMarks(e.target.value)}
                    className="paper-input w-full px-3.5 py-2 text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                    Find Student
                  </label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[var(--text-secondary)] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={testSearch}
                      onChange={(e) => setTestSearch(e.target.value)}
                      placeholder="Name or ID..."
                      className="paper-input w-full pl-9 pr-3 py-2 text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Marks Entry List */}
              <div className="space-y-2.5 pt-2">
                {testMarksData.students.map((stu) => {
                  const draft = markDrafts[stu.id] || { marksObtained: '', remarks: '' };
                  return (
                    <div
                      key={stu.id}
                      className="paper-inset p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-[6px] bg-[var(--bg-surface)] border border-[var(--border-edge)] flex items-center justify-center font-luxury font-bold text-[var(--accent-primary)]">
                          {stu.classLevel}
                        </div>
                        <div>
                          <div className="font-semibold text-sm text-[var(--text-primary)]">{stu.name}</div>
                          <div className="text-xs text-[var(--text-secondary)]">
                            Class {formatOrdinalClass(stu.classLevel)} •{' '}
                            <span className="font-mono-code">{stu.userId}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <div className="paper-input flex items-center gap-1.5 px-3 py-1.5">
                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            placeholder="Marks"
                            value={draft.marksObtained}
                            onChange={(e) =>
                              setMarkDrafts((prev) => ({
                                ...prev,
                                [stu.id]: { ...draft, marksObtained: e.target.value },
                              }))
                            }
                            className="w-20 bg-transparent text-xs font-semibold text-[var(--text-primary)] outline-none"
                          />
                          <span className="text-xs text-[var(--text-secondary)]">/ {testMaxMarks || 100}</span>
                        </div>

                        <input
                          type="text"
                          placeholder="Optional remark..."
                          value={draft.remarks}
                          onChange={(e) =>
                            setMarkDrafts((prev) => ({
                              ...prev,
                              [stu.id]: { ...draft, remarks: e.target.value },
                            }))
                          }
                          className="paper-input px-3 py-2 text-xs w-full sm:w-44"
                        />

                        <button
                          type="button"
                          onClick={() => handleSaveSingleMark(stu.id)}
                          className="btn-primary px-3.5 py-2 text-xs font-semibold cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Active Published Saturday Marks for This Week */}
            <div className="paper-card p-6">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="font-luxury text-2xl font-bold text-[var(--text-primary)]">
                    Published Marks Visible to Students ({testMarksData.activeMarks.length})
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {testMarksData.isFriday
                      ? 'Today is Friday — student view is automatically empty until Saturday marks are published.'
                      : `Showing marks since ${testMarksData.lastFridayDate} (auto-clears next Friday).`}
                  </p>
                </div>
              </div>

              {testMarksData.activeMarks.length === 0 ? (
                <div className="paper-inset p-8 text-center text-sm text-[var(--text-secondary)]">
                  No Saturday test marks published for the current week yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {testMarksData.activeMarks.map((m) => (
                    <div
                      key={m.id}
                      className="paper-inset p-4 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-sm font-semibold text-[var(--text-primary)]">
                          {m.studentName}{' '}
                          <span className="text-xs font-normal text-[var(--text-secondary)]">
                            ({formatOrdinalClass(m.classLevel)})
                          </span>
                        </div>
                        <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                          {m.testDate} • {m.subject}
                        </div>
                        <div className="text-base font-bold text-[var(--text-primary)] mt-1">
                          {m.marksObtained} / {m.maxMarks}
                        </div>
                      </div>
                      <button
                        onClick={() => handleDeleteTestMark(m.id)}
                        title="Delete mark"
                        className="btn-secondary p-2 text-[var(--text-secondary)] hover:text-[var(--status-err-text)] hover:border-[var(--status-err-border)] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      {/* ==================== ADD / EDIT STUDENT MODAL ==================== */}
      {studentModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#1F2421]/45 flex items-center justify-center p-4 overflow-y-auto">
          <div className="paper-card w-full max-w-lg p-7 relative my-8">
            <button
              onClick={() => setStudentModalOpen(false)}
              className="btn-secondary absolute top-5 right-5 p-2 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="mb-5">
              <span className="text-[10px] uppercase tracking-[0.22em] text-[var(--accent-primary)] font-semibold">
                {editingStudent ? 'Modify Student Record' : 'Enroll New Student'}
              </span>
              <h3 className="font-luxury text-3xl font-bold text-[var(--text-primary)] mt-1">
                {editingStudent ? 'Edit Student' : 'Add Student & Set Credentials'}
              </h3>
            </div>

            <form onSubmit={handleSaveStudent} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                  Student Full Name
                </label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Riya Sharma"
                  required
                  className="paper-input w-full px-4 py-2.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                    User ID / Roll No (Login ID)
                  </label>
                  <input
                    type="text"
                    value={formUserId}
                    onChange={(e) => setFormUserId(e.target.value)}
                    placeholder="e.g. SR-0905 or 11"
                    required
                    className="paper-input w-full px-4 py-2.5 text-sm font-mono-code"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                    Password
                  </label>
                  <input
                    type="text"
                    value={formPassword}
                    onChange={(e) => setFormPassword(e.target.value)}
                    placeholder={editingStudent ? 'Leave or set new password' : 'Set login password'}
                    required={!editingStudent}
                    className="paper-input w-full px-4 py-2.5 text-sm font-mono-code"
                  />
                </div>
              </div>

              {/* Class Selection 1 to 12th */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                  Class (1st to 12th)
                </label>
                <select
                  value={formClassLevel}
                  onChange={(e) => setFormClassLevel(Number(e.target.value))}
                  className="paper-input w-full px-4 py-2.5 text-sm"
                >
                  {CLASSES.map((c) => (
                    <option key={c} value={c}>
                      Class {formatOrdinalClass(c)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Monthly Fees & Monthly Reminder Date */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                    Monthly Fees (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formMonthlyFee}
                    onChange={(e) => setFormMonthlyFee(e.target.value)}
                    required
                    className="paper-input w-full px-4 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                    Fee Reminder Date (Every Month)
                  </label>
                  <select
                    value={formReminderDay}
                    onChange={(e) => setFormReminderDay(e.target.value)}
                    className="paper-input w-full px-4 py-2.5 text-sm"
                  >
                    {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                      <option key={day} value={day}>
                        {formatOrdinalDay(day)} of every month
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {formError && (
                <div className="rounded-[5px] bg-[var(--status-err-bg)] border border-[var(--status-err-border)] px-4 py-2.5 text-xs text-[var(--status-err-text)]">
                  {formError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStudentModalOpen(false)}
                  className="btn-secondary px-4 py-2.5 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingStudent}
                  className="btn-primary px-5 py-2.5 font-semibold text-xs cursor-pointer"
                >
                  {savingStudent ? 'Saving...' : editingStudent ? 'Save Changes' : 'Create Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== CHANGE TEACHER PASSWORD MODAL ==================== */}
      {pwdModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#1F2421]/45 flex items-center justify-center p-4 overflow-y-auto">
          <div className="paper-card w-full max-w-md p-7 relative my-8">
            <button
              onClick={() => setPwdModalOpen(false)}
              className="btn-secondary absolute top-5 right-5 p-2 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="mb-5">
              <span className="text-[10px] uppercase tracking-[0.22em] text-[var(--accent-primary)] font-semibold">
                Account Security
              </span>
              <h3 className="font-luxury text-3xl font-bold text-[var(--text-primary)] mt-1">
                Change Password
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                Update the password for Teacher ID <span className="font-mono-code font-semibold text-[var(--text-primary)]">{user.userId}</span>.
              </p>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                  Current Password
                </label>
                <input
                  type="password"
                  value={currentPwd}
                  onChange={(e) => setCurrentPwd(e.target.value)}
                  placeholder="Enter current password"
                  autoComplete="current-password"
                  required
                  className="paper-input w-full px-4 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                  New Password
                </label>
                <input
                  type="password"
                  value={newPwd}
                  onChange={(e) => setNewPwd(e.target.value)}
                  placeholder="Enter new password"
                  autoComplete="new-password"
                  required
                  className="paper-input w-full px-4 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  value={confirmPwd}
                  onChange={(e) => setConfirmPwd(e.target.value)}
                  placeholder="Re-enter new password"
                  autoComplete="new-password"
                  required
                  className="paper-input w-full px-4 py-2.5 text-sm"
                />
              </div>

              {pwdError && (
                <div className="rounded-[5px] bg-[var(--status-err-bg)] border border-[var(--status-err-border)] px-4 py-2.5 text-xs text-[var(--status-err-text)]">
                  {pwdError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPwdModalOpen(false)}
                  className="btn-secondary px-4 py-2.5 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPwd}
                  className="btn-primary px-5 py-2.5 font-semibold text-xs cursor-pointer"
                >
                  {savingPwd ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
