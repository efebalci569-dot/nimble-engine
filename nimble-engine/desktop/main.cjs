// ══════════════════════════════════════════════════════════════
//  Nimble Engine masaüstü uygulaması (Electron).
//  Paketlenmiş Next.js sunucusunu (resources/server/server.js) yalnızca 127.0.0.1 üzerinde
//  başlatır ve editörü bir pencerede açar. Web sürümündeki her şey (editör, Stüdyo, oynatıcı)
//  aynen çalışır; projeler uygulamanın kendi depolamasında saklanır.
// ══════════════════════════════════════════════════════════════
const { app, BrowserWindow, Menu, dialog, shell, utilityProcess, session } = require('electron');
const path = require('node:path');
const net = require('node:net');
const http = require('node:http');
const fs = require('node:fs');
const { spawn } = require('node:child_process');

// Sabit port: localStorage kökene bağlıdır, port değişirse kayıtlı proje görünmez
const PORTS = [47321, 47322, 47323, 47324, 47325];
const HOST = '127.0.0.1';

let server = null;
let origin = '';
let mainWindow = null;
let quitting = false;

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function serverDir() {
  return app.isPackaged ? path.join(process.resourcesPath, 'server') : path.join(__dirname, 'server');
}

function portFree(port) {
  return new Promise(resolve => {
    const s = net.createServer();
    s.once('error', () => resolve(false));
    s.once('listening', () => s.close(() => resolve(true)));
    s.listen(port, HOST);
  });
}

async function pickPort() {
  for (const p of PORTS) if (await portFree(p)) return p;
  return 0;
}

function ping(url) {
  return new Promise(resolve => {
    const req = http.get(url, res => { res.resume(); resolve(res.statusCode && res.statusCode < 500); });
    req.on('error', () => resolve(false));
    req.setTimeout(2000, () => { req.destroy(); resolve(false); });
  });
}

async function waitFor(url, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await ping(url)) return true;
    await new Promise(r => setTimeout(r, 250));
  }
  return false;
}

function startServer(port) {
  const dir = serverDir();
  server = utilityProcess.fork(path.join(dir, 'server.js'), [], {
    cwd: dir,
    stdio: 'pipe',
    serviceName: 'Nimble sunucusu',
    env: { ...process.env, PORT: String(port), HOSTNAME: HOST, NODE_ENV: 'production', NIMBLE_DESKTOP: '1', NEXT_TELEMETRY_DISABLED: '1' },
  });
  let log = '';
  const keep = d => { log = (log + d.toString()).slice(-4000); };
  server.stdout?.on('data', keep);
  server.stderr?.on('data', keep);
  server.on('exit', code => {
    server = null;
    if (!quitting) {
      dialog.showErrorBox('Nimble Engine', `Uygulama sunucusu beklenmedik şekilde kapandı (kod ${code}).\n\n${log}`);
      app.quit();
    }
  });
}

function isLocal(url) {
  try { return new URL(url).origin === origin; } catch { return false; }
}

function hardenContents(contents) {
  // Uygulama dışındaki bağlantılar sistem tarayıcısında açılır
  contents.setWindowOpenHandler(({ url }) => {
    if (isLocal(url)) {
      return { action: 'allow', overrideBrowserWindowOptions: windowOptions() };
    }
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  contents.on('will-navigate', (e, url) => {
    if (!isLocal(url)) {
      e.preventDefault();
      if (/^https?:\/\//.test(url)) shell.openExternal(url);
    }
  });
  contents.on('will-attach-webview', e => e.preventDefault());
}

function windowOptions() {
  return {
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 600,
    backgroundColor: '#1a1a22',
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webviewTag: false,
      spellcheck: false,
    },
  };
}

/** Kurulum sürümünde kaldırıcının yolu; taşınabilir sürümde yoktur */
function uninstallerPath() {
  if (!app.isPackaged) return null;
  const p = path.join(path.dirname(process.execPath), 'Uninstall Nimble Engine.exe');
  return fs.existsSync(p) ? p : null;
}

function buildMenu() {
  const template = [
    {
      label: 'Dosya',
      submenu: [
        { label: 'Başlangıç ekranı', accelerator: 'CmdOrCtrl+Shift+H', click: () => mainWindow?.loadURL(origin + '/start') },
        { label: 'Editör', click: () => mainWindow?.loadURL(origin + '/editor') },
        { type: 'separator' },
        { label: 'Çıkış', role: 'quit' },
      ],
    },
    {
      label: 'Görünüm',
      submenu: [
        { label: 'Yenile', role: 'reload' },
        { label: 'Tam ekran', role: 'togglefullscreen' },
        { type: 'separator' },
        { label: 'Yakınlaştır', role: 'zoomIn' },
        { label: 'Uzaklaştır', role: 'zoomOut' },
        { label: 'Gerçek boyut', role: 'resetZoom' },
        { type: 'separator' },
        { label: 'Geliştirici araçları', role: 'toggleDevTools' },
      ],
    },
    {
      label: 'Yardım',
      submenu: [
        ...(uninstallerPath() ? [{
          label: "Nimble Engine'i kaldır…",
          click: async () => {
            const r = await dialog.showMessageBox(mainWindow, {
              type: 'question', buttons: ['Kaldır', 'Vazgeç'], defaultId: 1, cancelId: 1, title: 'Nimble Engine',
              message: "Nimble Engine bu bilgisayardan kaldırılsın mı?",
              detail: 'Projelerin silinmez; %APPDATA%\\Nimble Engine klasöründe kalır.',
            });
            if (r.response !== 0) return;
            spawn(uninstallerPath(), [], { detached: true, stdio: 'ignore' }).unref();
            app.quit();
          },
        }, { type: 'separator' }] : []),
        {
          label: 'Nimble Engine hakkında',
          click: () => dialog.showMessageBox(mainWindow, {
            type: 'info',
            title: 'Nimble Engine',
            message: `Nimble Engine ${app.getVersion()}`,
            detail: '2D piksel oyun motoru, editör ve Stüdyo.\nMIT lisansı.',
          }),
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

async function boot() {
  // Oyunlar yalnızca tam ekran, işaretçi kilidi ve pano yazma ister; geri kalan her izin reddedilir
  const allowed = new Set(['fullscreen', 'pointerLock', 'clipboard-sanitized-write']);
  session.defaultSession.setPermissionRequestHandler((_wc, perm, cb) => cb(allowed.has(perm)));
  session.defaultSession.setPermissionCheckHandler((_wc, perm) => allowed.has(perm));

  buildMenu();
  mainWindow = new BrowserWindow({ ...windowOptions(), show: true });
  mainWindow.loadFile(path.join(__dirname, 'loading.html'));
  mainWindow.on('closed', () => { mainWindow = null; });

  const port = await pickPort();
  if (!port) {
    dialog.showErrorBox('Nimble Engine', `Kullanılabilir port bulunamadı (${PORTS.join(', ')}).`);
    return app.quit();
  }
  origin = `http://${HOST}:${port}`;
  startServer(port);
  const ok = await waitFor(origin + '/start', 45000);
  if (!ok) {
    dialog.showErrorBox('Nimble Engine', 'Uygulama sunucusu başlatılamadı.');
    return app.quit();
  }
  mainWindow?.loadURL(origin + '/start');
}

app.on('web-contents-created', (_e, contents) => hardenContents(contents));

app.whenReady().then(boot);

app.on('window-all-closed', () => app.quit());

app.on('before-quit', () => {
  quitting = true;
  if (server) server.kill();
});
