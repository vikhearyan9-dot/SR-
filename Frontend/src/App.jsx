import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch, setStoredToken } from './api.js';
import LoginView from './components/LoginView.jsx';
import ParticleIntroSR from './components/ParticleIntroSR.jsx';
import StudentPortal from './components/StudentPortal.jsx';
import TeacherAdmin from './components/TeacherAdmin.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [introDone, setIntroDone] = useState(false);

  const handleIntroComplete = useCallback(() => {
    setIntroDone(true);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45000);

    apiFetch('/api/auth/me', { signal: controller.signal })
      .then((data) => {
        if (data?.user) setUser(data.user);
      })
      .catch((err) => {
        if (err?.status === 401 || err?.status === 403) {
          setStoredToken('');
        }
      })
      .finally(() => {
        clearTimeout(timer);
        setCheckingAuth(false);
      });

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, []);

  const handleLogout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setStoredToken('');
    setUser(null);
  };

  return (
    <div className="min-h-screen text-[var(--text-primary)] relative z-10">
      {!checkingAuth && !user && !introDone && (
        <ParticleIntroSR onComplete={handleIntroComplete} />
      )}

      {checkingAuth ? (
        <div className="min-h-screen flex items-center justify-center">
          <div className="w-9 h-9 rounded-full border-2 border-[var(--accent-primary)] border-t-transparent animate-spin" />
        </div>
      ) : !user ? (
        <LoginView onLogin={(u) => setUser(u)} />
      ) : user.role === 'teacher' ? (
        <TeacherAdmin key={user.id} user={user} onLogout={handleLogout} />
      ) : (
        <StudentPortal key={user.id} user={user} onLogout={handleLogout} />
      )}
    </div>
  );
}
