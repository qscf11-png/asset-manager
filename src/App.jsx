import { useState, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { LogOut, Activity } from 'lucide-react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from './config/firebase';
import { finishStandaloneLogin } from './config/standaloneAuth';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import WarpBackground from './components/WarpBackground';
import './App.css';

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loginError, setLoginError] = useState(null);

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};

    // 先處理完從 Google 跳回的登入結果，再監聽登入狀態，避免畫面閃回登入頁
    finishStandaloneLogin()
      .catch((err) => {
        console.error('主畫面 App 登入失敗:', err);
        if (active) setLoginError(err);
      })
      .finally(() => {
        if (!active) return;
        unsubscribe = onAuthStateChanged(auth, (currentUser) => {
          setUser(currentUser);
          setLoading(false);
        });
      });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("登出發生錯誤:", error);
    }
  };

  if (loading) {
    return (
      <>
        <WarpBackground />
        <div className="app-container" style={{ alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
            <Activity className="text-success" size={40} style={{ animation: 'pulse 2s infinite', filter: 'drop-shadow(0 0 12px rgba(16,185,129,0.4))' }} />
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', letterSpacing: '0.05em' }}>載入中...</p>
          </div>
        </div>
      </>
    );
  }

  if (!user) {
    return (
      <>
        <WarpBackground />
        <Routes>
          <Route path="*" element={<Login initialError={loginError} />} />
        </Routes>
      </>
    );
  }

  return (
    <>
      <WarpBackground />
      <div className="app-container">
        <header className="main-header" style={{ borderRadius: 0 }}>
        <div className="brand">
          <Activity className="text-success" size={22} />
          <span className="text-gradient">Asset Manager</span>
        </div>
        <nav style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            {user.photoURL && (
              <img
                src={user.photoURL}
                alt=""
                style={{ width: '28px', height: '28px', borderRadius: '50%', border: '2px solid rgba(255,255,255,0.1)' }}
              />
            )}
            <span className="user-name-desktop" style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 500, maxWidth: '150px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {user.displayName || user.email}
            </span>
          </div>

          <button className="refresh-btn" onClick={handleLogout} style={{ fontSize: '0.82rem' }}>
            <LogOut size={14} /> 登出
          </button>
        </nav>
      </header>

      <main className="main-content">
        <Routes>
          <Route path="/" element={<Dashboard user={user} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      </div>
    </>
  );
}

export default App;
