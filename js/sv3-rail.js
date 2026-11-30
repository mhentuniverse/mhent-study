/* ==========================================================================
   MHENT. STUDY — SIDEBAR TRANG CON (.sv3-sidebar)
   Cùng nội dung với sidebar trang chủ: học tập + 4 ngôn ngữ + nhóm theo ngôn
   ngữ đang mở + tài khoản. Mặc định thu gọn 68px.
   Dùng class riêng (không phải .study-app-sidebar) để mhent-ui.js không gắn
   thêm handler thu gọn/resizer trùng.
   ========================================================================== */
(function () {
    'use strict';

    if (document.getElementById('sv3Sidebar')) return;

    var STORE_KEY = 'mhent_sidebar_open_v2';

    var path = location.pathname
        .replace(/\.html$/, '')
        .replace(/\/index$/, '')
        .replace(/\/$/, '') || '/';
    var seg = path.split('/').filter(Boolean);

    var lang = ['ja', 'ko', 'zh', 'en'].indexOf(seg[0]) > -1 ? seg[0] : null;
    var base = lang ? '/' + lang : '/ja';

    var LANGS = [
        { code: 'ja', name: 'Tiếng Nhật' },
        { code: 'ko', name: 'Tiếng Hàn' },
        { code: 'zh', name: 'Tiếng Trung' },
        { code: 'en', name: 'Tiếng Anh' }
    ];
    var ALPHABET = { ja: 'Bảng Kana', ko: 'Bảng Hangeul', zh: 'Bảng Pinyin', en: '44 âm IPA' };
    var LANG_NAMES = { ja: 'Tiếng Nhật', ko: 'Tiếng Hàn', zh: 'Tiếng Trung', en: 'Tiếng Anh' };

    function isActive(page) {
        switch (page) {
            case 'home':
                return path === '/' || path === '/index';
            case 'lyrics':
                return seg[0] === 'lyrics';
            case 'shared':
                return seg[0] === 'shared';
            case 'vocab':
                return !!lang && seg[1] === 'practice' && seg[2] === 'vocab';
            case 'alphabet':
                return !!lang && seg[1] === 'alphabet';
            case 'practice':
                return !!lang && seg[1] === 'practice' && !/^(quiz|mode-|vocab)/.test(seg[2] || '');
            case 'quiz':
                return !!lang && seg[1] === 'practice' && /^(quiz|mode-)/.test(seg[2] || '');
        }
        return false;
    }

    function link(active, href, inner, onclick, title) {
        var cls = 'sv3-sidebar-item' + (active ? ' active' : '');
        if (onclick) {
            return '<button type="button" class="' + cls + '" title="' + title + '" onclick="' + onclick + '">' + inner + '</button>';
        }
        return '<a href="' + href + '" class="' + cls + '" title="' + title + '">' + inner + '</a>';
    }

    function icon(name) {
        return '<i class="fa-solid ' + name + '" aria-hidden="true"></i>';
    }

    var vocabHref = lang ? base + '/practice/vocab' : '/ja/practice/vocab';

    var menuStudy =
        '<nav class="sv3-sidebar-menu">' +
        '<p class="sv3-sidebar-label">Học tập</p>' +
        link(isActive('home'), '/', icon('fa-house') + '<span class="sv3-label">Tổng quan</span>', null, 'Tổng quan') +
        link(isActive('lyrics'), '/lyrics', icon('fa-music') + '<span class="sv3-label">Học qua bài hát</span>', null, 'Học qua bài hát') +
        link(isActive('vocab'), vocabHref, icon('fa-bookmark') + '<span class="sv3-label">Sổ từ vựng</span>', null, 'Sổ từ vựng') +
        link(false, '#', icon('fa-wand-magic-sparkles') + '<span class="sv3-label">Từ điển AI</span>', 'window.aisaDict&&window.aisaDict.open()', 'Từ điển AI') +
        link(isActive('shared'), '/shared', icon('fa-share-nodes') + '<span class="sv3-label">Kho chia sẻ</span>', null, 'Kho chia sẻ') +
        '</nav>';

    var menuLang =
        '<nav class="sv3-sidebar-menu">' +
        '<p class="sv3-sidebar-label">Ngôn ngữ</p>' +
        LANGS.map(function (l) {
            return link(lang === l.code, '/' + l.code,
                '<b class="sv3-lang-code">' + l.code.toUpperCase() + '</b><span class="sv3-label">' + l.name + '</span>',
                null, l.name);
        }).join('') +
        '</nav>';

    var menuCurrent = lang
        ? '<nav class="sv3-sidebar-menu">' +
        '<p class="sv3-sidebar-label">' + LANG_NAMES[lang] + '</p>' +
        link(isActive('alphabet'), base + '/alphabet', icon('fa-font') + '<span class="sv3-label">' + ALPHABET[lang] + '</span>', null, ALPHABET[lang]) +
        link(isActive('practice'), base + '/practice', icon('fa-list-check') + '<span class="sv3-label">Luyện tập</span>', null, 'Luyện tập') +
        link(isActive('quiz'), base + '/practice/quiz', icon('fa-bolt') + '<span class="sv3-label">Quiz</span>', null, 'Quiz') +
        '</nav>'
        : '';

    var footer =
        '<div class="sv3-sidebar-foot">' +
        '<div class="sv3-streak" title="Số ngày học liên tục">' +
        '<span class="sv3-streak-label">' + icon('fa-fire') + '<span class="sv3-streak-text">Chuỗi học</span></span>' +
        '<b><span id="streakNum">1</span> <span class="sv3-streak-unit">ngày</span></b>' +
        '</div>' +
        '<button type="button" class="sv3-sidebar-item" id="theme-toggle" onclick="toggleDarkMode()" title="Chế độ sáng / tối">' +
        icon('fa-moon') + '<span class="sv3-label">Chế độ tối</span><span class="sv3-switch" aria-hidden="true"></span>' +
        '</button>' +
        '<div class="sv3-account" id="user-profile">' +
        '<img id="user-avatar" src="/assets/avt-web.jpg" alt="Ảnh đại diện" class="sv3-account-avatar">' +
        '<span id="user-name" class="sv3-account-name">Đang tải…</span>' +
        '<button id="btn-logout" class="btn-icon-round" title="Đăng xuất" aria-label="Đăng xuất">' +
        icon('fa-right-from-bracket') + '</button>' +
        '</div>' +
        '<a id="btn-login" href="/login.html" class="sv3-sidebar-item" title="Đăng nhập">' +
        icon('fa-right-to-bracket') + '<span class="sv3-label">Đăng nhập</span></a>' +
        '</div>';

    var aside = document.createElement('aside');
    aside.className = 'sv3-sidebar collapsed';
    aside.id = 'sv3Sidebar';
    aside.setAttribute('aria-label', 'Điều hướng chính');
    aside.innerHTML =
        '<div class="sv3-sidebar-brand">' +
        '<a href="/" class="sv3-brand-link" title="MHEnt. Study — Tổng quan">' +
        '<img src="/assets/study-logo.png" alt="" class="sv3-brand-logo" onerror="this.src=\'/assets/icon-web.png\'">' +
        '<span class="sv3-brand-title">MHEnt<span class="dot">.</span> Study</span>' +
        '</a>' +
        '<button type="button" class="sv3-rail-toggle" id="sv3SidebarToggle" title="Mở rộng thanh bên (Ctrl+B)" aria-label="Mở rộng thanh bên" aria-expanded="false">' +
        '<i class="fa-solid fa-angles-right" aria-hidden="true"></i>' +
        '</button>' +
        '</div>' +
        menuStudy + menuLang + menuCurrent + footer;

    var scrim = document.createElement('div');
    scrim.className = 'sv3-nav-scrim';
    scrim.id = 'sv3NavScrim';

    document.body.insertBefore(aside, document.body.firstChild);
    document.body.appendChild(scrim);
    document.body.classList.add('sv3-sidebar-on');

    // Nút mở sidebar dạng drawer trên mobile
    var topbar = document.querySelector('.sv3-topbar');
    var mobileBtn = document.createElement('button');
    mobileBtn.type = 'button';
    mobileBtn.className = 'sv3-mobile-btn';
    mobileBtn.id = 'sv3NavToggle';
    mobileBtn.setAttribute('aria-label', 'Mở menu điều hướng');
    mobileBtn.setAttribute('aria-controls', 'sv3Sidebar');
    mobileBtn.innerHTML = '<i class="fa-solid fa-bars" aria-hidden="true"></i>';
    mobileBtn.setAttribute('aria-expanded', 'false');
    if (topbar) topbar.insertBefore(mobileBtn, topbar.firstChild);

    function closeDrawer() {
        document.body.classList.remove('sv3-mobile-nav');
        mobileBtn.setAttribute('aria-expanded', 'false');
    }

    function openDrawer() {
        document.body.classList.add('sv3-mobile-nav');
        mobileBtn.setAttribute('aria-expanded', 'true');
    }

    mobileBtn.addEventListener('click', function (e) {
        e.preventDefault();
        if (document.body.classList.contains('sv3-mobile-nav')) closeDrawer();
        else openDrawer();
    });

    scrim.addEventListener('click', closeDrawer);

    aside.addEventListener('click', function (e) {
        if (e.target.closest('a')) closeDrawer();
    });

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') closeDrawer();
    });

    var toggle = aside.querySelector('#sv3SidebarToggle');
    var toggleIcon = toggle.querySelector('i');
    var isOpen = false;

    var WIDTH_KEY = 'mhent_sidebar_w';
    var DEFAULT_WIDTH = 252;
    var MIN_WIDTH = 180;
    var MAX_WIDTH = 420;
    var railWidth = DEFAULT_WIDTH;

    try {
        var savedWidth = parseInt(localStorage.getItem(WIDTH_KEY), 10);
        if (savedWidth >= MIN_WIDTH && savedWidth <= MAX_WIDTH) railWidth = savedWidth;
    } catch (e) { }

    function applyPadding() {
        var narrow = window.matchMedia('(max-width: 900px)').matches;
        document.body.style.paddingLeft = narrow ? '0px' : (isOpen ? railWidth + 'px' : '68px');
    }

    function applyWidth() {
        aside.style.width = isOpen ? railWidth + 'px' : '';
        applyPadding();
    }

    // Chỉ cho sidebar cuộn khi nội dung thật sự dài hơn khung, tránh thanh cuộn
    // "ma" (cuộn được vài chục px dù đã ở đáy).
    function fitSidebarOverflow() {
        aside.style.overflowY = '';
        var needsScroll = aside.scrollHeight > aside.clientHeight + 1;
        aside.style.overflowY = needsScroll ? 'auto' : 'hidden';
    }

    function setOpen(open, persist) {
        isOpen = open;
        aside.classList.toggle('collapsed', !open);
        document.body.classList.toggle('sv3-sidebar-open', open);
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        toggle.setAttribute('aria-label', (open ? 'Thu gọn' : 'Mở rộng') + ' thanh bên');
        toggle.setAttribute('title', (open ? 'Thu gọn' : 'Mở rộng') + ' thanh bên (Ctrl+B)');
        toggleIcon.className = open ? 'fa-solid fa-angles-left' : 'fa-solid fa-angles-right';
        applyWidth();
        fitSidebarOverflow();
        if (persist) {
            try { localStorage.setItem(STORE_KEY, open ? '1' : '0'); } catch (e) { }
        }
    }

    // Trang con: luôn bắt đầu ở trạng thái thu gọn (index root mới mở sẵn)
    setOpen(false, false);

    toggle.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        setOpen(!isOpen, true);
    });

    // Tay kéo chỉnh độ rộng (200–420px), nhấp đúp để về mặc định
    var railResizer = document.createElement('div');
    railResizer.className = 'sv3-rail-resizer';
    railResizer.title = 'Kéo để chỉnh độ rộng thanh bên (nhấp đúp để đặt lại)';
    railResizer.setAttribute('aria-hidden', 'true');
    aside.appendChild(railResizer);

    var resizing = false;
    var resizeStartX = 0;
    var resizeStartWidth = 0;

    railResizer.addEventListener('pointerdown', function (e) {
        if (!isOpen) return;
        resizing = true;
        resizeStartX = e.clientX;
        resizeStartWidth = aside.getBoundingClientRect().width;
        document.body.classList.add('is-resizing-sidebar');
        if (railResizer.setPointerCapture) railResizer.setPointerCapture(e.pointerId);
        e.preventDefault();
    });

    railResizer.addEventListener('pointermove', function (e) {
        if (!resizing) return;
        var next = Math.round(resizeStartWidth + (e.clientX - resizeStartX));
        railWidth = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, next));
        aside.style.width = railWidth + 'px';
        applyPadding();
    });

    function stopResizing(e) {
        if (!resizing) return;
        resizing = false;
        document.body.classList.remove('is-resizing-sidebar');
        // Thả gần bề rộng mặc định thì hút về đúng mặc định
        if (Math.abs(railWidth - DEFAULT_WIDTH) <= 8) {
            railWidth = DEFAULT_WIDTH;
            aside.style.width = DEFAULT_WIDTH + 'px';
            applyPadding();
        }
        if (e && e.pointerId != null && railResizer.releasePointerCapture) {
            try { railResizer.releasePointerCapture(e.pointerId); } catch (err) { }
        }
        try { localStorage.setItem(WIDTH_KEY, String(railWidth)); } catch (err) { }
    }

    railResizer.addEventListener('pointerup', stopResizing);
    railResizer.addEventListener('pointercancel', stopResizing);
    // Dự phòng: nhả chuột ở ngoài thanh bên vẫn kết thúc kéo
    window.addEventListener('pointerup', stopResizing);
    window.addEventListener('blur', function () { stopResizing(); });

    // Nhấp đúp vào logo cũng đưa bề rộng về mặc định
    var railBrand = aside.querySelector('.sv3-sidebar-brand');
    if (railBrand) {
        railBrand.addEventListener('dblclick', function () {
            railWidth = DEFAULT_WIDTH;
            aside.style.width = isOpen ? DEFAULT_WIDTH + 'px' : '';
            applyPadding();
            try { localStorage.setItem(WIDTH_KEY, String(DEFAULT_WIDTH)); } catch (err) { }
        });
    }
    // Buông chuột ở ngoài khung (hoặc mất focus cửa sổ) vẫn phải kết thúc kéo,
    // nếu không sidebar sẽ tiếp tục bám theo con trỏ dù đã nhả chuột.
    window.addEventListener('pointerup', stopResizing);
    window.addEventListener('pointercancel', stopResizing);
    window.addEventListener('blur', function () { stopResizing(null); });

    railResizer.addEventListener('dblclick', function () {
        railWidth = DEFAULT_WIDTH;
        aside.style.width = isOpen ? DEFAULT_WIDTH + 'px' : '';
        applyPadding();
        try { localStorage.setItem(WIDTH_KEY, String(DEFAULT_WIDTH)); } catch (err) { }
    });

    fitSidebarOverflow();
    window.addEventListener('load', fitSidebarOverflow);
    if (window.ResizeObserver) {
        var railObserver = new ResizeObserver(fitSidebarOverflow);
        var railMenu = aside.querySelector('.sv3-sidebar-menu');
        if (railMenu) railObserver.observe(railMenu);
    }

    window.addEventListener('resize', function () {
        applyPadding();
        fitSidebarOverflow();
    });

    // Khi khung nhìn đổi qua/lại mốc mobile (xoay máy, thu cửa sổ) thì canh lại
    // padding và đóng drawer cho khỏi đè lên nội dung.
    var narrowQuery = window.matchMedia('(max-width: 900px)');
    var onBreakpointChange = function () {
        applyPadding();
        if (!narrowQuery.matches) closeDrawer();
    };

    if (narrowQuery.addEventListener) narrowQuery.addEventListener('change', onBreakpointChange);
    else if (narrowQuery.addListener) narrowQuery.addListener(onBreakpointChange);

    document.addEventListener('keydown', function (e) {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
            e.preventDefault();
            setOpen(!isOpen, true);
        }
    });
})();

/* --------------------------------------------------------------------------
   Dropdown tự tạo cho ô chọn bộ bài (#deckSwitcherSelect): giữ nguyên select
   gốc để logic cũ chạy, chỉ thay phần hiển thị bằng menu theo design system.
   -------------------------------------------------------------------------- */
(function () {
    function upgradeDeckSelect() {
        var sel = document.getElementById('deckSwitcherSelect');
        if (!sel || sel.dataset.sv3Select === '1') return;
        sel.dataset.sv3Select = '1';

        var wrap = document.createElement('div');
        wrap.className = 'sv3-select';
        sel.parentNode.insertBefore(wrap, sel);
        wrap.appendChild(sel);

        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sv3-select-btn';
        btn.setAttribute('aria-haspopup', 'listbox');
        btn.setAttribute('aria-expanded', 'false');
        btn.innerHTML = '<span class="sv3-select-value"></span><i class="fa-solid fa-chevron-down" aria-hidden="true"></i>';

        var menu = document.createElement('div');
        menu.className = 'sv3-select-menu';
        menu.setAttribute('role', 'listbox');
        menu.hidden = true;

        wrap.appendChild(btn);
        wrap.appendChild(menu);

        var valueEl = btn.querySelector('.sv3-select-value');

        function currentText() {
            var opt = sel.options[sel.selectedIndex];
            return opt ? opt.textContent : 'Chưa có bài học nào';
        }

        function render() {
            valueEl.textContent = currentText();
            btn.title = currentText();
            menu.innerHTML = '';
            Array.prototype.forEach.call(sel.options, function (opt, i) {
                var b = document.createElement('button');
                b.type = 'button';
                b.className = 'sv3-select-opt' + (i === sel.selectedIndex ? ' is-selected' : '');
                b.setAttribute('role', 'option');
                b.setAttribute('aria-selected', i === sel.selectedIndex ? 'true' : 'false');
                b.textContent = opt.textContent;
                b.addEventListener('click', function () { choose(i); });
                menu.appendChild(b);
            });
        }

        function open() {
            render();
            menu.hidden = false;
            wrap.classList.add('is-open');
            btn.setAttribute('aria-expanded', 'true');
        }

        function close() {
            menu.hidden = true;
            wrap.classList.remove('is-open');
            btn.setAttribute('aria-expanded', 'false');
        }

        function choose(i) {
            if (!sel.options[i]) return;
            sel.selectedIndex = i;
            sel.dispatchEvent(new Event('change', { bubbles: true }));
            render();
            close();
            btn.focus();
        }

        btn.addEventListener('click', function (e) {
            e.stopPropagation();
            if (menu.hidden) open(); else close();
        });

        document.addEventListener('click', function (e) {
            if (!wrap.contains(e.target)) close();
        });

        wrap.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') { close(); btn.focus(); }
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                if (menu.hidden) { open(); return; }
                var next = sel.selectedIndex + (e.key === 'ArrowDown' ? 1 : -1);
                if (next >= 0 && next < sel.options.length) choose(next);
            }
        });

        sel.addEventListener('change', render);
        if (window.MutationObserver) {
            new MutationObserver(render).observe(sel, { childList: true, subtree: true, attributes: true });
        }
        render();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', upgradeDeckSelect);
    } else {
        upgradeDeckSelect();
    }
})();

/* --------------------------------------------------------------------------
   Đồng bộ dữ liệu user vào sidebar trang con (.sv3-sidebar): đọc từ
   localStorage('mhent_user_profile'), hiện avatar + tên + nút đăng xuất.
   Bật class .user-active để CSS hiện .sv3-account.
   -------------------------------------------------------------------------- */
(function () {
    'use strict';

    function initSv3SidebarUser() {
        var sidebar = document.getElementById('sv3Sidebar');
        if (!sidebar) return;

        var avatar = document.getElementById('user-avatar');
        var nameEl = document.getElementById('user-name');
        var logoutBtn = document.getElementById('btn-logout');
        var loginBtn = document.getElementById('btn-login');

        function readSharedSessionCookie() {
            var match = document.cookie.match(/(^|;\s*)mhent_auth_session=([^;]*)/);
            if (!match || !match[2]) return null;
            try {
                return JSON.parse(decodeURIComponent(match[2]));
            } catch (e) {
                return null;
            }
        }

        function isValidProfile(p) {
            return !!(p && p.uid && (p.email || p.displayName));
        }

        function getUserData() {
            var cached = localStorage.getItem('mhent_user_profile');
            if (cached) {
                try {
                    var p = JSON.parse(cached);
                    if (isValidProfile(p)) return p;
                } catch (e) { }
            }
            // Phiên đăng nhập dùng chung toàn miền (*.mhentuniverse.com): trang con
            // mở trực tiếp vẫn phải nhận ra tài khoản dù chưa ghé trang chủ.
            var shared = readSharedSessionCookie();
            if (isValidProfile(shared)) {
                try {
                    localStorage.setItem('mhent_user_profile', JSON.stringify(shared));
                    localStorage.setItem('mhent_user_role', shared.role || 'user');
                } catch (e) { }
                return shared;
            }
            return null;
        }

        function applyUser(user) {
            if (!user || !user.uid) {
                sidebar.classList.remove('user-active');
                if (avatar) avatar.src = '/assets/avt-web.jpg';
                if (nameEl) nameEl.textContent = 'Khách';
                if (loginBtn) loginBtn.style.display = 'flex';
                if (logoutBtn) logoutBtn.style.display = 'none';
                return;
            }
            sidebar.classList.add('user-active');
            if (avatar) {
                avatar.src = user.photoURL || '/assets/avt-web.jpg';
                avatar.onerror = function () { this.src = '/assets/avt-web.jpg'; };
            }
            if (nameEl)
                nameEl.textContent = user.displayName || (user.email ? user.email.split('@')[0] : 'Thành viên MHEnt');
            if (loginBtn) loginBtn.style.display = 'none';
            if (logoutBtn) logoutBtn.style.display = 'inline-flex';
        }

        function doLogout() {
            localStorage.setItem('mhent_explicit_logged_out', 'true');
            localStorage.removeItem('mhent_user_profile');
            localStorage.setItem('mhent_user_role', 'guest');
            localStorage.removeItem('mhent_app_token');
            document.cookie = 'mhent_auth_session=; domain=.mhentuniverse.com; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax; Secure';
            document.cookie = 'mhent_auth_token=; domain=.mhentuniverse.com; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax; Secure';
            applyUser(null);
            var btnL = document.getElementById('btn-logout');
            if (btnL && typeof btnL.onclick === 'function') btnL.click();
            else window.location.reload();
        }

        if (logoutBtn)
            logoutBtn.addEventListener('click', function (e) { e.preventDefault(); doLogout(); });

        function refreshUser() {
            applyUser(getUserData());
        }

        applyUser(getUserData());

        // Trên app desktop: nếu chưa có cache/cookie, hỏi MHEnt. Link đang đăng nhập
        if (!getUserData() && window.MHEntDesktop && typeof window.MHEntDesktop.getEcosystemProfile === 'function') {
            window.MHEntDesktop.getEcosystemProfile().then(function (profile) {
                if (!isValidProfile(profile)) return;
                try {
                    localStorage.setItem('mhent_user_profile', JSON.stringify(profile));
                    localStorage.setItem('mhent_user_role', profile.role || 'user');
                } catch (e) { }
                applyUser(profile);
            }).catch(function () { });
        }

        window.addEventListener('storage', function (e) {
            if (e.key === 'mhent_user_profile' || e.key === 'mhent_user_role' || e.key === 'mhent_explicit_logged_out')
                refreshUser();
        });
        window.addEventListener('pageshow', refreshUser);
        window.addEventListener('focus', refreshUser);
        document.addEventListener('visibilitychange', function () {
            if (document.visibilityState === 'visible') refreshUser();
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initSv3SidebarUser);
    } else {
        initSv3SidebarUser();
    }
})();
