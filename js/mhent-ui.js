// ==========================================
// 🚀 MHEnt. UI Library - Core Alerts & Popups (V1.3 - Smooth Transitions)
// ==========================================

const svgSuccess = `<svg viewBox="0 0 24 24" width="50" height="50" stroke="#10b981" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>`;
const svgError = `<svg viewBox="0 0 24 24" width="50" height="50" stroke="#ef4444" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>`;
const svgWarning = `<svg viewBox="0 0 24 24" width="50" height="50" stroke="#f59e0b" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>`;

// ==========================================
// 1. POPUP THÔNG THƯỜNG
// ==========================================
window.showPopup = function (message, isError = false) {
    removeExistingOverlays();
    const overlay = document.createElement('div');
    overlay.className = 'mhent-ui-overlay'; // Bỏ chữ 'show' ở đây
    overlay.id = 'mhent-active-popup';
    overlay.innerHTML = `
        <div class="mhent-ui-box ${isError ? 'error' : 'success'}">
            <div class="mhent-ui-icon">${isError ? svgError : svgSuccess}</div>
            <h3 class="mhent-ui-title">${isError ? "Ối, Lỗi Rùi!" : "Thành Công!"}</h3>
            <p class="mhent-ui-msg">${message}</p>
            <button class="mhent-ui-btn-primary" onclick="closePopup()">Tuyệt vời</button>
        </div>
    `;
    document.body.appendChild(overlay);

    // Dùng setTimeout cực ngắn để ép trình duyệt render class .show sau khi tạo DOM => Kích hoạt transition
    setTimeout(() => { overlay.classList.add('show'); }, 10);

    if (isError) {
        setTimeout(() => { closePopup(); }, 3000);
    }
};

// ==========================================
// 2. POPUP XÁC NHẬN (CONFIRM)
// ==========================================
window.showConfirmPopup = function (title, message, onConfirm, onCancel) {
    removeExistingOverlays();
    const overlay = document.createElement('div');
    overlay.className = 'mhent-ui-overlay';
    overlay.id = 'mhent-active-confirm';
    overlay.innerHTML = `
        <div class="mhent-ui-box warning">
            <div class="mhent-ui-icon">${svgWarning}</div>
            <h3 class="mhent-ui-title">${title}</h3>
            <p class="mhent-ui-msg">${message}</p>
            <div class="mhent-ui-actions">
                <button class="mhent-ui-btn-outline" id="mhent-cancel">Hủy bỏ</button>
                <button class="mhent-ui-btn-primary" id="mhent-accept">Xác nhận</button>
            </div>
        </div>
    `;
    document.body.appendChild(overlay);
    setTimeout(() => { overlay.classList.add('show'); }, 10);

    document.getElementById('mhent-cancel').onclick = () => {
        closeConfirmPopup();
        if (typeof onCancel === 'function') onCancel();
    };
    document.getElementById('mhent-accept').onclick = () => {
        closeConfirmPopup();
        if (typeof onConfirm === 'function') onConfirm();
    };
};

// ==========================================
// 🚀 TIỆN ÍCH DIALOG ASYNC / PROMISE CHUẨN UI
// ==========================================
window.mhentConfirm = function (titleOrMsg, msg) {
    return new Promise((resolve) => {
        const title = msg ? titleOrMsg : 'Xác nhận';
        const content = msg ? msg : titleOrMsg;
        window.showConfirmPopup(title, content, () => resolve(true), () => resolve(false));
    });
};

window.mhentPrompt = function (title, placeholder = '', defaultVal = '') {
    return new Promise((resolve) => {
        window.showInputPopup(
            title,
            placeholder,
            'Xác nhận',
            (val) => resolve(val),
            () => resolve(null)
        );
        const inputField = document.getElementById('mhent-custom-input');
        if (inputField && defaultVal) {
            inputField.value = defaultVal;
            inputField.select();
        }
    });
};

// ==========================================
// 🚀 GHI ĐÈ TOÀN CỤC WINDOW.ALERT & WINDOW.PROMPT BẰNG MHENT POPUP
// ==========================================
if (typeof window !== 'undefined') {
    const _nativeAlert = window.alert;
    window.alert = function (msg) {
        const text = String(msg !== undefined ? msg : '');
        const isErr = /lỗi|error|thất bại|không thể|sai|chưa chọn|ít nhất|vui lòng/i.test(text);
        if (typeof window.showPopup === 'function') {
            window.showPopup(text, isErr);
        } else if (typeof window.showToast === 'function') {
            window.showToast(isErr ? 'Lỗi' : 'Thông báo', text, isErr ? 'error' : 'info');
        } else {
            _nativeAlert(text);
        }
    };

    if (typeof window.confirm === 'function') {
        const _nativeConfirm = window.confirm;
        window.confirm = function (message) {
            console.warn('[MHEnt UI] Trình duyệt đang gọi confirm() nguyên bản đồng bộ. Vui lòng sử dụng window.mhentConfirm hoặc window.showConfirmPopup thay thế.');
            if (typeof window.showToast === 'function') {
                window.showToast('Xác nhận thao tác', message || '', 'info');
            }
            return true;
        };
    }

    if (typeof window.prompt === 'function') {
        window.prompt = function (message, defaultVal) {
            console.warn('[MHEnt UI] Trình duyệt đang gọi prompt() nguyên bản. Vui lòng dùng window.mhentPrompt hoặc window.showInputPopup thay thế.');
            if (typeof window.showInputPopup === 'function') {
                window.showInputPopup('Nhập thông tin', message || '', 'Xác nhận', () => { });
            }
            return defaultVal || null;
        };
    }
}

// ==========================================
// HÀM TẮT POPUP CÓ ANIMATION OUT
// ==========================================
window.closePopup = function () {
    const popup = document.getElementById('mhent-active-popup');
    if (popup) {
        popup.classList.remove('show');
        popup.classList.add('out');
        setTimeout(() => popup.remove(), 400); // Chờ animation FadeOut (400ms)
    }
};

window.closeConfirmPopup = function () {
    const confirm = document.getElementById('mhent-active-confirm');
    if (confirm) {
        confirm.classList.remove('show');
        confirm.classList.add('out');
        setTimeout(() => confirm.remove(), 400);
    }
};

function removeExistingOverlays() {
    const existing = document.querySelectorAll('.mhent-ui-overlay');
    existing.forEach(el => el.remove());
}

// ==========================================
// 3. TOAST THÔNG BÁO GÓC MÀN HÌNH
// ==========================================
window.showToast = function (title, message, type = 'success') {
    let container = document.getElementById('mhent-toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'mhent-toast-container';
        document.body.appendChild(container);
    }
    const toast = document.createElement('div');
    toast.className = `mhent-toast ${type}`;
    let icon = type === 'error' ? svgError : (type === 'info' ? svgWarning : svgSuccess);

    toast.innerHTML = `
        <div class="mhent-toast-icon">${icon}</div>
        <div class="mhent-toast-content">
            <div class="mhent-toast-title">${title}</div>
            <div class="mhent-toast-desc">${message}</div>
        </div>
    `;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.animation = 'toastFadeOut 0.4s forwards cubic-bezier(0.175, 0.885, 0.32, 1.275)';
        setTimeout(() => toast.remove(), 400);
    }, 3000);
};

// ==========================================
// CÁC HÀM TIỆN ÍCH (Giữ nguyên)
// ==========================================
function initializeBackToTopButton() {
    return; // Disabled in modern app shell to avoid bottom strip overlay
}

window.openMHEntProfile = function () {
    const ssoUrl = 'https://accounts.mhentuniverse.com/profile';
    const isDesktop = Boolean(window.MHEntDesktop && window.MHEntDesktop.isDesktop);
    const isNativeApp = Boolean(window.AndroidAuth) || Boolean(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
    if (isDesktop && window.MHEntDesktop && window.MHEntDesktop.openExternal) {
        window.MHEntDesktop.openExternal(ssoUrl);
    } else if (isNativeApp && window.AndroidAuth && window.AndroidAuth.openExternalUrl) {
        window.AndroidAuth.openExternalUrl(ssoUrl);
    } else {
        window.location.href = ssoUrl;
    }
};

window.openMHEntLogin = function (redirectUrl = null) {
    const currentPath = redirectUrl || `${window.location.pathname}${window.location.search}${window.location.hash}`;
    const targetRedirect = currentPath.startsWith('http') ? currentPath : (window.location.origin + currentPath);
    const isDesktop = Boolean(window.MHEntDesktop && window.MHEntDesktop.isDesktop);
    const isNativeApp = Boolean(window.AndroidAuth) || Boolean(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
    const platform = isDesktop ? 'desktop' : (isNativeApp ? 'app' : 'web');
    const ssoUrl = `https://accounts.mhentuniverse.com/login?source=mhentstudy&platform=${platform}&prompt=select_account&redirect=${encodeURIComponent(targetRedirect)}`;

    if (isDesktop && window.MHEntDesktop && window.MHEntDesktop.openExternal) {
        window.MHEntDesktop.openExternal(ssoUrl);
    } else if (isNativeApp && window.AndroidAuth && window.AndroidAuth.openExternalUrl) {
        window.AndroidAuth.openExternalUrl(ssoUrl);
    } else {
        window.location.href = ssoUrl;
    }
};

window.buildLoginRedirectUrl = function (defaultPath = null) {
    const currentPath = defaultPath || `${window.location.pathname}${window.location.search}${window.location.hash}`;
    const targetRedirect = currentPath.startsWith('http') ? currentPath : (window.location.origin + currentPath);
    return `https://accounts.mhentuniverse.com/login?source=mhentstudy&redirect=${encodeURIComponent(targetRedirect)}`;
};

window.redirectToLogin = function (defaultPath = null) {
    window.openMHEntLogin(defaultPath);
};

function initializeLoginRedirectButtons() {
    const loginSelectors = ['#btn-login', '.btn-login', '.btn-auth'];
    document.addEventListener('click', (event) => {
        const target = event.target.closest ? event.target.closest(loginSelectors.join(',')) : null;
        if (!target || target.getAttribute('onclick') || target.closest('.dropdown-menu')) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        window.openMHEntLogin();
    }, true);
}

document.addEventListener('DOMContentLoaded', () => {
    initializeBackToTopButton();
    initializeLoginRedirectButtons();
});

// ==========================================
// 4. HIỆU ỨNG GÕ CHỮ (TYPING POPUP)
// ==========================================
window.showTypingPopup = function (message = "Đang xử lý...") {
    if (document.getElementById('mhent-typing-overlay')) return;
    const overlay = document.createElement('div');
    overlay.id = 'mhent-typing-overlay';
    overlay.innerHTML = `
        <div class="mhent-typing-box">
            <div class="mhent-typing-indicator"><span></span><span></span><span></span></div>
            <div class="mhent-typing-text">${message}</div>
        </div>
    `;
    document.body.appendChild(overlay);
    setTimeout(() => { overlay.classList.add('show'); }, 10);
};

window.hideTypingPopup = function () {
    const overlay = document.getElementById('mhent-typing-overlay');
    if (overlay) {
        overlay.classList.remove('show');
        setTimeout(() => overlay.remove(), 300);
    }
};

// ==========================================
// 5. HIỆU ỨNG POPUP NHẬP LIỆU (INPUT DIALOG)
// ==========================================
window.showInputPopup = function (title, placeholder, confirmText, callback, onCancel) {
    if (document.getElementById('mhent-input-overlay')) return;
    const overlay = document.createElement('div');
    overlay.id = 'mhent-input-overlay';
    overlay.innerHTML = `
        <div class="mhent-input-box">
            <div class="mhent-input-title">${title}</div>
            <input type="text" id="mhent-custom-input" class="mhent-input-field" placeholder="${placeholder || ''}" autocomplete="off">
            <div class="mhent-input-actions">
                <button class="mhent-btn-cancel" id="mhent-btn-cancel-input">Hủy</button>
                <button class="mhent-btn-confirm" id="mhent-btn-confirm-input">${confirmText || 'Xác nhận'}</button>
            </div>
        </div>
    `;
    document.body.appendChild(overlay);
    setTimeout(() => { overlay.classList.add('show'); }, 10);

    const inputField = document.getElementById('mhent-custom-input');
    if (inputField) inputField.focus();

    const doCancel = () => {
        window.closeInputPopup();
        if (typeof onCancel === 'function') onCancel();
    };

    overlay.onclick = (e) => {
        if (e.target === overlay) doCancel();
    };

    const cancelBtn = document.getElementById('mhent-btn-cancel-input');
    if (cancelBtn) cancelBtn.onclick = doCancel;

    if (inputField) {
        inputField.addEventListener('keydown', function (e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                document.getElementById('mhent-btn-confirm-input')?.click();
            } else if (e.key === 'Escape') {
                e.preventDefault();
                doCancel();
            }
        });
    }

    document.getElementById('mhent-btn-confirm-input').addEventListener('click', () => {
        const val = inputField ? inputField.value.trim() : '';
        window.closeInputPopup();
        if (callback) callback(val);
    });
};

window.closeInputPopup = function () {
    const overlay = document.getElementById('mhent-input-overlay');
    if (overlay) {
        overlay.classList.remove('show');
        setTimeout(() => overlay.remove(), 300);
    }
};

// ==========================================================================
// 🚀 HỆ THỐNG MENU ĐÁY & SIDE DRAWER SIÊU LINH HOẠT (V5.2 - PRO MAX)
// ==========================================================================

// 1. TỪ ĐIỂN CẤU HÌNH ĐA VŨ TRỤ CHUẨN XÁC
const MHENT_UNIVERSES = {
    cinema: {
        name: 'Cinema', path: '/cinema', color: '#ff85a2', roleKey: 'cinema',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="2" y="7" width="20" height="15" rx="2" ry="2"></rect><polyline points="17 2 12 7 7 2"></polyline></svg>',
        personalMenu: [
            { title: 'Thư viện phim đã lưu', url: '/cinema/library', icon: 'fa-bookmark', color: '#ff85a2' },
            { title: 'Thông báo phim mới', url: '/cinema/notification', icon: 'fa-bell', color: '#ff85a2', badge: 'NEW' }
        ],
        studioUrl: '/cinema/studio', adminUrl: '/cinema/admin',
        adminLabel: 'Admin Cinema', studioLabel: 'Studio Cinema',
        openCreation: false
    },
    arena: {
        name: 'Arena', path: '/arena', color: '#ff9a55', roleKey: 'arena',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="2" y="6" width="20" height="12" rx="2" ry="2"></rect><line x1="6" y1="12" x2="10" y2="12"></line><line x1="8" y1="10" x2="8" y2="14"></line><line x1="15" y1="13" x2="15.01" y2="13"></line><line x1="18" y1="11" x2="18.01" y2="11"></line></svg>',
        personalMenu: [], studioUrl: '/arena/studio', adminUrl: '/arena/admin',
        adminLabel: 'Admin Arena', studioLabel: 'Studio Arena',
        openCreation: false
    },
    teach: {
        name: 'Edu', path: '/teach', color: '#0ea5e9', roleKey: 'teacher',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M22 10v6M2 10l10-5 10 5-10 5z"></path><path d="M6 12v5c3 3 9 3 12 0v-5"></path></svg>',
        personalMenu: [], studioUrl: '/teach/admin', adminUrl: '/teach/admin',
        adminLabel: 'Admin Edu', studioLabel: 'Admin Edu',
        openCreation: false
    },
    manga: { name: 'Manga', path: '#', color: '#ec4899', roleKey: 'manga', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>', personalMenu: [], openCreation: false },
    game: {
        name: 'Game', path: '/game', color: '#10b981', roleKey: 'game',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><circle cx="15.5" cy="15.5" r="1.5"></circle><circle cx="15.5" cy="8.5" r="1.5"></circle><circle cx="8.5" cy="15.5" r="1.5"></circle><circle cx="12" cy="12" r="1.5"></circle></svg>',
        personalMenu: [],
        // 👉 NÂNG CẤP: Dùng mảng adminMenus để chứa không giới hạn các trạm chỉ huy sub-sub-folder:
        adminMenus: [
            { title: 'Admin Cờ Vua', url: '/game/chess/admin', icon: 'fa-chess', roleKey: 'chess' },
            { title: 'Admin Cờ Tướng', url: '/game/xiangqi/admin', icon: 'fa-chess-knight', roleKey: 'xiangqi' }
            // Sau này làm Caro hay Uno, cậu chỉ cần thêm 1 dòng vào đây là xong!
        ],
        openCreation: false
    },
    music: { name: 'Music', path: '#', color: '#8b5cf6', roleKey: 'music', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg>', personalMenu: [] },
    novel: { name: 'Novel', path: '#', color: '#f43f5e', roleKey: 'novel', icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path></svg>', personalMenu: [] }
};

// 2. HÀM MỞ MENU TRƯỢT NGANG (SIDE DRAWER V6.8 - PERFECT ROOT RBAC & AUTO SYNC)
window.openSideDrawer = function () {
    let oldDrawer = document.getElementById('mhent-side-drawer-overlay');
    if (oldDrawer) oldDrawer.remove();

    // [1] LẤY DỮ LIỆU TỪ BỘ NHỚ CACHE ĐA VŨ TRỤ (localStorage)
    let cachedProfileStr = localStorage.getItem('mhent_user_profile') || '{}';
    let cachedProfile = {};
    try { cachedProfile = JSON.parse(cachedProfileStr); } catch (e) { cachedProfile = {}; }

    // 👉 CHÌA KHÓA VÀNG: Đưa hết về chữ thường để chống lỗi phân biệt Hoa/Thường (Admin, Root Admin -> admin, root)
    let userRole = (cachedProfile.role || localStorage.getItem('mhent_user_role') || '').toLowerCase();
    let currentPath = window.location.pathname;

    // [2] QUÉT THỰC TẾ TRÊN DOM
    let loginBtn = document.getElementById('btn-login');
    let profileEl = document.getElementById('user-profile');
    let nameEl = document.getElementById('user-name') || document.getElementById('creator-name-title');
    let avtEl = document.getElementById('user-avatar');

    let isLoginBtnVisible = loginBtn && (window.getComputedStyle(loginBtn).display !== 'none' || loginBtn.style.display === 'block' || loginBtn.style.display === 'inline-block' || loginBtn.style.display === 'flex');
    let isProfileVisible = profileEl && window.getComputedStyle(profileEl).display !== 'none';

    let isProtectedPage = currentPath.includes('/admin') || currentPath.includes('/studio');
    let hasValidMemory = (cachedProfile.email !== undefined && cachedProfile.email !== "") ||
        (userRole !== '' && userRole !== 'guest' && userRole !== 'null');

    let isLoggedOut = true;
    if (isLoginBtnVisible && !isProtectedPage) {
        isLoggedOut = true;
        if (userRole !== 'guest') localStorage.setItem('mhent_user_role', 'guest');
    } else if (isProtectedPage || isProfileVisible || hasValidMemory || (nameEl && nameEl.innerText !== "Đang tải..." && nameEl.innerText.trim() !== "")) {
        isLoggedOut = false;
    }

    // [3] XÁC ĐỊNH VŨ TRỤ HIỆN TẠI VÀ TÊN NHÓM (TEAM NAME)
    let activeUniKey = Object.keys(MHENT_UNIVERSES).find(key => {
        let p = MHENT_UNIVERSES[key].path;
        return p !== '#' && p !== '' && currentPath.includes(p);
    });
    let currentUni = activeUniKey ? MHENT_UNIVERSES[activeUniKey] : null;
    let isAtRoot = (!currentUni || currentPath === '/' || currentPath.endsWith('index.html') || currentPath.endsWith('mhentuniverse.vercel.app/'));

    let userName = "Khách thăm quan";
    let userAvt = "/assets/avt-web.jpg";
    let userBadge = "✨ Vui lòng đăng nhập";
    let activeTeamName = "";
    let teamBadgeHTML = "";

    // 👉 QUÉT QUYÈN ROOT ADMIN SIÊU NHẠY (Nhận diện mọi từ khóa: admin, root, boss, chủ tịch)
    let isRootAdmin = currentPath.includes('/admin') ||
        userRole.includes('admin') ||
        userRole.includes('root') ||
        userRole.includes('chủ tịch') ||
        userRole.includes('boss') ||
        (window.currentUserRole && window.currentUserRole.toLowerCase().includes('admin'));

    // KHI ĐÃ ĐĂNG NHẬP -> XỬ LÝ QUYỀN LỰC VÀ NHÓM DỊCH ĐA VŨ TRỤ:
    if (!isLoggedOut) {
        if (currentPath.includes('/cinema')) {
            activeTeamName = cachedProfile.teamCinema || cachedProfile.teamName || (document.getElementById('team-name')?.innerText !== "Đang tải..." ? document.getElementById('team-name')?.innerText : "");
        } else if (currentPath.includes('/arena')) {
            activeTeamName = cachedProfile.teamArena || cachedProfile.teamName || "";
        } else if (currentPath.includes('/teach')) {
            activeTeamName = cachedProfile.teamEdu || cachedProfile.teamTeach || cachedProfile.teamName || "";
        } else if (currentPath.includes('/manga')) {
            activeTeamName = cachedProfile.teamManga || cachedProfile.teamName || "";
        } else if (currentPath.includes('/novel')) {
            activeTeamName = cachedProfile.teamNovel || cachedProfile.teamName || "";
        } else if (currentPath.includes('/music')) {
            activeTeamName = cachedProfile.teamMusic || cachedProfile.teamName || "";
        } else {
            activeTeamName = cachedProfile.teamName || cachedProfile.teamCinema || cachedProfile.teamArena || "";
        }

        if (nameEl && nameEl.innerText !== "Đang tải..." && nameEl.innerText.trim() !== "") {
            userName = nameEl.innerText.trim();
        } else if (cachedProfile.displayName && cachedProfile.displayName !== "") {
            userName = cachedProfile.displayName;
        } else if (cachedProfile.email && cachedProfile.email !== "") {
            userName = cachedProfile.email.split('@')[0];
        } else {
            userName = isRootAdmin ? "Giám đốc" : "Creator MHEnt";
        }

        if (avtEl && avtEl.getAttribute('src') && avtEl.getAttribute('src').trim() !== "" && !avtEl.src.includes('index.html')) {
            userAvt = avtEl.src;
        } else if (cachedProfile.photoURL && cachedProfile.photoURL !== "/assets/avt-web.jpg") {
            userAvt = cachedProfile.photoURL;
        }

        if (isRootAdmin) {
            userBadge = '👑 ADMIN';
        } else if (userRole.includes('cinema') || userRole.includes('arena') || userRole.includes('teacher') || userRole.includes('creator') || userRole.includes('studio') || isProtectedPage) {
            userBadge = `🎬 Creator ${currentUni ? currentUni.name : 'MHEnt'}`;
        } else {
            userBadge = '✨ Thành viên MHEnt';
        }

        if (activeTeamName && activeTeamName.trim() !== "" && activeTeamName !== "Đang tải...") {
            let badgeColor = currentUni ? currentUni.color : '#ff85a2';
            teamBadgeHTML = `
                <div class="drawer-team-badge" style="background: ${badgeColor}22; color: ${badgeColor}; border: 1px solid ${badgeColor}55; font-weight: 900; font-size: 12.5px; padding: 4px 14px; border-radius: 20px; display: inline-flex; align-items: center; gap: 6px; margin: 6px 0 2px 0; box-shadow: 0 2px 8px rgba(0,0,0,0.05);">
                    <i class="fa-solid fa-people-group"></i> Nhóm: ${activeTeamName}
                </div>
            `;
        }
    }

    let isDark = document.body.classList.contains('dark-mode');
    let overlay = document.createElement('div');
    overlay.className = 'mhent-drawer-overlay';
    overlay.id = 'mhent-side-drawer-overlay';
    overlay.onclick = function (e) { if (e.target === overlay) window.closeSideDrawer(); };

    // [4] XÂY DỰNG DANH SÁCH MENU:
    let menuHTML = '';

    if (!isLoggedOut) {
        menuHTML += `
            <a onclick="if(window.openMHEntProfile) window.openMHEntProfile(); else window.location.href='https://accounts.mhentuniverse.com/profile'; closeSideDrawer();" class="drawer-item">
                <div class="drawer-item-left"><i class="fa-solid fa-user"></i> <span>Hồ sơ & Tài khoản</span></div>
                <i class="fa-solid fa-chevron-right" style="font-size: 14px; color: var(--text-muted);"></i>
            </a>
        `;

        if (currentUni && currentUni.personalMenu) {
            currentUni.personalMenu.forEach(item => {
                let badgeHTML = item.badge ? `<span style="font-size: 10px; background: ${item.color}; color: white; padding: 2px 8px; border-radius: 10px; font-weight: 900; margin-left: auto; margin-right: 10px;">${item.badge}</span>` : '';
                menuHTML += `
                    <a onclick="window.location.href='${item.url}'; closeSideDrawer();" class="drawer-item">
                        <div class="drawer-item-left"><i class="fa-solid ${item.icon}" style="color: ${item.color};"></i> <span>${item.title}</span></div>
                        ${badgeHTML}
                        <i class="fa-solid fa-chevron-right" style="font-size: 14px; color: var(--text-muted);"></i>
                    </a>
                `;
            });
        }

        menuHTML += `
            <div class="drawer-item" onclick="toggleDarkMode(); document.getElementById('drawer-dark-switch').checked = document.body.classList.contains('dark-mode');">
                <div class="drawer-item-left"><i class="fa-solid fa-moon"></i> <span>Chế độ tối (Dark Mode)</span></div>
                <input type="checkbox" id="drawer-dark-switch" ${isDark ? 'checked' : ''} style="width: 18px; height: 18px; accent-color: var(--theme-accent, #ff85a2); pointer-events: none;">
            </div>
        `;

        // (4) ⚡ KHU VỰC QUẢN TRỊ & STUDIO (STUDIO BẢN ĐỊA -> ADMIN BẢN ĐỊA -> ROOT ADMIN CUỐI CÙNG)
        let studioButtonsHTML = '';
        let localAdminButtonsHTML = '';
        let rootAdminButtonHTML = '';

        let isRootAdmin = currentPath.includes('/admin') ||
            userRole.includes('admin') ||
            userRole.includes('root') ||
            userRole.includes('chủ tịch') ||
            userRole.includes('boss') ||
            (window.currentUserRole && window.currentUserRole.toLowerCase().includes('admin'));

        // 1. QUÉT NÚT BẢN ĐỊA (Chỉ vẽ của Phân khu đang đứng)
        Object.keys(MHENT_UNIVERSES).forEach(key => {
            let uni = MHENT_UNIVERSES[key];
            let isCurrentUni = (currentUni && currentUni === uni);

            if (isCurrentUni) {
                // Vẽ nút Studio của phân khu
                if (uni.studioUrl) {
                    let hasUniRole = userRole.includes(key) || (uni.roleKey && userRole.includes(uni.roleKey));
                    let hasGeneralStudioRole = userRole.includes('studio') || userRole.includes('creator') || userRole.includes('uploader') || userRole.includes('teacher');

                    if (isRootAdmin || hasUniRole || hasGeneralStudioRole || uni.openCreation === true) {
                        let badgeText = uni.openCreation ? "FREE" : "CREATOR";
                        let badgeBg = uni.openCreation ? "#10b98122" : `${uni.color}22`;
                        let badgeColor = uni.openCreation ? "#10b981" : uni.color;

                        studioButtonsHTML += `
                            <a onclick="window.location.href='${uni.studioUrl}'; closeSideDrawer();" class="drawer-item" style="color: ${uni.color};">
                                <div class="drawer-item-left"><i class="fa-solid fa-wand-magic-sparkles" style="color: ${uni.color};"></i> <span>${uni.studioLabel || ('Studio ' + uni.name)}</span></div>
                                <span style="font-size: 10px; background: ${badgeBg}; color: ${badgeColor}; padding: 2px 8px; border-radius: 10px; font-weight: 900;">${badgeText}</span>
                            </a>
                        `;
                    }
                }

                // Vẽ nút Admin riêng của phân khu (Khác /admin tối cao)
                let canAccessUniAdmin = isRootAdmin || userRole.includes('admin_' + key) || (uni.roleKey && userRole.includes('admin_' + uni.roleKey)) || userRole.includes('game');

                // 👉 TRƯỜNG HỢP 1: Nếu phân khu có nhiều Sub-Admin (Mảng adminMenus như Vũ trụ Game)
                if (Array.isArray(uni.adminMenus)) {
                    uni.adminMenus.forEach(subAdmin => {
                        // Kiểm tra quyền: Chủ tịch hoặc có quyền chung của Vũ trụ Game, HOẶC có quyền riêng của từng môn (ví dụ: role 'chess')
                        let canAccessSub = canAccessUniAdmin || (subAdmin.roleKey && (userRole.includes(subAdmin.roleKey) || userRole.includes('admin_' + subAdmin.roleKey)));

                        if (canAccessSub) {
                            localAdminButtonsHTML += `
                                <a onclick="window.location.href='${subAdmin.url}'; closeSideDrawer();" class="drawer-item" style="color: #3b82f6;">
                                    <div class="drawer-item-left"><i class="fa-solid ${subAdmin.icon || 'fa-shield-halved'}" style="color: #3b82f6;"></i> <span>${subAdmin.title}</span></div>
                                    <span style="font-size: 10px; background: rgba(59,130,246,0.2); color: #3b82f6; padding: 2px 8px; border-radius: 10px; font-weight: 900;">ADMIN</span>
                                </a>
                            `;
                        }
                    });
                }
                // 👉 TRƯỜNG HỢP 2: Nếu chỉ có 1 Admin duy nhất dạng chuỗi (Như Cinema, Arena, Edu)
                else if (uni.adminUrl && uni.adminUrl !== '/admin') {
                    if (canAccessUniAdmin) {
                        localAdminButtonsHTML += `
                            <a onclick="window.location.href='${uni.adminUrl}'; closeSideDrawer();" class="drawer-item" style="color: #3b82f6;">
                                <div class="drawer-item-left"><i class="fa-solid fa-shield-halved" style="color: #3b82f6;"></i> <span>${uni.adminLabel || ('Admin ' + uni.name)}</span></div>
                                <span style="font-size: 10px; background: rgba(59,130,246,0.2); color: #3b82f6; padding: 2px 8px; border-radius: 10px; font-weight: 900;">ADMIN</span>
                            </a>
                        `;
                    }
                }
            }
        });

        // 2. NÚT ROOT ADMIN: Đặt ở vị trí cuối cùng trong danh sách Quản trị!
        if (isRootAdmin) {
            rootAdminButtonHTML = `
                <a onclick="window.location.href='/admin'; closeSideDrawer();" class="drawer-item" style="color: #10b981;">
                    <div class="drawer-item-left"><i class="fa-solid fa-user-shield" style="color: #10b981;"></i> <span>Admin Hệ Thống</span></div>
                    <span style="font-size: 10px; background: rgba(16,185,129,0.2); color: #10b981; padding: 2px 8px; border-radius: 10px; font-weight: 900;">ROOT</span>
                </a>
            `;
        }

        // TỔNG HỢP THEO THỨ TỰ CHUẨN: Studio Bản Địa ➔ Admin Bản Địa ➔ Admin Hệ Thống Tối Cao
        if (studioButtonsHTML || localAdminButtonsHTML) {
            menuHTML += `<div style="font-size: 11px; font-weight: 900; color: var(--text-muted); text-transform: uppercase; margin: 15px 0 5px 10px; letter-spacing: 1px;">Khu Vực Sáng Tạo & Quản Trị</div>`;
            menuHTML += studioButtonsHTML + localAdminButtonsHTML;
        }
        if (rootAdminButtonHTML) {
            menuHTML += `<div style="font-size: 11px; font-weight: 900; color: var(--text-muted); text-transform: uppercase; margin: 15px 0 5px 10px; letter-spacing: 1px;">Khu Vực Điều Hành</div>`;
            menuHTML += rootAdminButtonHTML;
        }

        menuHTML += `
            <div style="height: 1px; background: var(--border-color); margin: 10px 5px;"></div>
            <a onclick="window.openNavCustomizer(); closeSideDrawer();" class="drawer-item">
                <div class="drawer-item-left"><i class="fa-solid fa-sliders"></i> <span>Tùy chỉnh Menu đáy</span></div>
                <i class="fa-solid fa-chevron-right" style="font-size: 14px; color: var(--text-muted);"></i>
            </a>

            <a onclick="if(window.openMHEntProfile) window.openMHEntProfile(); else window.location.href='https://accounts.mhentuniverse.com/profile'; closeSideDrawer();" class="drawer-item">
                <div class="drawer-item-left"><i class="fa-solid fa-gear"></i> <span>Cài đặt bảo mật (MHEnt ID)</span></div>
                <i class="fa-solid fa-chevron-right" style="font-size: 14px; color: var(--text-muted);"></i>
            </a>
        `;
    } else {
        menuHTML = `
            <div class="drawer-item" onclick="toggleDarkMode(); document.getElementById('drawer-dark-switch').checked = document.body.classList.contains('dark-mode');">
                <div class="drawer-item-left"><i class="fa-solid fa-moon"></i> <span>Chế độ tối (Dark Mode)</span></div>
                <input type="checkbox" id="drawer-dark-switch" ${isDark ? 'checked' : ''} style="width: 18px; height: 18px; accent-color: var(--theme-accent, #ff85a2); pointer-events: none;">
            </div>

            <a onclick="window.openNavCustomizer(); closeSideDrawer();" class="drawer-item">
                <div class="drawer-item-left"><i class="fa-solid fa-sliders"></i> <span>Tùy chỉnh Menu đáy</span></div>
                <i class="fa-solid fa-chevron-right" style="font-size: 14px; color: var(--text-muted);"></i>
            </a>

            <a onclick="window.location.href='/about'; closeSideDrawer();" class="drawer-item">
                <div class="drawer-item-left"><i class="fa-solid fa-circle-info"></i> <span>Về MHEnt. Universe</span></div>
                <i class="fa-solid fa-chevron-right" style="font-size: 14px; color: var(--text-muted);"></i>
            </a>
        `;
    }

    let footerHTML = !isLoggedOut ? `
        <button class="drawer-btn-logout" onclick="closeSideDrawer(); localStorage.setItem('mhent_user_role', 'guest'); localStorage.removeItem('mhent_user_profile'); window.currentUserEmail = ''; let btn = document.getElementById('btn-logout'); if(btn) btn.click(); else window.location.href='/';">
            <i class="fa-solid fa-right-from-bracket"></i> Đăng xuất tài khoản
        </button>
    ` : `
        <button class="drawer-btn-logout" style="background: var(--theme-accent, #ff85a2); color: white; border-color: transparent; box-shadow: 0 4px 15px rgba(255,133,162,0.3);" onclick="closeSideDrawer(); if(window.openMHEntLogin) window.openMHEntLogin(); else if(window.redirectToLogin) window.redirectToLogin(); else window.location.href='https://accounts.mhentuniverse.com/login';">
            <i class="fa-solid fa-right-to-bracket"></i> Đăng nhập / Đăng ký
        </button>
    `;

    overlay.innerHTML = `
        <div class="mhent-side-drawer">
            <div class="drawer-header" style="cursor: pointer;" onclick="if(window.openMHEntProfile) window.openMHEntProfile(); else window.location.href='https://accounts.mhentuniverse.com/profile';" title="Mở trang quản lý MHEnt ID">
                <button class="drawer-close-btn" onclick="event.stopPropagation(); closeSideDrawer();">&times;</button>
                <img src="${userAvt}" alt="Avatar" class="drawer-avt" onerror="this.src='/assets/avt-web.jpg'">
                <div class="drawer-name" style="margin-bottom: 2px;">${userName}</div>
                ${teamBadgeHTML}
                <div class="drawer-email" style="margin-top: 4px;">${userBadge}</div>
            </div>

            <div class="drawer-menu-list">
                ${menuHTML}
            </div>

            <div class="drawer-footer">
                ${footerHTML}
            </div>
        </div>
    `;

    document.body.appendChild(overlay);
    setTimeout(() => overlay.classList.add('show'), 10);
};

// ==========================================================================
// ⚡ RADAR TỰ ĐỘNG ĐỒNG BỘ FIRESTORE TRÊN MỌI TRANG (NEVER FORGET ROLE AGAIN!)
// ==========================================================================
window.addEventListener('DOMContentLoaded', () => {
    setTimeout(async () => {
        try {
            const { getAuth, onAuthStateChanged } = await import("https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js");
            const { getFirestore, doc, getDoc } = await import("https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js");
            const { getApps } = await import("https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js");

            if (getApps().length > 0) {
                const auth = getAuth();
                const db = getFirestore();
                onAuthStateChanged(auth, async (user) => {
                    if (user) {
                        try {
                            const userSnap = await getDoc(doc(db, "users", user.uid));
                            if (userSnap.exists()) {
                                const uData = userSnap.data();
                                localStorage.setItem('mhent_user_role', uData.role || 'user');
                                localStorage.setItem('mhent_user_profile', JSON.stringify({
                                    uid: user.uid,
                                    email: user.email,
                                    displayName: user.displayName || user.email.split('@')[0],
                                    photoURL: user.photoURL || "/assets/avt-web.jpg",
                                    role: uData.role || 'user',
                                    teamCinema: uData.teamCinema || uData.teamName || '',
                                    teamArena: uData.teamArena || uData.teamName || '',
                                    teamManga: uData.teamManga || uData.teamName || '',
                                    teamMusic: uData.teamMusic || uData.teamName || '',
                                    teamNovel: uData.teamNovel || uData.teamName || '',
                                    teamEdu: uData.teamEdu || uData.teamTeach || uData.teamName || ''
                                }));
                            }
                        } catch (e) { }
                    }
                });
            }
        } catch (e) { }
    }, 500);
});

// 3. HÀM ĐÓNG MENU TRƯỢT NGANG
window.closeSideDrawer = function () {
    let overlay = document.getElementById('mhent-side-drawer-overlay');
    if (overlay) {
        overlay.classList.remove('show');
        setTimeout(() => overlay.remove(), 350);
    }
};

// 4. HÀM MỞ MENU TRƯỢT BÊN TRÁI CHO ADMIN / STUDIO
window.toggleAdminLeftDrawer = function () {
    let sidebar = document.querySelector('.admin-sidebar');
    if (!sidebar) return;

    let overlay = document.getElementById('admin-left-overlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'admin-left-overlay';
        overlay.className = 'mhent-drawer-overlay';
        overlay.onclick = function () { window.toggleAdminLeftDrawer(); };
        document.body.appendChild(overlay);
    }

    if (sidebar.classList.contains('show-mobile')) {
        sidebar.classList.remove('show-mobile');
        overlay.classList.remove('show');
        setTimeout(() => overlay.style.display = 'none', 300);
    } else {
        overlay.style.display = 'block';
        setTimeout(() => {
            sidebar.classList.add('show-mobile');
            overlay.classList.add('show');
        }, 10);
    }
};

// ==========================================
// 5. HÀM VẼ MENU ĐÁY TỰ ĐỘNG DÀNH CHO STUDY (ĐÃ VÔ HIỆU HÓA HOÀN TOÀN ĐỂ TRẢ LẠI 100% DIỆN TÍCH MÀN HÌNH)
// ==========================================
window.renderBottomNav = function () {
    let existingNav = document.getElementById('mhent-bottom-nav');
    if (existingNav) existingNav.remove();
};

// ==========================================
// 6. MENU TRƯỢT TIỆN ÍCH DÀNH CHO STUDY (SIDE DRAWER)
// ==========================================
window.closeSideDrawer = function () {
    let overlay = document.getElementById('mhent-study-drawer-overlay') || document.getElementById('mhent-side-drawer-overlay');
    if (overlay) {
        overlay.classList.remove('show');
        setTimeout(() => { if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay); }, 350);
    }
};

window.openSideDrawer = function () {
    let oldOverlay = document.getElementById('mhent-study-drawer-overlay') || document.getElementById('mhent-side-drawer-overlay');
    if (oldOverlay) oldOverlay.remove();

    let cachedProfile = {};
    try { cachedProfile = JSON.parse(localStorage.getItem('mhent_user_profile') || '{}'); } catch (e) { }
    let nameEl = document.getElementById('user-name');
    let avtEl = document.getElementById('user-avatar');
    let streak = window.studyStorage ? window.studyStorage.getStreak() : (document.getElementById('streakNum')?.innerText || '1');

    // Xác thực thực tế: Người dùng chỉ được coi là đã đăng nhập nếu có auth.currentUser HOẶC có cached profile hợp lệ với uid & email
    let currentUser = (window.studyAuth && window.studyAuth.currentUser) || null;
    let hasValidSession = Boolean(currentUser || (cachedProfile && cachedProfile.uid && cachedProfile.email && cachedProfile.role !== 'guest'));
    let isLoggedOut = !hasValidSession;

    let userName = "";
    let userAvt = "";
    let userBadgeHTML = "";

    if (!isLoggedOut) {
        userName = (currentUser && currentUser.displayName) || (nameEl && nameEl.innerText !== "Đang tải..." && nameEl.innerText.trim()) || cachedProfile.displayName || (cachedProfile.email ? cachedProfile.email.split('@')[0] : "Thành viên MHEnt");
        userAvt = (currentUser && currentUser.photoURL) || (avtEl && avtEl.src && !avtEl.src.includes('avt-web.jpg') ? avtEl.src : (cachedProfile.photoURL || "/assets/avt-web.jpg"));
        userBadgeHTML = `<div class="drawer-streak-badge">🔥 Chuỗi học: ${streak} Ngày</div>`;
    } else {
        userName = "Khách Thăm Quan";
        userAvt = "/assets/avt-web.jpg";
        userBadgeHTML = `<div class="drawer-streak-badge" style="background: rgba(14,165,233,0.12); color: var(--theme-accent, #0ea5e9); border: 1px solid rgba(14,165,233,0.25);">✨ Chưa đăng nhập</div>`;
    }

    let overlay = document.createElement('div');
    overlay.id = 'mhent-study-drawer-overlay';
    overlay.className = 'mhent-drawer-overlay';
    overlay.onclick = function (e) {
        if (e.target === overlay) {
            window.closeSideDrawer();
        }
    };

    overlay.innerHTML = `
        <div class="mhent-side-drawer">
            <div class="drawer-header">
                <button class="drawer-close-btn" onclick="window.closeSideDrawer();" aria-label="Đóng menu">&times;</button>
                <img src="${userAvt}" class="drawer-avt" alt="Avatar" onerror="this.src='/assets/avt-web.jpg'">
                <h4 class="drawer-name">${userName}</h4>
                ${userBadgeHTML}
            </div>

            <div class="drawer-menu-list">
                <div class="drawer-group-title">Khám Phá Ngôn Ngữ</div>
                <a href="/ko" class="drawer-item">
                    <div class="drawer-item-left">
                        <span style="font-size: 18px;">🇰🇷</span>
                        <span>Tiếng Hàn (Korean)</span>
                    </div>
                    <span style="font-size: 12px; color: var(--study-text-muted);">Mở ➔</span>
                </a>
                <a href="/ja" class="drawer-item">
                    <div class="drawer-item-left">
                        <span style="font-size: 18px;">🇯🇵</span>
                        <span>Tiếng Nhật (Japanese)</span>
                    </div>
                    <span style="font-size: 12px; color: var(--study-text-muted);">Mở ➔</span>
                </a>
                <a href="/zh" class="drawer-item">
                    <div class="drawer-item-left">
                        <span style="font-size: 18px;">🇨🇳</span>
                        <span>Tiếng Trung (Chinese)</span>
                    </div>
                    <span style="font-size: 12px; color: var(--study-text-muted);">Mở ➔</span>
                </a>
                <a href="/en" class="drawer-item">
                    <div class="drawer-item-left">
                        <span style="font-size: 18px;">🇬🇧</span>
                        <span>Tiếng Anh (English)</span>
                    </div>
                    <span style="font-size: 12px; color: var(--study-text-muted);">Mở ➔</span>
                </a>
                <a href="/shared" class="drawer-item">
                    <div class="drawer-item-left">
                        <i class="fa-solid fa-share-nodes"></i>
                        <span>Kho Bài Học Chia Sẻ</span>
                    </div>
                    <span style="font-size: 12px; color: var(--study-text-muted);">↗</span>
                </a>

                <div class="drawer-group-title">Công Cụ Học Thông Minh</div>
                <div class="drawer-item" onclick="if(window.openAiDeckCreator){ window.openAiDeckCreator(); document.getElementById('mhent-study-drawer-overlay').remove(); } else { window.location.href='/'; }">
                    <div class="drawer-item-left">
                        <i class="fa-solid fa-wand-magic-sparkles" style="color: #ec4899;"></i>
                        <span>Tạo Bài Bằng AI (Harmony & Echo)</span>
                    </div>
                    <span style="font-size: 11px; padding: 2px 6px; border-radius: 6px; background: rgba(236,72,153,0.15); color: #ec4899; font-weight: 800;">AI</span>
                </div>
                <a href="/ko/practice/vocab" class="drawer-item">
                    <div class="drawer-item-left">
                        <i class="fa-solid fa-book-open"></i>
                        <span>Sổ Từ Vựng Tương Tác</span>
                    </div>
                </a>

                <div class="drawer-group-title">Hệ Thống & Vũ Trụ</div>
                <div class="drawer-item" onclick="if(typeof toggleDarkMode==='function') toggleDarkMode();">
                    <div class="drawer-item-left">
                        <i class="fa-solid fa-moon"></i>
                        <span>Đổi Chế Độ Sáng / Tối</span>
                    </div>
                </div>
                <a href="https://mhentuniverse.com" class="drawer-item">
                    <div class="drawer-item-left">
                        <i class="fa-solid fa-globe"></i>
                        <span>Về Đại Sảnh MHEnt Universe</span>
                    </div>
                    <span style="font-size: 12px; color: var(--study-text-muted);">↗</span>
                </a>
            </div>

            <div class="drawer-footer">
                ${isLoggedOut ? `
                    <button class="auth-btn-pill" style="width: 100%; justify-content: center; min-height: 42px; font-weight: 800; font-size: 14px;" onclick="window.closeSideDrawer(); window.location.href='/login'">
                        <i class="fa-solid fa-right-to-bracket"></i> Đăng Nhập / Đăng Ký
                    </button>
                ` : `
                    <button class="drawer-btn-logout" onclick="window.closeSideDrawer(); let btn = document.getElementById('btn-logout'); if(btn) btn.click(); else { localStorage.removeItem('mhent_user_profile'); localStorage.setItem('mhent_user_role', 'guest'); window.location.reload(); }">
                        <i class="fa-solid fa-right-from-bracket"></i> Đăng Xuất
                    </button>
                `}
            </div>
        </div>
    `;

    document.body.appendChild(overlay);
    setTimeout(() => overlay.classList.add('show'), 10);
};



// ==========================================================================
// 🚀 NATIVE APP RUNTIME & CUSTOM DESKTOP TITLEBAR (STUDY 3.0)
// ==========================================================================
function initNativeAppExperience() {
    const isDesktop = Boolean(window.MHEntDesktop && window.MHEntDesktop.isDesktop);
    const isStandalone = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
    const isCapacitor = Boolean(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
    const isApp = isDesktop || isStandalone || isCapacitor;

    if (isApp) {
        document.documentElement.classList.add('is-app-mode');
        document.body.classList.add('is-app-mode');
        renderAppStatusBar();
    }

    if (isDesktop) {
        document.documentElement.classList.add('is-desktop-app');
        document.body.classList.add('is-desktop-app');
        renderDesktopTitlebar();
    }

    if (!isApp) {
        setupPWAInstallPrompt();
    }
}

function renderDesktopTitlebar() {
    if (document.getElementById('mhent-desktop-titlebar')) return;

    const titlebar = document.createElement('div');
    titlebar.id = 'mhent-desktop-titlebar';
    titlebar.className = 'mhent-desktop-titlebar';
    titlebar.innerHTML = `
        <div class="titlebar-drag-region" id="titlebarDragArea">
            <span class="titlebar-pill" id="titlebarDiscordPill">
                <span class="pulse-dot"></span> <span id="titlebarDiscordText">Discord: Sẵn sàng</span>
            </span>
        </div>
        <div class="titlebar-window-controls">
            <button class="win-btn win-min" id="winBtnMin" title="Thu nhỏ (Minimize)">
                <i class="fa-solid fa-minus"></i>
            </button>
            <button class="win-btn win-max" id="winBtnMax" title="Phóng to (Maximize)">
                <i class="fa-regular fa-square" id="winBtnMaxIcon"></i>
            </button>
            <button class="win-btn win-close" id="winBtnClose" title="Đóng (Close)">
                <i class="fa-solid fa-xmark"></i>
            </button>
        </div>
    `;

    document.body.prepend(titlebar);
    document.body.classList.add('has-titlebar');
    document.documentElement.classList.add('has-titlebar');

    // Event listeners
    const btnMin = document.getElementById('winBtnMin');
    const btnMax = document.getElementById('winBtnMax');
    const btnClose = document.getElementById('winBtnClose');
    const iconMax = document.getElementById('winBtnMaxIcon');
    const dragArea = document.getElementById('titlebarDragArea');

    if (btnMin) btnMin.onclick = () => window.MHEntDesktop?.minimizeWindow?.();
    if (btnMax) {
        btnMax.onclick = async () => {
            await window.MHEntDesktop?.maximizeWindow?.();
            if (window.MHEntDesktop?.isMaximized) {
                const isMax = await window.MHEntDesktop.isMaximized();
                if (iconMax) {
                    iconMax.className = isMax ? 'fa-regular fa-window-restore' : 'fa-regular fa-square';
                }
            }
        };
    }
    if (btnClose) btnClose.onclick = () => window.MHEntDesktop?.closeWindow?.();

    if (dragArea) {
        dragArea.ondblclick = () => btnMax?.click();
    }

    if (window.MHEntDesktop?.onWindowState) {
        window.MHEntDesktop.onWindowState((isMax) => {
            if (iconMax) {
                iconMax.className = isMax ? 'fa-regular fa-window-restore' : 'fa-regular fa-square';
            }
        });
    }
}

function renderAppStatusBar() {
    return; // Disabled in modern UI to keep clean layout
}

// PWA Install Prompt Handler for Web users
let deferredPwaPrompt = null;
function setupPWAInstallPrompt() {
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPwaPrompt = e;
        showInstallPill();
    });
}

function showInstallPill() {
    const navActions = document.querySelector('.nav-study-actions');
    if (!navActions || document.getElementById('btn-pwa-install')) return;

    const btn = document.createElement('button');
    btn.id = 'btn-pwa-install';
    btn.className = 'auth-btn-pill btn-pwa-pill';
    btn.innerHTML = '<i class="fa-solid fa-download"></i> Cài App';
    btn.title = 'Cài đặt MHEnt Study về máy tính hoặc điện thoại';
    btn.onclick = async () => {
        if (deferredPwaPrompt) {
            deferredPwaPrompt.prompt();
            const choice = await deferredPwaPrompt.userChoice;
            if (choice && choice.outcome === 'accepted') {
                btn.remove();
            }
            deferredPwaPrompt = null;
        } else {
            window.open('https://apps.mhentuniverse.com/study?download=true', '_blank');
        }
    };
    navActions.prepend(btn);
}

document.addEventListener("DOMContentLoaded", () => {
    initNativeAppExperience();
    window.renderBottomNav();

    // Nhấp vào avatar người dùng trên Navbar để mở Drawer (hỗ trợ cả PC lẫn Mobile)
    let userProf = document.getElementById('user-profile');
    let avt = document.getElementById('user-avatar');
    if (userProf) {
        userProf.style.cursor = 'pointer';
        userProf.onclick = function (e) {
            e.preventDefault();
            window.openSideDrawer();
        };
    } else if (avt) {
        avt.style.cursor = 'pointer';
        avt.onclick = function (e) {
            e.preventDefault();
            window.openSideDrawer();
        };
    }

    // Đóng drawer khi nhấn phím Escape
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' || e.code === 'Escape') {
            window.closeSideDrawer();
        }
    });

    // Khởi tạo tính năng co giãn và thu gọn tối giản cho Sidebar
    initModernSidebar();
});

// ==========================================
// 8. MODERN RESIZABLE & COLLAPSIBLE SIDEBAR
// ==========================================
function initModernSidebar() {
    const sidebar = document.querySelector('.study-app-sidebar');
    if (!sidebar) return;

    // 1. Khôi phục độ rộng và trạng thái thu gọn từ LocalStorage
    const savedWidth = localStorage.getItem('mhent_sidebar_width');
    const isCollapsed = localStorage.getItem('mhent_sidebar_collapsed') === '1';

    if (savedWidth && !isCollapsed) {
        document.documentElement.style.setProperty('--sidebar-width', savedWidth);
        sidebar.style.setProperty('--sidebar-width', savedWidth);
    }

    if (isCollapsed) {
        sidebar.classList.add('collapsed');
        document.body.classList.add('sidebar-collapsed');
    }

    // 2. Thêm thanh kéo Resize nếu chưa có
    let resizer = sidebar.querySelector('.sidebar-resizer');
    if (!resizer) {
        resizer = document.createElement('div');
        resizer.className = 'sidebar-resizer';
        resizer.title = 'Kéo để chỉnh độ rộng Sidebar (Nhấp đúp để đặt lại)';
        sidebar.appendChild(resizer);
    }

    // 3. Thêm nút thu gọn / mở rộng Sidebar ở Brand Header nếu chưa có
    const brand = sidebar.querySelector('.sidebar-brand');
    let toggleBtn = sidebar.querySelector('.sidebar-toggle-btn');
    if (brand && !toggleBtn) {
        toggleBtn = document.createElement('button');
        toggleBtn.type = 'button';
        toggleBtn.className = 'sidebar-toggle-btn';
        toggleBtn.title = 'Thu gọn / Mở rộng Sidebar (Ctrl+B)';
        brand.appendChild(toggleBtn);
    }
    if (toggleBtn) {
        toggleBtn.innerHTML = isCollapsed
            ? '<i class="fa-solid fa-angles-right"></i>'
            : '<i class="fa-solid fa-angles-left"></i>';
        toggleBtn.onclick = (e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleSidebarCollapse();
        };
    }

    // 5. Hàm Toggle Collapse
    function toggleSidebarCollapse() {
        const nowCollapsed = sidebar.classList.toggle('collapsed');
        document.body.classList.toggle('sidebar-collapsed', nowCollapsed);
        localStorage.setItem('mhent_sidebar_collapsed', nowCollapsed ? '1' : '0');

        if (toggleBtn) {
            toggleBtn.innerHTML = nowCollapsed
                ? '<i class="fa-solid fa-angles-right"></i>'
                : '<i class="fa-solid fa-angles-left"></i>';
        }

        if (!nowCollapsed) {
            const restoredWidth = localStorage.getItem('mhent_sidebar_width') || '250px';
            document.documentElement.style.setProperty('--sidebar-width', restoredWidth);
        }
    }
    window.toggleSidebarCollapse = toggleSidebarCollapse;

    // 6. Xử lý Drag Resize
    let startX = 0;
    let startWidth = 0;
    let isDragging = false;

    function onMouseDown(e) {
        if (sidebar.classList.contains('collapsed')) return;
        isDragging = true;
        startX = e.clientX;
        startWidth = sidebar.getBoundingClientRect().width;
        document.body.classList.add('is-resizing-sidebar');
        resizer.classList.add('is-dragging');

        window.addEventListener('mousemove', onMouseMove);
        window.addEventListener('mouseup', onMouseUp);
        e.preventDefault();
    }

    function onMouseMove(e) {
        if (!isDragging) return;
        const delta = e.clientX - startX;
        let newWidth = Math.round(startWidth + delta);
        if (newWidth < 200) newWidth = 200;
        if (newWidth > 450) newWidth = 450;

        document.documentElement.style.setProperty('--sidebar-width', `${newWidth}px`);
        sidebar.style.setProperty('--sidebar-width', `${newWidth}px`);
    }

    function onMouseUp() {
        if (!isDragging) return;
        isDragging = false;
        document.body.classList.remove('is-resizing-sidebar');
        resizer.classList.remove('is-dragging');

        const currentW = sidebar.getBoundingClientRect().width;
        localStorage.setItem('mhent_sidebar_width', `${Math.round(currentW)}px`);

        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
    }

    resizer.addEventListener('mousedown', onMouseDown);

    // Double-click to reset
    resizer.addEventListener('dblclick', () => {
        document.documentElement.style.setProperty('--sidebar-width', '250px');
        sidebar.style.setProperty('--sidebar-width', '250px');
        localStorage.setItem('mhent_sidebar_width', '250px');
    });

    // 7. Shortcut Ctrl+B / Cmd+B
    document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && (e.key === 'b' || e.key === 'B')) {
            e.preventDefault();
            toggleSidebarCollapse();
        }
    });

    // 8. Tự động thêm title tooltip cho các sidebar-item để khi thu gọn hover vào vẫn biết là gì
    sidebar.querySelectorAll('.sidebar-item').forEach(item => {
        const text = item.querySelector('span')?.textContent?.trim();
        if (text && !item.hasAttribute('title')) {
            item.setAttribute('title', text);
        }
    });
}

// ==========================================
// 9. SƠ ĐỒNG BỘ DỮ LIỆU NGƯỜI DÙNG TRONG SIDEBAR (index root — .study-app-sidebar)
// ==========================================
function initSidebarUser() {
    const sidebar = document.querySelector('.study-app-sidebar');
    if (!sidebar) return;

    // Khung chứa user — ưu tiên #sidebarUserBox, có thể sidebar-page FooterPortal cũng có .sidebar-user-box
    let userBox = sidebar.querySelector('.sidebar-user-box');
    if (!userBox) {
        userBox = document.createElement('div');
        userBox.className = 'sidebar-user-box';
        userBox.id = 'sidebarUserBox';
        // Thêm vào sidebar-footer nếu có,否则 thêm vào cuối sidebar
        const footer = sidebar.querySelector('.sidebar-footer');
        if (footer) {
            footer.prepend(userBox);
        } else {
            sidebar.appendChild(userBox);
        }
    }

    // Các phần tử con
    let avatar = userBox.querySelector('.sidebar-user-avatar');
    let nameEl = userBox.querySelector('.sidebar-user-name');
    let logoutBtn = userBox.querySelector('#btn-logout, .btn-icon-round[data-action="logout"]');

    if (!avatar) {
        avatar = document.createElement('img');
        avatar.className = 'sidebar-user-avatar';
        avatar.alt = 'Avatar';
        avatar.src = '/assets/avt-web.jpg';
        userBox.prepend(avatar);
    }

    if (!nameEl) {
        nameEl = document.createElement('span');
        nameEl.className = 'sidebar-user-name';
        nameEl.textContent = 'Khách';
        userBox.appendChild(nameEl);
    }

    if (!logoutBtn) {
        logoutBtn = document.createElement('button');
        logoutBtn.type = 'button';
        logoutBtn.className = 'btn-icon-round';
        logoutBtn.setAttribute('data-action', 'logout');
        logoutBtn.title = 'Đăng xuất';
        logoutBtn.innerHTML = '<i class="fa-solid fa-right-from-bracket"></i>';
        logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            doLogout();
        });
        userBox.appendChild(logoutBtn);
    }

    // Cookie phiên đăng nhập dùng chung toàn miền (*.mhentuniverse.com)
    function readSharedSessionCookie() {
        const match = document.cookie.match(/(^|;\s*)mhent_auth_session=([^;]*)/);
        if (!match || !match[2]) return null;
        try {
            return JSON.parse(decodeURIComponent(match[2]));
        } catch (e) {
            return null;
        }
    }

    // Lấy dữ liệu user: ưu tiên localStorage, sau đó Firebase Auth currentUser, cuối cùng là cookie phiên dùng chung
    function getUserData() {
        const cached = localStorage.getItem('mhent_user_profile');
        if (cached) {
            try {
                const p = JSON.parse(cached);
                if (p && p.uid && (p.email || p.displayName)) {
                    return p;
                }
            } catch (e) {}
        }
        try {
            if (window.studyAuth && window.studyAuth.currentUser) {
                const u = window.studyAuth.currentUser;
                return {
                    uid: u.uid,
                    email: u.email,
                    displayName: u.displayName || (u.email ? u.email.split('@')[0] : 'Thành viên MHEnt'),
                    photoURL: u.photoURL || '/assets/avt-web.jpg'
                };
            }
        } catch (e) {}
        const shared = readSharedSessionCookie();
        if (shared && shared.uid && (shared.email || shared.displayName)) {
            try {
                localStorage.setItem('mhent_user_profile', JSON.stringify(shared));
                localStorage.setItem('mhent_user_role', shared.role || 'user');
            } catch (e) {}
            return shared;
        }
        return null;
    }

    const loginLink = sidebar.querySelector('#btn-login');

    function applyUser(user) {
        if (!user || !user.uid) {
            // Chưa đăng nhập — ẩn box user, không hiện avatar
            sidebar.classList.remove('user-active');
            if (avatar) avatar.style.display = 'none';
            if (nameEl) nameEl.textContent = 'Khách';
            if (logoutBtn) logoutBtn.style.display = 'none';
            if (loginLink) loginLink.style.display = 'flex';
            return;
        }

        sidebar.classList.add('user-active');
        if (loginLink) loginLink.style.display = 'none';
        if (avatar) {
            avatar.style.display = 'inline-block';
            avatar.src = user.photoURL || '/assets/avt-web.jpg';
            avatar.onerror = function () { this.src = '/assets/avt-web.jpg'; };
        }
        if (nameEl) {
            nameEl.textContent = user.displayName || (user.email ? user.email.split('@')[0] : 'Thành viên MHEnt');
        }
        if (logoutBtn) logoutBtn.style.display = 'inline-flex';
    }

    function doLogout() {
        // Phải đồng bộ với logic auth.js — set localStorage, xài window.btn-logout nếu có, nếu không thì reload
        localStorage.setItem('mhent_explicit_logged_out', 'true');
        localStorage.removeItem('mhent_user_profile');
        localStorage.setItem('mhent_user_role', 'guest');
        localStorage.removeItem('mhent_app_token');

        // Cookie xóa session liên miền (theo auth.js)
        document.cookie = "mhent_auth_session=; domain=.mhentuniverse.com; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax; Secure";
        document.cookie = "mhent_auth_token=; domain=.mhentuniverse.com; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax; Secure";

        // Cập nhật UI ngay
        applyUser(null);

        // Nếu có nút btn-logout trong DOM,click nó để auth.js xử lý signOut Firebase
        const btnLogout = document.getElementById('btn-logout');
        if (btnLogout) {
            btnLogout.click();
        } else {
            // Nếu không có nút, reload trang để Firebase Auth trạng thái cập nhật
            window.location.reload();
        }
    }

    // Khởi tạo lần đầu
    applyUser(getUserData());

    // Lắng nghe thay đổi auth realtime (Firebase onAuthStateChanged đã có trong auth.js, nhưng cần sync vào sidebar)
    if (window.studyAuth) {
        window.studyAuth.onAuthStateChanged((user) => {
            if (user) {
                const profile = {
                    uid: user.uid,
                    email: user.email,
                    displayName: user.displayName || (user.email ? user.email.split('@')[0] : 'Thành viên MHEnt'),
                    photoURL: user.photoURL || '/assets/avt-web.jpg'
                };
                localStorage.setItem('mhent_user_profile', JSON.stringify(profile));
                applyUser(profile);
            } else {
                // Firebase không có phiên nhưng người dùng vẫn đăng nhập qua cookie/cache dùng chung
                applyUser(getUserData());
            }
        });
    }

    // Đồng bộ ngay nếu có cached profile trong lúc load (tránh lag)
    const cachedNow = localStorage.getItem('mhent_user_profile');
    if (cachedNow) {
        try {
            const p = JSON.parse(cachedNow);
            if (p && p.uid && (p.email || p.displayName)) {
                applyUser(p);
            }
        } catch (e) {}
    }
}

// Chạy sau khi sidebar dựng xong (DOMContentLoaded)
document.addEventListener('DOMContentLoaded', () => {
    // Đợi một chút để sidebar element có mặt (do initModernSidebar có thể tạo element)
    if (document.querySelector('.study-app-sidebar')) {
        initSidebarUser();
    } else {
        setTimeout(initSidebarUser, 120);
    }
});

// Cập nhật lại khi chiều sidebar thay đổi (collapse/expand)
window.addEventListener('storage', (e) => {
    if (e.key === 'mhent_sidebar_collapsed' || e.key === 'mhent_user_profile') {
        if (document.querySelector('.study-app-sidebar')) {
            initSidebarUser();
        }
    }
});