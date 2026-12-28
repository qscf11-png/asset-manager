import { useState, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { LogOut, Activity } from 'lucide-react';
import { onAuthStateChanged, signOut, getRedirectResult } from 'firebase/auth';
import { auth } from './config/firebase';
import Dashboard from './pages/Dashboard';
import Login from './pages/Login';
import WarpBackground from './components/WarpBackground';
import './App.css';

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 清掉網址列可能殘留的 OAuth redirect 片段（iOS cookie 被擋時可能留在這）
    // 不清掉的話下次載入會再嘗試處理同一個過期 state，又卡一次
    if (window.location.hash && /access_token|id_token|state=/.test(window.location.hash)) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }

    // 保險超時：Firebase getRedirectResult 在 iOS third-party cookie 被擋時
    // 可能永遠 pending 不 resolve，導致 onAuthStateChanged 一直不觸發、
    // loading 永遠是 true，畫面卡在「載入中」。這裡 6 秒後強制進入登入頁。
    const safetyTimeout = setTimeout(() => {
      setLoading((prev) => {
        if (prev) {
          console.warn('Firebase Auth 初始化超時 6 秒，強制進入登入頁');
        }
        return false;
      });
    }, 6000);

    // iOS/PWA 走 signInWithRedirect，跳回來後必須呼叫 getRedirectResult
    // 讓 Firebase 把 OAuth 回傳拼成 user，否則 onAuthStateChanged 不會觸發
    getRedirectResult(auth).catch((err) => {
      // auth/no-auth-event 代表本次載入不是從 redirect 回來，正常情況
      if (err?.code && err.code !== 'auth/no-auth-event') {
        console.error('getRedirectResult 失敗:', err.code, err.message);
      }
    });

    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      clearTimeout(safetyTimeout);
      setUser(currentUser);
      setLoading(false);
    });

    return () => {
      clearTimeout(safetyTimeout);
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
          <Route path="*" element={<Login />} />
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
