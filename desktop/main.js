const electron = require('electron');
const path = require('path');
const fs = require('fs');

// Tự động giải cứu nếu môi trường kích hoạt ELECTRON_RUN_AS_NODE=1 (Node Mode)
if (typeof electron === 'string') {
  const { spawn } = require('child_process');
  const cleanEnv = { ...process.env };
  delete cleanEnv.ELECTRON_RUN_AS_NODE;
  const isPackaged = __dirname.includes('app.asar') || (electron.toLowerCase().endsWith('.exe') && !electron.toLowerCase().includes('node_modules'));
  const args = isPackaged ? [] : [path.join(__dirname, '..')];
  const child = spawn(electron, args, {
    env: cleanEnv,
    detached: true,
    stdio: 'ignore'
  });
  child.unref();
  process.exit(0);
}

const { app, BrowserWindow, ipcMain, shell, dialog } = electron;
const http = require('http');
const url = require('url');
let WebSocketServer = null;
try {
  WebSocketServer = require('ws').WebSocketServer;
} catch (e) {
  console.warn('[MHEnt. Study] Module ws không khả dụng, WebSocket bridge nội bộ tạm tắt:', e.message);
}
const DiscordRPCManager = require('./discord-manager');

let mainWindow = null;
let localServer = null;
let localServerPort = 0;
let wss = null;
const discordManager = new DiscordRPCManager();

// User-Agent chuẩn Chrome hiện đại để tránh bị Google OAuth chặn lỗi 'disallowed_useragent'
const CHROME_USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
try {
  if (app && 'userAgentFallback' in app) {
    app.userAgentFallback = CHROME_USER_AGENT;
  }
} catch (e) { }

// Đăng ký custom protocol mhentstudy:// cho Desktop để nhận đăng nhập từ Cổng Định Danh MHEnt ID
try {
  if (app && typeof app.setAsDefaultProtocolClient === 'function') {
    if (process.defaultApp) {
      if (process.argv.length >= 2) {
        app.setAsDefaultProtocolClient('mhentstudy', process.execPath, [path.resolve(process.argv[1])]);
      }
    } else {
      app.setAsDefaultProtocolClient('mhentstudy');
    }
  }
} catch (e) {
  console.warn('[MHEnt. Study] Không thể đăng ký custom protocol mhentstudy://', e.message);
}

// Đường dẫn file lưu trữ profile MHEnt ID của Hệ Sinh Thái MHEnt. Link
const ECOSYSTEM_PROFILE_PATH = path.join(
  process.env.APPDATA || (process.platform === 'darwin' ? path.join(process.env.HOME, 'Library', 'Preferences') : '/var/local'),
  'mhent-universe-profile.json'
);

function getEcosystemProfile() {
  try {
    if (fs.existsSync(ECOSYSTEM_PROFILE_PATH)) {
      return JSON.parse(fs.readFileSync(ECOSYSTEM_PROFILE_PATH, 'utf8'));
    }
  } catch (e) { }
  return null;
}

function saveEcosystemProfile(profile) {
  try {
    if (!profile || !profile.uid) return false;
    fs.writeFileSync(ECOSYSTEM_PROFILE_PATH, JSON.stringify(profile, null, 2), 'utf8');
    lastKnownEcoUid = profile.uid;
    return true;
  } catch (e) {
    return false;
  }
}

let lastKnownEcoUid = '__uninitialized__';

function checkEcosystemAccountChange() {
  const currentProfile = getEcosystemProfile();
  const currentUid = currentProfile && currentProfile.uid ? currentProfile.uid : null;

  if (lastKnownEcoUid === '__uninitialized__') {
    lastKnownEcoUid = currentUid;
    return;
  }

  if (currentUid !== lastKnownEcoUid) {
    console.log(`[MHEnt Study SSO] Hệ sinh thái tài khoản thay đổi: ${lastKnownEcoUid} -> ${currentUid}`);
    lastKnownEcoUid = currentUid;
    if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents) {
      mainWindow.webContents.send('desktop:account-changed', currentProfile);

      // Cập nhật trực tiếp DOM và LocalStorage của cửa sổ để thay đổi ngay lập tức không cần F5
      const pJson = currentProfile ? JSON.stringify(currentProfile) : 'null';
      mainWindow.webContents.executeJavaScript(`
        (function() {
          const newProfile = ${pJson};
          if (!newProfile || !newProfile.uid) {
            localStorage.removeItem('mhent_user_profile');
            localStorage.setItem('mhent_user_role', 'guest');
            localStorage.setItem('mhent_explicit_logged_out', 'true');
            const userProfile = document.getElementById('user-profile');
            const btnLogin = document.getElementById('btn-login');
            const userName = document.getElementById('user-name');
            const userAvatar = document.getElementById('user-avatar');
            if (userProfile) userProfile.style.display = 'none';
            if (btnLogin) btnLogin.style.display = 'flex';
            if (userName) userName.textContent = 'Khách';
            if (userAvatar) userAvatar.src = '/assets/avt-web.jpg';
            if (typeof showToast === 'function') {
              showToast('Thông báo', 'Tài khoản đã đăng xuất từ MHEnt. Link', 'info');
            }
          } else {
            localStorage.removeItem('mhent_explicit_logged_out');
            localStorage.setItem('mhent_user_profile', JSON.stringify(newProfile));
            localStorage.setItem('mhent_user_role', newProfile.role || 'user');
            const userProfile = document.getElementById('user-profile');
            const btnLogin = document.getElementById('btn-login');
            const userName = document.getElementById('user-name');
            const userAvatar = document.getElementById('user-avatar');
            if (btnLogin) btnLogin.style.display = 'none';
            if (userProfile) userProfile.style.display = 'flex';
            if (userName) userName.textContent = newProfile.displayName || (newProfile.email ? newProfile.email.split('@')[0] : 'Học viên');
            if (userAvatar) userAvatar.src = newProfile.photoURL || '/assets/avt-web.jpg';
            if (typeof showToast === 'function') {
              showToast('Đồng bộ thành công', 'Đã đồng bộ tài khoản từ MHEnt. Link: ' + (newProfile.displayName || newProfile.email), 'success');
            }
          }
        })();
      `).catch(() => { });
    }
  }
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.flac': 'audio/flac',
  '.mp4': 'video/mp4'
};

function startLocalServer() {
  return new Promise((resolve, reject) => {
    localServer = http.createServer((req, res) => {
      try {
        const parsedUrl = url.parse(req.url);
        let pathname = decodeURIComponent(parsedUrl.pathname);

        // Thiết lập CORS & PNA header cho phép Web Browser (localhost hoặc study.mhentuniverse.com) gọi API
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        res.setHeader('Access-Control-Allow-Private-Network', 'true');

        if (req.method === 'OPTIONS') {
          res.writeHead(204);
          res.end();
          return;
        }

        // API Trạng thái Discord Rich Presence
        if (pathname === '/api/discord-status') {
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ success: true, ...discordManager.getStatus() }));
          return;
        }

        // API chia sẻ Profile MHEnt ID từ Hệ sinh thái MHEnt. Link
        if (pathname === '/api/ecosystem-profile') {
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ success: true, profile: getEcosystemProfile() }));
          return;
        }

        // API Cập nhật Discord Rich Presence từ Web Browser
        if (pathname === '/api/discord-rpc' && req.method === 'POST') {
          let body = '';
          req.on('data', chunk => { body += chunk; });
          req.on('end', () => {
            try {
              const data = JSON.parse(body || '{}');
              if (data.action === 'setActivity') {
                discordManager.setActivity(data.activity);
              } else if (data.action === 'clearActivity') {
                discordManager.clearActivity();
              } else if (data.action === 'setClientId') {
                discordManager.setClientId(data.clientId);
              }
              res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ success: true, status: discordManager.getStatus() }));
            } catch (err) {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ success: false, error: err.message }));
            }
          });
          return;
        }

        // Xử lý Auth Callback từ Trình duyệt (accounts.mhentuniverse.com)
        if (pathname === '/auth-callback') {
          res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Access-Control-Allow-Origin': '*'
          });
          res.end(JSON.stringify({ success: true, message: 'Đăng nhập MHEnt Study Desktop thành công!' }));

          const fullCallbackUrl = 'mhentstudy://auth' + (parsedUrl.search || '');
          if (mainWindow && mainWindow.webContents) {
            mainWindow.webContents.executeJavaScript(`
              if (typeof window.handleMHEntDeepLink === 'function') {
                window.handleMHEntDeepLink(${JSON.stringify(fullCallbackUrl)});
              } else {
                window.__pendingDeepLink = ${JSON.stringify(fullCallbackUrl)};
              }
            `).catch(console.warn);
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.focus();
          }
          return;
        }

        // Default root
        if (pathname === '/' || pathname === '') {
          pathname = '/index.html';
        }

        const safePath = path.normalize(pathname).replace(/^(\.\.[\/\\])+/, '');
        let filePath = path.join(__dirname, '..', safePath);

        // Handle directory index.html lookup (e.g. /ja/ -> /ja/index.html)
        if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
          const indexSub = path.join(filePath, 'index.html');
          if (fs.existsSync(indexSub)) {
            filePath = indexSub;
          }
        }

        // If still does not exist, check fallback
        if (!fs.existsSync(filePath)) {
          // If accessing without .html extension (e.g. /lyrics -> /lyrics.html)
          const withHtml = filePath + '.html';
          if (fs.existsSync(withHtml)) {
            filePath = withHtml;
          } else {
            filePath = path.join(__dirname, '..', 'index.html');
          }
        }

        const ext = path.extname(filePath).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';

        fs.readFile(filePath, (err, data) => {
          if (err) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('404 Not Found');
            return;
          }
          res.writeHead(200, {
            'Content-Type': contentType,
            'Access-Control-Allow-Origin': '*',
            'Cache-Control': 'no-cache'
          });
          res.end(data);
        });
      } catch (e) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Server Error: ' + e.message);
      }
    });

    // Cổng riêng cho Static File Server nội bộ của Study Desktop (tránh xung đột với Cổng 14128 của MHEnt. Link)
    const PREFERRED_PORT = 18288;

    function tryListen(port, attemptsLeft = 10) {
      const onError = (err) => {
        if (err.code === 'EADDRINUSE' && attemptsLeft > 0) {
          console.warn(`[MHEnt. Study] Port ${port} is in use, attempting ${port + 1}...`);
          localServer.removeListener('error', onError);
          tryListen(port + 1, attemptsLeft - 1);
        } else {
          console.warn('[MHEnt. Study Local Server Error]:', err);
          reject(err);
        }
      };

      localServer.once('error', onError);

      localServer.listen(port, '127.0.0.1', () => {
        localServer.removeListener('error', onError);
        localServerPort = localServer.address().port;
        console.log(`[MHEnt. Study Local Server] Listening on http://localhost:${localServerPort}`);

        // Khởi động WebSocket Server phục vụ cầu nối Realtime 2 chiều cho Web Browser
        try {
          if (WebSocketServer && !wss) {
            wss = new WebSocketServer({ server: localServer });
            let emptyClientsTimer = null;

            wss.on('connection', (ws) => {
              if (emptyClientsTimer) {
                clearTimeout(emptyClientsTimer);
                emptyClientsTimer = null;
              }

              // Gửi trạng thái Discord hiện tại ngay khi Web client kết nối
              ws.send(JSON.stringify({ type: 'status', ...discordManager.getStatus() }));

              ws.on('message', (raw) => {
                try {
                  const data = JSON.parse(raw);
                  if (data.action === 'setActivity') {
                    discordManager.setActivity(data.activity);
                    ws.send(JSON.stringify({ type: 'ack', action: 'setActivity', success: true }));
                  } else if (data.action === 'clearActivity') {
                    discordManager.clearActivity();
                    ws.send(JSON.stringify({ type: 'ack', action: 'clearActivity', success: true }));
                  } else if (data.action === 'setClientId') {
                    discordManager.setClientId(data.clientId);
                    ws.send(JSON.stringify({ type: 'ack', action: 'setClientId', success: true }));
                  }
                } catch (err) {
                  console.warn('[WS Message Error]:', err.message);
                }
              });

              ws.on('close', () => {
                // Nếu tất cả tab web đều đã tắt, tự động xóa Rich Presence sau 3 giây
                if (emptyClientsTimer) clearTimeout(emptyClientsTimer);
                emptyClientsTimer = setTimeout(() => {
                  let activeCount = 0;
                  wss.clients.forEach(c => {
                    if (c.readyState === 1) activeCount++;
                  });
                  if (activeCount === 0) {
                    console.log('[MHEnt Bridge] Không còn tab Web nào mở, tự động dọn dẹp Rich Presence...');
                    discordManager.clearActivity();
                  }
                }, 3000);
              });
            });

            discordManager.on('ready', (user) => {
              broadcastWs({ type: 'status', connected: true, ready: true, user });
            });
            discordManager.on('disconnected', () => {
              broadcastWs({ type: 'status', connected: false, ready: false });
            });
          }
        } catch (e) {
          console.warn('[MHEnt Study WS Error]:', e);
        }

        resolve(localServerPort);
      });
    }

    tryListen(PREFERRED_PORT);
  });
}

function broadcastWs(msg) {
  if (!wss || !wss.clients) return;
  const raw = JSON.stringify(msg);
  for (const client of wss.clients) {
    if (client.readyState === 1) {
      try { client.send(raw); } catch (e) { }
    }
  }
}

async function createWindow() {
  if (!localServerPort) {
    try {
      await startLocalServer();
    } catch (e) {
      console.warn('Failed to start local server, fallback to file:', e);
    }
  }

  const iconPath = path.join(__dirname, '..', 'assets', 'study-logo.png');

  mainWindow = new BrowserWindow({
    width: 1366,
    height: 860,
    minWidth: 800,
    minHeight: 580,
    backgroundColor: '#070b13',
    title: 'MHEnt. Study — Không Gian Học Ngoại Ngữ Đa Vũ Trụ',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    frame: false,
    titleBarStyle: 'hidden',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      partition: 'persist:mhent_study', // Đảm bảo toàn bộ localStorage, IndexedDB, Firebase Auth được lưu vĩnh viễn trên máy
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: false // Cho phép tải audio, video và tài nguyên cross-origin
    }
  });

  mainWindow.on('maximize', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('desktop:window-state', true);
    }
  });

  mainWindow.on('unmaximize', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('desktop:window-state', false);
    }
  });

  // Xóa bỏ Referer & Origin đối với avatar Google CDN để tránh lỗi 403 Forbidden
  mainWindow.webContents.session.webRequest.onBeforeSendHeaders(
    { urls: ['*://*.googleusercontent.com/*', '*://lh3.googleusercontent.com/*'] },
    (details, callback) => {
      delete details.requestHeaders['Referer'];
      delete details.requestHeaders['Origin'];
      callback({ requestHeaders: details.requestHeaders });
    }
  );

  // Xử lý OAuth popups (Firebase, Google Sign-In & Cổng MHEnt ID)
  mainWindow.webContents.setWindowOpenHandler(({ url: targetUrl }) => {
    // Cho phép popup xác thực mở trực tiếp trong cửa sổ ứng dụng (kết nối window.opener)
    if (
      targetUrl.includes('firebaseapp.com') ||
      targetUrl.includes('accounts.google.com') ||
      targetUrl.includes('google.com') ||
      targetUrl.includes('apis.google.com') ||
      targetUrl.includes('accounts.mhentuniverse.com') ||
      targetUrl.startsWith('http://localhost') ||
      targetUrl.startsWith('http://127.0.0.1')
    ) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 520,
          height: 650,
          autoHideMenuBar: true,
          webPreferences: {
            nodeIntegration: false,
            contextIsolation: true
          }
        }
      };
    }

    // Các liên kết ngoại bộ thông thường mở bằng trình duyệt mặc định hệ điều hành
    shell.openExternal(targetUrl);
    return { action: 'deny' };
  });

  // Khi popup đăng nhập Google được tạo, gán User-Agent chuẩn để Google không chặn
  mainWindow.webContents.on('did-create-window', (childWindow) => {
    childWindow.webContents.setUserAgent(CHROME_USER_AGENT);
  });

  // Tải Web App qua 'localhost' (Domain được Firebase Auth whitelist mặc định)
  const startUrl = localServerPort
    ? `http://localhost:${localServerPort}/`
    : `file://${path.join(__dirname, '..', 'index.html')}`;

  mainWindow.webContents.on('did-finish-load', () => {
    // 1. Kiểm tra nếu có cold-start deepLink từ process.argv
    const startupDeepLink = (process.argv || []).find(arg => typeof arg === 'string' && arg.startsWith('mhentstudy://'));
    if (startupDeepLink) {
      mainWindow.webContents.executeJavaScript(`
        if (typeof window.handleMHEntDeepLink === 'function') {
          window.handleMHEntDeepLink(${JSON.stringify(startupDeepLink)});
        } else {
          window.__pendingDeepLink = ${JSON.stringify(startupDeepLink)};
        }
      `).catch(console.warn);
      return;
    }

    // 2. Tự động đồng bộ profile từ MHEnt. Link nếu Study chưa có phiên đăng nhập
    const ecoProfile = getEcosystemProfile();
    if (ecoProfile && ecoProfile.uid) {
      mainWindow.webContents.executeJavaScript(`
        try {
          if (localStorage.getItem('mhent_explicit_logged_out') === 'true') {
            // Người dùng chủ động đăng xuất, không tự động re-login
          } else if (!localStorage.getItem('mhent_user_profile')) {
            const p = ${JSON.stringify(ecoProfile)};
            localStorage.setItem('mhent_user_profile', JSON.stringify(p));
            localStorage.setItem('mhent_user_role', p.role || 'user');
            console.log('[MHEnt Study] Đã tự động đồng bộ tài khoản từ MHEnt. Link:', p.displayName || p.email);
            if (typeof window.initNavbarAuth === 'function') window.initNavbarAuth();
          }
        } catch(e) {}
      `).catch(() => { });
    }
  });

  mainWindow.loadURL(startUrl);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// IPC Handlers
ipcMain.handle('window:minimize', () => mainWindow?.minimize());
ipcMain.handle('window:maximize', () => {
  if (mainWindow?.isMaximized()) {
    mainWindow.unmaximize();
  } else {
    mainWindow?.maximize();
  }
});
ipcMain.handle('window:close', () => mainWindow?.close());
ipcMain.handle('window:is-maximized', () => mainWindow?.isMaximized() || false);
ipcMain.handle('desktop:open-external', (event, targetUrl) => {
  if (targetUrl) shell.openExternal(targetUrl);
});
ipcMain.handle('desktop:get-ecosystem-profile', () => getEcosystemProfile());
ipcMain.handle('desktop:clear-ecosystem-profile', () => {
  try {
    if (fs.existsSync(ECOSYSTEM_PROFILE_PATH)) {
      fs.unlinkSync(ECOSYSTEM_PROFILE_PATH);
    }
    lastKnownEcoUid = null;
    return true;
  } catch (e) {
    return false;
  }
});
ipcMain.handle('desktop:save-ecosystem-profile', (_event, profile) => saveEcosystemProfile(profile));

// Cầu nối gửi Activity sang MHEnt. Link (nếu Link đang chạy trên cổng 14128)
function forwardToLink(action, payload) {
  return new Promise((resolve) => {
    try {
      const data = JSON.stringify({ action, ...payload });
      const req = http.request({
        hostname: '127.0.0.1',
        port: 14128,
        path: '/api/discord-rpc',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(data)
        },
        timeout: 1000
      }, (res) => {
        resolve(res.statusCode === 200);
      });
      req.on('error', () => resolve(false));
      req.on('timeout', () => { req.destroy(); resolve(false); });
      req.write(data);
      req.end();
    } catch (e) {
      resolve(false);
    }
  });
}

// Discord Rich Presence IPC Handlers
ipcMain.handle('discord:set-activity', async (event, activity) => {
  const sentToLink = await forwardToLink('setActivity', { activity });
  if (sentToLink) return true;
  return discordManager.setActivity(activity);
});
ipcMain.handle('discord:clear-activity', async () => {
  await forwardToLink('clearActivity', {});
  return discordManager.clearActivity();
});
ipcMain.handle('discord:get-status', () => {
  return discordManager.getStatus();
});
ipcMain.handle('discord:set-client-id', (event, clientId) => {
  discordManager.setClientId(clientId);
  return discordManager.getStatus();
});

// Đảm bảo chỉ chạy 1 phiên duy nhất (Single instance) và xử lý Deep Link
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', (event, commandLine) => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();

      // Kiểm tra URL deep link trong commandLine khi gọi lại từ bên ngoài
      const deepLinkUrl = (commandLine || []).find(arg => typeof arg === 'string' && arg.startsWith('mhentstudy://'));
      if (deepLinkUrl && mainWindow.webContents) {
        mainWindow.webContents.executeJavaScript(`
          if (typeof window.handleMHEntDeepLink === 'function') {
            window.handleMHEntDeepLink(${JSON.stringify(deepLinkUrl)});
          } else {
            window.__pendingDeepLink = ${JSON.stringify(deepLinkUrl)};
          }
        `).catch(console.warn);
      }
    }
  });

  app.on('open-url', (event, rawUrl) => {
    event.preventDefault();
    if (mainWindow && mainWindow.webContents) {
      mainWindow.webContents.executeJavaScript(`
        if (typeof window.handleMHEntDeepLink === 'function') {
          window.handleMHEntDeepLink(${JSON.stringify(rawUrl)});
        } else {
          window.__pendingDeepLink = ${JSON.stringify(rawUrl)};
        }
      `).catch(console.warn);
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    createWindow();
    try {
      discordManager.connect();
    } catch (e) {
      console.warn('[MHEnt Study] Discord RPC connect warning:', e.message);
    }

    // Giám sát phiên đăng nhập MHEnt ID đa vũ trụ từ MHEnt. Link trong thời gian thực
    setInterval(checkEcosystemAccountChange, 1200);

    app.on('browser-window-focus', () => {
      checkEcosystemAccountChange();
    });

    try {
      const profileDir = path.dirname(ECOSYSTEM_PROFILE_PATH);
      if (fs.existsSync(profileDir)) {
        fs.watch(profileDir, (eventType, filename) => {
          if (!filename || filename === 'mhent-universe-profile.json') {
            checkEcosystemAccountChange();
          }
        });
      }
    } catch (e) { }
  });
}

app.on('window-all-closed', () => {
  try {
    discordManager.destroy();
  } catch (e) { }
  if (localServer) {
    try { localServer.close(); } catch (e) { }
    localServer = null;
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
