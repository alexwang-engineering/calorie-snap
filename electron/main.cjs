const { app, BrowserWindow, shell } = require('electron')
const { spawn } = require('child_process')
const path = require('path')
const { isWebLink } = require('./links.cjs')

const isDev = process.env.NODE_ENV === 'development'

let proxyProc = null

// The AI features need the local proxy (port 5174). In dev it's `npm run proxy`;
// packaged, we spawn it here using Electron's own binary as Node.
function startProxy() {
  const serverPath = path.join(app.getAppPath(), 'server', 'proxy.mjs')
  proxyProc = spawn(process.execPath, [serverPath], {
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: '1',
      // API key lives in ~/Library/Application Support/Calorie Snap/.env
      CALORIE_SNAP_ENV_DIR: app.getPath('userData'),
    },
    stdio: 'ignore',
  })
  proxyProc.on('error', () => { proxyProc = null })
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 820,
    minWidth: 380,
    minHeight: 600,
    titleBarStyle: 'hiddenInset',
    vibrancy: 'under-window',
    visualEffectState: 'active',
    backgroundColor: '#f6f2eb',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  })

  if (isDev) {
    win.loadURL('http://127.0.0.1:5173')
  } else {
    // app.getAppPath() works correctly both in dev and packaged
    const indexPath = path.join(app.getAppPath(), 'dist', 'index.html')
    win.loadFile(indexPath)
  }

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isWebLink(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  // The window only ever shows the app. A reload is fine; any other page is not.
  win.webContents.on('will-navigate', (event, url) => {
    if (url.split('#')[0] !== win.webContents.getURL().split('#')[0]) event.preventDefault()
  })
}

// A second copy could not start its own AI server and would share the same log: show the first one instead.
const isFirstCopy = app.requestSingleInstanceLock()
if (!isFirstCopy) app.quit()
app.on('second-instance', () => {
  const [win] = BrowserWindow.getAllWindows()
  if (!win) return
  if (win.isMinimized()) win.restore()
  win.focus()
})

app.whenReady().then(() => {
  if (!isFirstCopy) return
  if (!isDev) startProxy()
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('quit', () => {
  proxyProc?.kill()
  proxyProc = null
})
