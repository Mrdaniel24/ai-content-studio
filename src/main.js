// Load .env kabla ya chochote kingine
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') })

const { app, BrowserWindow, ipcMain, shell } = require('electron')
const path   = require('path')
const axios  = require('axios')
const cron   = require('node-cron')
const crypto = require('crypto')
const { startAuthServer, stopAuthServer } = require('./auth-server')
const kieService = require('./kie-service')
const { captionHistory, settings: dbSettings } = require('./database')

let _cronJob = null

const FB_APP_ID       = process.env.META_APP_ID
const REDIRECT_URI    = process.env.REDIRECT_URI || 'http://localhost:3000/auth/facebook/callback'
const FB_SCOPES       = 'public_profile'
const FB_API          = 'https://graph.facebook.com/v19.0'

const TT_CLIENT_KEY   = process.env.TIKTOK_CLIENT_KEY
const TT_REDIRECT_URI = process.env.TIKTOK_REDIRECT_URI || 'http://localhost:3000/auth/tiktok/callback'
const TT_SCOPES       = 'user.info.basic'

let mainWindow = null

function _generatePKCE() {
  const verifier  = crypto.randomBytes(32).toString('base64url')
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url')
  return { verifier, challenge }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    },
    titleBarStyle: 'hidden',
    frame: false
  })
  mainWindow.loadFile(path.join(__dirname, 'index.html'))
}

// ── Auto-refresh Instagram stats kutoka IG_ACCESS_TOKEN ─────────
async function refreshInstagramFromEnv() {
  const token = process.env.IG_ACCESS_TOKEN
  if (!token) return

  try {
    const res = await axios.get('https://graph.instagram.com/v21.0/me', {
      params: { fields: 'id,username,followers_count,media_count,profile_picture_url', access_token: token }
    })
    const ig   = res.data
    const data = require('./database')

    const existing = data.accounts.getAll().find(a => a.platform === 'Instagram')
    if (!existing) {
      data.accounts.add({
        platform:     'Instagram',
        username:     '@' + ig.username,
        user_id:      ig.id,
        access_token: token,
        picture_url:  ig.profile_picture_url || null,
        stats: {
          stat1: String(ig.followers_count ?? '—'),
          stat2: 'N/A',
          stat3: (ig.media_count ?? '—') + ' posts'
        }
      })
      console.log('[IG] Auto-connected @' + ig.username)
    } else {
      // Refresh stats tu
      const all = data.accounts.getAll().map(a =>
        a.platform === 'Instagram'
          ? { ...a, stats: { stat1: String(ig.followers_count ?? '—'), stat2: 'N/A', stat3: (ig.media_count ?? '—') + ' posts' }, picture_url: ig.profile_picture_url || a.picture_url }
          : a
      )
      const db = require('fs').readFileSync(require('path').join(__dirname,'..','data','studio.json'),'utf8')
      const parsed = JSON.parse(db)
      parsed.accounts = all
      require('fs').writeFileSync(require('path').join(__dirname,'..','data','studio.json'), JSON.stringify(parsed, null, 2), 'utf8')
      console.log('[IG] Stats refreshed — followers:', ig.followers_count)
    }
  } catch (err) {
    console.warn('[IG] Auto-refresh skipped:', err.response?.data?.error?.message || err.message)
  }
}

app.whenReady().then(async () => {
  await refreshInstagramFromEnv()
  createWindow()
  startAuthServer(mainWindow)

  // ── Window controls ──────────────────────────────────────────
  ipcMain.on('window-close',    () => BrowserWindow.getFocusedWindow()?.close())
  ipcMain.on('window-minimize', () => BrowserWindow.getFocusedWindow()?.minimize())
  ipcMain.on('window-maximize', () => {
    const win = BrowserWindow.getFocusedWindow()
    win?.isMaximized() ? win.unmaximize() : win?.maximize()
  })

  // ── Facebook OAuth — opens system browser ────────────────────
  ipcMain.on('open-facebook-auth', () => {
    if (!FB_APP_ID) {
      mainWindow.webContents.send('facebook-auth-error', 'META_APP_ID haijawekwa kwenye .env file')
      return
    }
    const url = new URL('https://www.facebook.com/v19.0/dialog/oauth')
    url.searchParams.set('client_id',     FB_APP_ID)
    url.searchParams.set('redirect_uri',  REDIRECT_URI)
    url.searchParams.set('scope',         FB_SCOPES)
    url.searchParams.set('response_type', 'code')
    url.searchParams.set('state',         Math.random().toString(36).slice(2, 18))
    shell.openExternal(url.toString())
  })

  // ── TikTok OAuth — TikTok Login Kit (PKCE required) ─────────────
  ipcMain.on('open-tiktok-auth', () => {
    if (!TT_CLIENT_KEY || TT_CLIENT_KEY === 'weka_client_key_yako_hapa') {
      mainWindow.webContents.send('tiktok-auth-error', 'TIKTOK_CLIENT_KEY haijawekwa kwenye .env file')
      return
    }
    const pkce = _generatePKCE()
    global.tiktokCodeVerifier = pkce.verifier

    const url = new URL('https://www.tiktok.com/v2/auth/authorize/')
    url.searchParams.set('client_key',            TT_CLIENT_KEY)
    url.searchParams.set('scope',                 TT_SCOPES)
    url.searchParams.set('response_type',         'code')
    url.searchParams.set('redirect_uri',          TT_REDIRECT_URI)
    url.searchParams.set('state',                 Math.random().toString(36).slice(2, 18))
    url.searchParams.set('code_challenge',        pkce.challenge)
    url.searchParams.set('code_challenge_method', 'S256')
    console.log('[TikTok] client_key :', TT_CLIENT_KEY)
    console.log('[TikTok] redirect_uri:', TT_REDIRECT_URI)
    console.log('[TikTok] scope       :', TT_SCOPES)
    console.log('[TikTok] Full URL    :', url.toString())
    shell.openExternal(url.toString())
  })

  // ── Instagram OAuth — Instagram API with Instagram Login ────────
  ipcMain.on('open-instagram-auth', () => {
    if (!FB_APP_ID) {
      mainWindow.webContents.send('instagram-auth-error', 'META_APP_ID haijawekwa kwenye .env file')
      return
    }
    const igRedirect = process.env.INSTAGRAM_REDIRECT_URI || 'http://localhost:3000/auth/instagram/callback'
    const url = new URL('https://www.instagram.com/oauth/authorize')
    url.searchParams.set('client_id',      FB_APP_ID)
    url.searchParams.set('redirect_uri',   igRedirect)
    url.searchParams.set('response_type',  'code')
    url.searchParams.set('scope',          'instagram_business_basic,instagram_business_content_publish')
    url.searchParams.set('enable_fb_login','0')
    url.searchParams.set('state',          Math.random().toString(36).slice(2, 18))
    console.log('[IG] Opening Instagram OAuth →', url.toString())
    shell.openExternal(url.toString())
  })

  // ── KIE AI — Video / Image generation ───────────────────────
  ipcMain.handle('kie-generate-video', async (_event, { prompt, aspectRatio, duration }) => {
    console.log('[KIE] generate-video →', { prompt: prompt.slice(0,60), aspectRatio, duration })
    try {
      const result = await kieService.generateVideo(prompt, { aspectRatio, duration })
      console.log('[KIE] generate-video ✅ taskId:', result.taskId)
      return result
    } catch (err) {
      const error = err.response?.data?.msg || err.message
      console.error('[KIE] generate-video ❌', error)
      console.error('[KIE] full error:', err.response?.data || err.message)
      return { ok: false, error }
    }
  })

  ipcMain.handle('kie-generate-image', async (_event, { prompt, size }) => {
    console.log('[KIE] generate-image →', { prompt: prompt.slice(0,60), size })
    try {
      const result = await kieService.generateImage(prompt, { size })
      console.log('[KIE] generate-image ✅ taskId:', result.taskId)
      return result
    } catch (err) {
      const error = err.response?.data?.msg || err.message
      console.error('[KIE] generate-image ❌', error)
      console.error('[KIE] full error:', err.response?.data || err.message)
      return { ok: false, error }
    }
  })

  ipcMain.handle('kie-check-status', async (_event, { taskId, type }) => {
    try {
      const status = await kieService.checkStatus(taskId, type)
      if (status.done) {
        console.log('[KIE] status DONE —', status.success ? '✅ success urls:' + status.urls?.length : '❌ ' + status.error)
      } else {
        console.log('[KIE] status pending — state:', status.state || '?', '| progress:', status.progress || 0)
      }
      return status
    } catch (err) {
      console.error('[KIE] check-status ❌', err.message)
      return { done: false, error: err.message }
    }
  })

  ipcMain.on('kie-download', (_event, url) => {
    console.log('[KIE] download →', url)
    mainWindow.webContents.downloadURL(url)
  })

  // ── Auto Scheduler ───────────────────────────────────
  ipcMain.handle('scheduler-start', async (_event, cfg) => {
    if (_cronJob) { _cronJob.stop(); _cronJob = null }

    const [h, m] = (cfg.time || '08:00').split(':')
    const expr   = cfg.freq === 'weekly'
      ? `${m} ${h} * * 1`   // Jumatatu kila wiki
      : `${m} ${h} * * *`   // Kila siku

    if (!cron.validate(expr)) return { ok: false, error: 'Invalid cron expression' }

    _cronJob = cron.schedule(expr, async () => {
      console.log('[CRON] Auto post trigger —', new Date().toISOString())
      try {
        const s       = dbSettings.get()
        const apiKey  = (s.api_key || '').trim()
        let caption   = ''

        // 1. Generate caption na Claude kama API key ipo
        if (cfg.captionMode === 'ai' && apiKey) {
          const prompt = `Wewe ni mtaalamu wa social media marketing Afrika Mashariki.
Niandikia caption fupi ya ${cfg.platform} kwa content ya biashara ya kisasa.
Lugha: ${s.language || 'Kiswahili'}. Maneno 60-100. Ongeza hashtags 10 zinazofaa.`

          const res = await axios.post('https://api.anthropic.com/v1/messages', {
            model: 'claude-haiku-4-5-20251001',
            max_tokens: 600,
            messages: [{ role: 'user', content: prompt }]
          }, {
            headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' }
          })
          caption = res.data.content[0].text
        } else if (cfg.captionMode === 'template' && cfg.template) {
          const d = new Date()
          caption = cfg.template
            .replace('{date}',     d.toLocaleDateString('sw-TZ'))
            .replace('{number}',   String(Date.now()).slice(-4))
            .replace('{platform}', cfg.platform)
        } else {
          caption = `Auto post — ${new Date().toLocaleDateString('sw-TZ')} #content #africa`
        }

        // 2. Hifadhi kwenye caption history
        captionHistory.save({ topic: 'Auto Post', platform: cfg.platform, niche: 'Auto', caption, type: 'auto' })

        // 3. Tuma notification kwa renderer
        mainWindow.webContents.send('auto-post-done', {
          success: true,
          caption: caption.slice(0, 80) + '...',
          platform: cfg.platform,
          time: new Date().toISOString()
        })
        console.log('[CRON] Auto post done ✅')
      } catch (err) {
        console.error('[CRON] Auto post error:', err.message)
        mainWindow.webContents.send('auto-post-done', { success: false, error: err.message })
      }
    }, { timezone: 'Africa/Nairobi' })

    console.log('[CRON] Scheduler started —', expr, '(Nairobi time)')
    return { ok: true, expr }
  })

  ipcMain.handle('scheduler-stop', async () => {
    if (_cronJob) { _cronJob.stop(); _cronJob = null }
    console.log('[CRON] Scheduler stopped')
    return { ok: true }
  })

  // ── KIE Health check ────────────────────────────────────
  ipcMain.handle('kie-health', async () => {
    try {
      await axios.get('https://kie.ai', { timeout: 5000, maxRedirects: 2 })
      return { ok: true }
    } catch { return { ok: false } }
  })
})

app.on('window-all-closed', () => {
  stopAuthServer()
  if (process.platform !== 'darwin') app.quit()
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})
