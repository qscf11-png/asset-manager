import { GoogleAuthProvider, signInWithCredential } from 'firebase/auth';
import { auth } from './firebase';

// iOS 主畫面 App 專用登入：整頁跳到 Google，再跳回本站同一網域。
// 不用 popup（主畫面模式會失敗），也不經 firebaseapp.com（會被 Safari 隔離儲存空間）。
// REDIRECT_URI 必須登記在 Google Cloud OAuth 用戶端的「已授權的重新導向 URI」。
const CLIENT_ID = '650822959746-eliuebnep6edu6qg9eumt8p123ktct7c.apps.googleusercontent.com';
const REDIRECT_URI = `${window.location.origin}/asset-manager/`;
const PENDING_KEY = 'google_login_pending';
const PENDING_TTL = 10 * 60 * 1000;

// navigator.standalone 只存在於 iOS，其他平台安裝的 PWA 仍可正常使用 popup
export const isIOSStandalone = () => window.navigator.standalone === true;

const randomToken = () =>
    Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');

export const startStandaloneLogin = () => {
    const state = randomToken();
    const nonce = randomToken();
    localStorage.setItem(PENDING_KEY, JSON.stringify({ state, nonce, time: Date.now() }));

    const params = new URLSearchParams({
        client_id: CLIENT_ID,
        redirect_uri: REDIRECT_URI,
        response_type: 'id_token',
        scope: 'openid email profile',
        prompt: 'select_account',
        state,
        nonce,
    });
    window.location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
};

const readNonce = (idToken) => {
    const payload = idToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(payload)).nonce;
};

const loginError = (code) => Object.assign(new Error(code), { code });

const finishLogin = async () => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    const idToken = params.get('id_token');
    const googleError = params.get('error');
    if (!params.get('state') || (!idToken && !googleError)) return;

    // 立即移除網址中的 token，避免留在瀏覽紀錄
    window.history.replaceState(null, '', window.location.pathname + window.location.search);

    const pending = JSON.parse(localStorage.getItem(PENDING_KEY) || 'null');
    localStorage.removeItem(PENDING_KEY);

    // 比對 state 與 nonce，拒絕不是由本 App 發起的登入
    if (!pending || pending.state !== params.get('state') || Date.now() - pending.time > PENDING_TTL) {
        throw loginError('standalone/state-mismatch');
    }
    if (googleError) throw loginError(`google/${googleError}`);

    let nonce = null;
    try {
        nonce = readNonce(idToken);
    } catch {
        throw loginError('standalone/invalid-token');
    }
    if (nonce !== pending.nonce) throw loginError('standalone/nonce-mismatch');

    await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
};

// StrictMode 會重複執行 effect，用同一個 Promise 確保 token 只處理一次
let finishPromise = null;
export const finishStandaloneLogin = () => {
    finishPromise ??= finishLogin();
    return finishPromise;
};
