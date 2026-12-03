/**
 * MHENT STUDY - AUTHENTICATION & SINGLE SIGN-ON ENGINE
 * Đồng bộ phiên đăng nhập với MHEnt Universe qua Firebase Auth
 */
import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { 
    getAuth, 
    setPersistence,
    browserLocalPersistence,
    onAuthStateChanged, 
    signOut, 
    signInWithPopup, 
    signInWithRedirect, 
    getRedirectResult,
    GoogleAuthProvider,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

const firebaseConfig = window.firebaseConfig || (window.MHENT_CONFIG && window.MHENT_CONFIG.FIREBASE);
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
const auth = getAuth(app);

// Đảm bảo phiên đăng nhập được lưu vĩnh viễn trên thiết bị (LocalStorage / IndexedDB)
setPersistence(auth, browserLocalPersistence).catch((err) => {
    console.warn('[Study Auth] Could not set persistence:', err);
});
window.studyAuth = auth;

const db = getFirestore(app);
const provider = new GoogleAuthProvider();
provider.setCustomParameters({
    prompt: 'select_account'
});

export { 
    auth, 
    db, 
    provider, 
    onAuthStateChanged,
    signOut,
    signInWithPopup, 
    signInWithRedirect, 
    getRedirectResult, 
    signInWithEmailAndPassword, 
    createUserWithEmailAndPassword, 
    sendPasswordResetEmail 
};

// Tự động đồng bộ UI Navbar theo trạng thái đăng nhập
export function initNavbarAuth() {
    const btnLogin = document.getElementById('btn-login');
    const userProfile = document.getElementById('user-profile');
    const userAvatar = document.getElementById('user-avatar');
    const userName = document.getElementById('user-name');
    const btnLogout = document.getElementById('btn-logout');

    // 🌐 1. Kiểm tra Cookie phiên đăng nhập dùng chung toàn miền (*.mhentuniverse.com)
    function getSharedSessionCookie() {
        const match = document.cookie.match(/(^|;\s*)mhent_auth_session=([^;]*)/);
        if (!match) return null;
        try {
            return JSON.parse(decodeURIComponent(match[2]));
        } catch(e) {
            return null;
        }
    }

    const sharedUser = getSharedSessionCookie();
    if (sharedUser && sharedUser.uid) {
        localStorage.setItem('mhent_user_profile', JSON.stringify(sharedUser));
        localStorage.setItem('mhent_user_role', sharedUser.role || 'user');
    }

    // 2. Khôi phục UI ngay lập tức từ bộ nhớ đệm để tránh giật lag khi mở app
    function applyUserProfileUI(cachedUser) {
        if (!cachedUser || !cachedUser.uid) return;
        if (btnLogin) btnLogin.style.display = 'none';
        if (userProfile) {
            userProfile.style.display = 'inline-flex';
            userProfile.title = 'Xem thông tin cá nhân & Tiện ích (MHEnt Drawer)';
            userProfile.onclick = (e) => {
                e.preventDefault();
                if (typeof window.openSideDrawer === 'function') window.openSideDrawer();
            };
            if (userAvatar) userAvatar.src = cachedUser.photoURL || '/assets/avt-web.jpg';
            if (userName) userName.textContent = cachedUser.displayName || (cachedUser.email ? cachedUser.email.split('@')[0] : 'Học viên MHEnt');
        }
        if (cachedUser.streak) {
            document.querySelectorAll('#streakNum').forEach(el => el.textContent = cachedUser.streak);
        }
    }

    const cachedProfileStr = localStorage.getItem('mhent_user_profile');
    if (cachedProfileStr) {
        try {
            const cachedUser = JSON.parse(cachedProfileStr);
            if (cachedUser && cachedUser.uid && (cachedUser.email || cachedUser.displayName)) {
                applyUserProfileUI(cachedUser);
            }
        } catch (e) {}
    } else {
        // Tự động đồng bộ tài khoản từ MHEnt. Link nếu đã đăng nhập trên máy tính
        syncEcosystemFromLink();
    }

    async function syncEcosystemFromLink() {
        // Nếu người dùng đã chủ động bấm Đăng xuất, tôn trọng lựa chọn và không tự đăng nhập lại
        if (localStorage.getItem('mhent_explicit_logged_out') === 'true') return;
        if (localStorage.getItem('mhent_user_profile')) return;
        try {
            let ecoProfile = null;
            if (window.MHEntDesktop && typeof window.MHEntDesktop.getEcosystemProfile === 'function') {
                ecoProfile = await window.MHEntDesktop.getEcosystemProfile();
            }
            if (!ecoProfile) {
                const res = await fetch('http://127.0.0.1:14128/api/profile', {
                    method: 'GET',
                    signal: AbortSignal.timeout ? AbortSignal.timeout(1500) : undefined
                }).catch(() => null);
                if (res && res.ok) {
                    const data = await res.json().catch(() => null);
                    if (data && data.success && data.profile) {
                        ecoProfile = data.profile;
                    }
                }
            }
            if (ecoProfile && ecoProfile.uid) {
                console.log('[MHEnt Study SSO] Đã nhận diện phiên đăng nhập từ MHEnt. Link:', ecoProfile.displayName || ecoProfile.email);
                localStorage.setItem('mhent_user_profile', JSON.stringify(ecoProfile));
                localStorage.setItem('mhent_user_role', ecoProfile.role || 'user');
                applyUserProfileUI(ecoProfile);
            }
        } catch(e) {}
    }

    // 🌐 3. Lắng nghe thay đổi tài khoản MHEnt ID đa vũ trụ (từ MHEnt. Link) trong thời gian thực
    if (window.MHEntDesktop && typeof window.MHEntDesktop.onAccountChange === 'function') {
        window.MHEntDesktop.onAccountChange((newProfile) => {
            console.log('[Study Auth SSO] Hệ sinh thái thông báo đổi tài khoản:', newProfile);
            if (!newProfile || !newProfile.uid) {
                // Link đăng xuất
                localStorage.removeItem('mhent_user_profile');
                localStorage.setItem('mhent_user_role', 'guest');
                localStorage.setItem('mhent_explicit_logged_out', 'true');
                if (userProfile) userProfile.style.display = 'none';
                if (btnLogin) btnLogin.style.display = 'flex';
                if (userName) userName.textContent = 'Khách';
                if (userAvatar) userAvatar.src = '/assets/avt-web.jpg';
                if (typeof showToast === 'function') {
                    showToast('Thông báo', 'Tài khoản đã đăng xuất từ MHEnt. Link', 'info');
                }
            } else {
                // Link đăng nhập hoặc chuyển tài khoản mới
                localStorage.removeItem('mhent_explicit_logged_out');
                localStorage.setItem('mhent_user_profile', JSON.stringify(newProfile));
                localStorage.setItem('mhent_user_role', newProfile.role || 'user');
                applyUserProfileUI(newProfile);
                if (typeof showToast === 'function') {
                    showToast('Đồng bộ thành công', `Đã đồng bộ tài khoản từ MHEnt. Link: ${newProfile.displayName || newProfile.email}`, 'success');
                }
            }
        });
    }

    async function syncEcosystemFromLinkApi() {
        if (window.MHEntDesktop) return; // Desktop app dùng IPC thời gian thực
        try {
            const res = await fetch('http://127.0.0.1:14128/api/profile', {
                method: 'GET',
                signal: AbortSignal.timeout ? AbortSignal.timeout(1000) : undefined
            }).catch(() => null);

            if (res && res.ok) {
                const data = await res.json().catch(() => null);
                const currentStored = localStorage.getItem('mhent_user_profile');
                let storedUid = null;
                try { storedUid = currentStored ? JSON.parse(currentStored).uid : null; } catch(e) {}

                if (data && data.success) {
                    if (data.profile && data.profile.uid) {
                        if (data.profile.uid !== storedUid) {
                            localStorage.removeItem('mhent_explicit_logged_out');
                            localStorage.setItem('mhent_user_profile', JSON.stringify(data.profile));
                            localStorage.setItem('mhent_user_role', data.profile.role || 'user');
                            applyUserProfileUI(data.profile);
                        }
                    } else if (!data.profile && storedUid) {
                        // Link đã đăng xuất
                        localStorage.removeItem('mhent_user_profile');
                        localStorage.setItem('mhent_user_role', 'guest');
                        localStorage.setItem('mhent_explicit_logged_out', 'true');
                        if (userProfile) userProfile.style.display = 'none';
                        if (btnLogin) btnLogin.style.display = 'flex';
                        if (userName) userName.textContent = 'Khách';
                        if (userAvatar) userAvatar.src = '/assets/avt-web.jpg';
                        if (typeof showToast === 'function') {
                            showToast('Thông báo', 'Tài khoản đã đăng xuất từ MHEnt. Link', 'info');
                        }
                    }
                }
            }
        } catch(e) {}
    }

    if (!window.MHEntDesktop) {
        setInterval(syncEcosystemFromLinkApi, 1500);
        window.addEventListener('focus', syncEcosystemFromLinkApi);
    }

    if (btnLogin) {
        btnLogin.onclick = async (e) => {
            if (e && e.preventDefault) e.preventDefault();
            // Khi người dùng chủ động bấm Đăng nhập, xóa cờ đã đăng xuất
            localStorage.removeItem('mhent_explicit_logged_out');

            function openLoginWindow(forceSelectAccount = true) {
                const isDesktop = Boolean(window.MHEntDesktop && window.MHEntDesktop.isDesktop);
                const isNativeApp = Boolean(window.AndroidAuth) || Boolean(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
                const platform = isDesktop ? 'desktop' : (isNativeApp ? 'app' : 'web');
                const targetRedirect = window.location.href;
                const promptQuery = forceSelectAccount ? '&prompt=select_account' : '';
                const ssoUrl = `https://accounts.mhentuniverse.com/login?source=mhentstudy&platform=${platform}${promptQuery}&redirect=${encodeURIComponent(targetRedirect)}`;

                if (isDesktop && window.MHEntDesktop && window.MHEntDesktop.openExternal) {
                    window.MHEntDesktop.openExternal(ssoUrl);
                } else if (isNativeApp && window.AndroidAuth && window.AndroidAuth.openExternalUrl) {
                    window.AndroidAuth.openExternalUrl(ssoUrl);
                } else {
                    window.location.href = ssoUrl;
                }
            }

            // Kiểm tra xem MHEnt. Link có sẵn tài khoản không trước khi mở Web
            try {
                let linkProfile = null;
                if (window.MHEntDesktop && typeof window.MHEntDesktop.getEcosystemProfile === 'function') {
                    linkProfile = await window.MHEntDesktop.getEcosystemProfile();
                }
                if (!linkProfile) {
                    const res = await fetch('http://127.0.0.1:14128/api/profile', {
                        method: 'GET',
                        signal: AbortSignal.timeout ? AbortSignal.timeout(1000) : undefined
                    }).catch(() => null);
                    if (res && res.ok) {
                        const data = await res.json().catch(() => null);
                        if (data && data.success && data.profile) linkProfile = data.profile;
                    }
                }
                if (linkProfile && linkProfile.uid) {
                    if (typeof window.showConfirmPopup === 'function') {
                        window.showConfirmPopup(
                            'Đăng nhập tài khoản',
                            `Hệ sinh thái nhận thấy tài khoản "${linkProfile.displayName || linkProfile.email}" đang mở sẵn trên MHEnt. Link.\n\n• Nhấn "Xác nhận" để tiếp tục bằng tài khoản này\n• Nhấn "Hủy bỏ" để đăng nhập bằng tài khoản khác`,
                            () => {
                                localStorage.removeItem('mhent_explicit_logged_out');
                                localStorage.setItem('mhent_user_profile', JSON.stringify(linkProfile));
                                localStorage.setItem('mhent_user_role', linkProfile.role || 'user');
                                applyUserProfileUI(linkProfile);
                                if (typeof showToast === 'function') {
                                    showToast('Thành công', `Đã đồng bộ tài khoản từ MHEnt. Link: ${linkProfile.displayName || linkProfile.email}`, 'success');
                                }
                            },
                            () => {
                                if (window.MHEntDesktop?.clearEcosystemProfile) {
                                    window.MHEntDesktop.clearEcosystemProfile();
                                }
                                openLoginWindow(true);
                            }
                        );
                        return;
                    }
                }
            } catch(err) {}

            openLoginWindow(true);
        };
    }

    if (btnLogout) {
        btnLogout.onclick = async (e) => {
            if (e && e.preventDefault) e.preventDefault();
            if (e && e.stopPropagation) e.stopPropagation();

            console.log('[MHEnt Study] Người dùng đã bấm Đăng xuất');
            localStorage.setItem('mhent_explicit_logged_out', 'true');
            localStorage.removeItem('mhent_user_profile');
            localStorage.setItem('mhent_user_role', 'guest');
            localStorage.removeItem('mhent_app_token');

            if (window.MHEntDesktop?.clearEcosystemProfile) {
                window.MHEntDesktop.clearEcosystemProfile();
            }

            // Xóa cookie liên tên miền trên toàn bộ hệ thống
            document.cookie = "mhent_auth_session=; domain=.mhentuniverse.com; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax; Secure";
            document.cookie = "mhent_auth_token=; domain=.mhentuniverse.com; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax; Secure";

            try {
                await signOut(auth);
            } catch(err) {}

            // Cập nhật tức thì giao diện sang trạng thái Chưa đăng nhập
            if (userProfile) userProfile.style.display = 'none';
            if (btnLogin) btnLogin.style.display = 'inline-flex';
            if (userName) userName.textContent = 'Khách';
            if (userAvatar) userAvatar.src = '/assets/avt-web.jpg';

            if (typeof showToast === 'function') {
                showToast('Thông báo', 'Đã đăng xuất tài khoản thành công!', 'info');
            } else if (window.studyUI && typeof window.studyUI.showToast === 'function') {
                window.studyUI.showToast('Đã đăng xuất tài khoản thành công!', 'info');
            }
        };
    }

    onAuthStateChanged(auth, async (user) => {
        if (user) {
            if (btnLogin) btnLogin.style.display = 'none';
            if (userProfile) {
                userProfile.style.display = 'inline-flex';
                userProfile.title = 'Xem thông tin cá nhân & Tiện ích (MHEnt Drawer)';
                userProfile.onclick = (e) => {
                    e.preventDefault();
                    if (typeof window.openSideDrawer === 'function') {
                        window.openSideDrawer();
                    }
                };
                if (userAvatar) userAvatar.src = user.photoURL || '/assets/avt-web.jpg';
                if (userName) userName.textContent = user.displayName || user.email.split('@')[0];
            }

            // Lưu profile và đồng bộ Streak học tập vào Firestore & Cache
            try {
                const userSnap = await getDoc(doc(db, "users", user.uid));
                const uData = userSnap.exists() ? userSnap.data() : {};
                
                // Đồng bộ Streak theo ngày đăng nhập
                const today = window.studyStorage ? window.studyStorage.getLocalDateStr() : new Date().toISOString().slice(0, 10);
                const yesterday = window.studyStorage ? window.studyStorage.getLocalDateStr(-1) : '';

                let streak = typeof uData.streak === 'number' && uData.streak > 0 ? uData.streak : 1;
                const lastStreakDate = uData.lastStreakDate || uData.lastLoginDate || '';

                if (lastStreakDate === yesterday) {
                    streak += 1; // Đăng nhập ngày liên tiếp hôm sau -> Tăng chuỗi!
                } else if (lastStreakDate && lastStreakDate !== today) {
                    streak = 1; // Bị gián đoạn > 1 ngày -> Khởi tạo lại 1
                }

                // Cập nhật lại Firestore
                await setDoc(doc(db, "users", user.uid), {
                    streak: streak,
                    lastStreakDate: today,
                    lastLoginDate: today
                }, { merge: true });

                // Đồng bộ xuống LocalStorage & DOM
                if (window.studyStorage) {
                    let sInfo = window.studyStorage.get('streak_info', { current: streak });
                    sInfo.current = streak;
                    sInfo.lastDate = today;
                    sInfo.lastLoginDate = today;
                    window.studyStorage.set('streak_info', sInfo);
                }
                document.querySelectorAll('#streakNum').forEach(el => el.textContent = streak);
                document.querySelectorAll('.drawer-streak-badge').forEach(el => el.innerHTML = `🔥 Chuỗi học: ${streak} Ngày`);
                document.querySelectorAll('.streak-pill-btn').forEach(el => el.classList.add('lit'));

                localStorage.setItem('mhent_user_profile', JSON.stringify({
                    uid: user.uid,
                    email: user.email,
                    displayName: user.displayName || user.email.split('@')[0],
                    photoURL: user.photoURL || '/assets/avt-web.jpg',
                    role: uData.role || 'user',
                    streak: streak
                }));
            } catch (e) {
                console.warn('[Study Auth] Lỗi đồng bộ streak Firestore:', e);
            }
        } else {
            // Không có phiên Firebase trực tiếp, kiểm tra nếu còn lưu session trong LocalStorage hoặc Cookie liên miền
            const cookieUser = getSharedSessionCookie();
            const cachedProfileStr = localStorage.getItem('mhent_user_profile');
            let hasValidCache = false;
            let activeUser = cookieUser;

            if (!activeUser && cachedProfileStr) {
                try {
                    const parsed = JSON.parse(cachedProfileStr);
                    if (parsed && parsed.uid && (parsed.email || parsed.displayName)) {
                        activeUser = parsed;
                    }
                } catch(e) {}
            }

            if (activeUser && activeUser.uid) {
                hasValidCache = true;
                if (btnLogin) btnLogin.style.display = 'none';
                if (userProfile) {
                    userProfile.style.display = 'inline-flex';
                    if (userAvatar) userAvatar.src = activeUser.photoURL || '/assets/avt-web.jpg';
                    if (userName) userName.textContent = activeUser.displayName || (activeUser.email ? activeUser.email.split('@')[0] : 'Học viên MHEnt');
                }
            }

            if (!hasValidCache) {
                if (btnLogin) btnLogin.style.display = 'inline-flex';
                if (userProfile) userProfile.style.display = 'none';
            }
        }
    });
}

// Hàm đẩy streak lên Cloud (Supabase REST + Firestore) khi học xong 1 bài
window.syncStudyStreakToCloud = async function(newStreak) {
    try {
        const uid = (auth.currentUser && auth.currentUser.uid) || (window.studyCloud && window.studyCloud.getUserId());
        if (!uid || uid.startsWith('guest_')) return;

        const today = window.studyStorage ? window.studyStorage.getLocalDateStr() : new Date().toISOString().slice(0, 10);

        // 1. Cập nhật Firestore nếu đang có phiên Firebase Auth
        if (auth.currentUser) {
            try {
                await setDoc(doc(db, "users", auth.currentUser.uid), {
                    streak: newStreak,
                    lastStudiedDate: today,
                    lastStreakDate: today
                }, { merge: true });
            } catch(fsErr) {}
        }

        // 2. Đồng bộ bền vững qua Supabase Cloud (bảng workspace_notes)
        if (window.studyCloud) {
            const noteId = `study_streak_${uid}`;
            const payload = {
                id: noteId,
                user_id: uid,
                title: `[STREAK] ${newStreak}`,
                content: JSON.stringify({ streak: newStreak, lastStudiedDate: today, updatedAt: new Date().toISOString() }),
                updated_at: new Date().toISOString()
            };
            fetch(`${window.studyCloud.url}/rest/v1/workspace_notes?on_conflict=id`, {
                method: 'POST',
                headers: {
                    ...window.studyCloud.getHeaders(),
                    'Prefer': 'resolution=merge-duplicates,return=representation'
                },
                body: JSON.stringify(payload)
            }).catch(() => {});
        }
    } catch(e) {}
};

// Hàm tải chuỗi Streak từ Supabase Cloud khi mở app
window.loadStreakFromCloud = async function() {
    try {
        const uid = window.studyCloud ? window.studyCloud.getUserId() : null;
        if (!uid || uid.startsWith('guest_')) return;

        const res = await fetch(`${window.studyCloud.url}/rest/v1/workspace_notes?id=eq.study_streak_${encodeURIComponent(uid)}&select=content`, {
            headers: window.studyCloud.getHeaders()
        });
        if (res.ok) {
            const rows = await res.json();
            if (rows && rows.length > 0) {
                const data = JSON.parse(rows[0].content);
                if (data && typeof data.streak === 'number' && data.streak > 0) {
                    if (window.studyStorage) {
                        let sInfo = window.studyStorage.get('streak_info', { current: 1 });
                        if (data.streak > sInfo.current) {
                            sInfo.current = data.streak;
                            sInfo.lastStudiedDate = data.lastStudiedDate;
                            window.studyStorage.set('streak_info', sInfo);
                            document.querySelectorAll('#streakNum').forEach(el => el.textContent = data.streak);
                            document.querySelectorAll('.drawer-streak-badge').forEach(el => el.innerHTML = `🔥 Chuỗi học: ${data.streak} Ngày`);
                        }
                    }
                }
            }
        }
    } catch(e) {}
};

// ================================================================
// XỬ LÝ DEEP LINK TỰ ĐỘNG ĐĂNG NHẬP (MHENTSTUDY:// TỪ MHENT UNIVERSE SSO & GOOGLE)
// ================================================================
window.handleMHEntDeepLink = async function(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return;
    console.log('[MHEnt Study] Nhận Deep Link xác thực:', rawUrl);

    try {
        const queryString = rawUrl.includes('?') ? rawUrl.substring(rawUrl.indexOf('?') + 1) : '';
        const params = new URLSearchParams(queryString);
        const uid = params.get('uid');
        const email = params.get('email') ? decodeURIComponent(params.get('email')) : '';
        const name = params.get('name') ? decodeURIComponent(params.get('name')) : '';
        const photo = params.get('photo') ? decodeURIComponent(params.get('photo')) : '';
        const token = params.get('token');
        // Vai trò do MHEnt. Link gửi kèm (admin, user, ...) — phải giữ nguyên, không được hardcode
        const rawRole = (params.get('role') || '').trim().toLowerCase();
        const role = /^[a-z]{2,20}$/.test(rawRole) ? rawRole : 'user';

        if (uid) {
            localStorage.removeItem('mhent_explicit_logged_out');
            const profile = {
                uid: uid,
                email: email || `${uid}@mhentuniverse.com`,
                displayName: name || (email ? email.split('@')[0] : 'Học viên MHEnt'),
                photoURL: photo || '/assets/avt-web.jpg',
                role: role,
                source: 'sso_deep_link'
            };

            // Lưu thông tin phiên đăng nhập vào LocalStorage
            localStorage.setItem('mhent_user_profile', JSON.stringify(profile));
            localStorage.setItem('mhent_user_role', profile.role);
            if (token) {
                localStorage.setItem('mhent_app_token', token);
            }

            // Đồng bộ sang file lưu trữ hệ sinh thái MHEnt. Link
            if (window.MHEntDesktop && typeof window.MHEntDesktop.saveEcosystemProfile === 'function') {
                window.MHEntDesktop.saveEcosystemProfile(profile);
            }

            // Đồng bộ nhanh với Firestore nếu có thể
            try {
                const userRef = doc(db, "users", uid);
                const snap = await getDoc(userRef);
                if (!snap.exists()) {
                    await setDoc(userRef, {
                        email: profile.email,
                        displayName: profile.displayName,
                        photoURL: profile.photoURL,
                        role: "user",
                        createdAt: new Date().toISOString()
                    }, { merge: true });
                } else {
                    const data = snap.data();
                    profile.streak = data.streak || 1;
                    // Chỉ dùng role từ Firestore khi Link không gửi kèm role, tránh hạ quyền admin xuống user
                    if (!rawRole) profile.role = data.role || 'user';
                    localStorage.setItem('mhent_user_profile', JSON.stringify(profile));
                    localStorage.setItem('mhent_user_role', profile.role);
                }
            } catch (fsErr) {
                console.warn('[Study Auth] Lỗi đồng bộ Firestore khi nhận Deep Link:', fsErr);
            }

            // Kích hoạt đồng bộ toàn bộ dữ liệu Supabase Cloud cho tất cả các ngôn ngữ
            if (window.studyStorage && typeof window.studyStorage.syncDecksFromCloud === 'function') {
                try {
                    await Promise.all(['ko', 'ja', 'en', 'zh'].map(l => window.studyStorage.syncDecksFromCloud(l)));
                    console.log('[Study Auth] ☁️ Đã đồng bộ kho bài học Supabase Cloud cho tài khoản:', uid);
                } catch(syncErr) {
                    console.warn('[Study Auth] Lỗi đồng bộ Supabase Cloud:', syncErr);
                }
            }

            // Đồng bộ chuỗi ngày học Streak từ Cloud
            if (typeof window.loadStreakFromCloud === 'function') {
                try { await window.loadStreakFromCloud(); } catch(e) {}
            }

            // Nếu đang mở trang bài học VocabSheetApp thì làm mới danh sách bài học ngay
            if (window.sheetApp && typeof window.sheetApp.syncCloudDecks === 'function') {
                try { await window.sheetApp.syncCloudDecks(); } catch(e) {}
            }

            // Cập nhật ngay giao diện Navbar nếu đang mở
            if (typeof initNavbarAuth === 'function') {
                initNavbarAuth();
            }

            // Chuyển hướng hợp lý
            const redirectTarget = params.get('redirect') ? decodeURIComponent(params.get('redirect')) : '';
            if (window.location.pathname.includes('login') || window.location.pathname.endsWith('login.html')) {
                setTimeout(() => {
                    window.location.href = (redirectTarget && !redirectTarget.includes('login')) ? redirectTarget : '/index.html';
                }, 300);
            } else if (redirectTarget && !redirectTarget.includes('login') && redirectTarget !== window.location.href) {
                setTimeout(() => {
                    window.location.href = redirectTarget;
                }, 300);
            } else {
                if (window.studyUI && typeof window.studyUI.showToast === 'function') {
                    window.studyUI.showToast('✅ Đã đồng bộ tài khoản và bài học từ MHEnt Cloud!', 'success');
                }
            }
        }
    } catch (e) {
        console.error('[Study Auth] Lỗi xử lý Deep Link:', e);
    }
};

// Kiểm tra Deep Link đang chờ xử lý
if (window.__pendingDeepLink) {
    const pending = window.__pendingDeepLink;
    window.__pendingDeepLink = null;
    window.handleMHEntDeepLink(pending);
}

// Chạy tự động khi DOM sẵn sàng
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initNavbarAuth);
} else {
    initNavbarAuth();
}
