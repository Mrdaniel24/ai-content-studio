// OAuth callback server — runs in Electron main process only.
// APP_SECRET haionekani renderer process kamwe.

require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') })

const express = require('express')
const axios   = require('axios')
const crypto  = require('crypto')

const APP_ID            = process.env.META_APP_ID
const APP_SECRET        = process.env.META_APP_SECRET
const REDIRECT_URI      = process.env.REDIRECT_URI          || 'http://localhost:3000/auth/facebook/callback'
const IG_REDIRECT_URI   = process.env.INSTAGRAM_REDIRECT_URI || 'http://localhost:3000/auth/instagram/callback'
const FB_API            = 'https://graph.facebook.com/v19.0'

const TT_CLIENT_KEY     = process.env.TIKTOK_CLIENT_KEY
const TT_CLIENT_SECRET  = process.env.TIKTOK_CLIENT_SECRET
const TT_REDIRECT_URI   = process.env.TIKTOK_REDIRECT_URI   || 'http://localhost:3000/auth/tiktok/callback'
const TT_TOKEN_URL      = 'https://open.tiktokapis.com/v2/oauth/token/'
const TT_USER_URL       = 'https://open.tiktokapis.com/v2/user/info/'

let server = null

function startAuthServer(mainWindow) {
  if (server) return  // already running

  const app = express()

  // Allow GitHub Pages relay to redirect here
  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', 'https://mrdaniel24.github.io')
    next()
  })

  // ── Facebook / Instagram OAuth callback ──────────────────────
  app.get('/auth/facebook/callback', async (req, res) => {
    const { code, error, error_description } = req.query

    // User clicked "Cancel" on Facebook
    if (error || !code) {
      const msg = error_description || 'Login imeghairiwa na mtumiaji'
      mainWindow.webContents.send('facebook-auth-error', msg)
      return res.send(callbackPage('❌ Imeghairiwa', msg, '#ef4444'))
    }

    // --- Validate env vars before making API calls ---
    if (!APP_ID || !APP_SECRET || APP_SECRET === 'weka_secret_yako_hapa') {
      const msg = 'META_APP_SECRET haijawekwa kwenye .env file'
      mainWindow.webContents.send('facebook-auth-error', msg)
      return res.send(callbackPage('❌ Configuration Error', msg, '#ef4444'))
    }

    try {
      // 1. Exchange code → user access token
      const tokenRes = await axios.get(`${FB_API}/oauth/access_token`, {
        params: { client_id: APP_ID, client_secret: APP_SECRET, code, redirect_uri: REDIRECT_URI }
      })
      const { access_token } = tokenRes.data

      // 2. Basic profile
      const profileRes = await axios.get(`${FB_API}/me`, {
        params: { fields: 'id,name,picture.width(120)', access_token }
      })
      const profile = profileRes.data

      // 3. Try to get Page data (fan_count) — requires pages_show_list
      let displayName   = profile.name || 'Facebook Account'
      let fanCount      = null   // null = haijapata (onyesha "—")
      let pageId        = null
      let pageToken     = access_token
      let lastPostText  = null

      try {
        const pagesRes = await axios.get(`${FB_API}/me/accounts`, {
          params: { access_token, fields: 'id,name,fan_count,access_token' }
        })
        const page = pagesRes.data?.data?.[0]
        if (page) {
          displayName = page.name
          fanCount    = page.fan_count ?? null
          pageId      = page.id
          pageToken   = page.access_token || access_token
        }
      } catch (_) { /* pages_show_list haijapewa — fanCount inabaki null */ }

      // 4. Try to get last post (requires Page token)
      if (pageId) {
        try {
          const postsRes = await axios.get(`${FB_API}/${pageId}/posts`, {
            params: { limit: 1, fields: 'message,created_time', access_token: pageToken }
          })
          const post = postsRes.data?.data?.[0]
          if (post?.message) {
            lastPostText = post.message.slice(0, 40) + (post.message.length > 40 ? '…' : '')
          } else if (post?.created_time) {
            const d = new Date(post.created_time)
            lastPostText = d.toLocaleDateString('sw-TZ', { day: 'numeric', month: 'short' })
          }
        } catch (_) { /* posts permission haijapewa */ }
      }

      // 5. Notify renderer with real (or null) data — renderer itaamua "—" vs value
      mainWindow.webContents.send('facebook-auth-success', {
        platform:       'Facebook',
        user_id:        profile.id,
        username:       displayName,
        access_token:   pageToken,
        picture_url:    profile.picture?.data?.url || null,
        fan_count:      fanCount,       // null kama haijapatikana
        last_post_text: lastPostText,   // null kama haijapatikana
      })

      res.send(callbackPage(
        '✅ Imefanikiwa!',
        `Karibu, ${displayName}! Rudi kwenye AI Content Studio — inaonyesha connected.`,
        '#22c55e'
      ))

    } catch (err) {
      const msg = err.response?.data?.error?.message || err.message
      mainWindow.webContents.send('facebook-auth-error', msg)
      res.send(callbackPage('❌ Hitilafu', msg, '#ef4444'))
    }
  })

  // ── Instagram OAuth callback — Instagram API with Instagram Login ─
  app.get('/auth/instagram/callback', async (req, res) => {
    const { code, error, error_description } = req.query

    if (error || !code) {
      const msg = error_description || 'Login imeghairiwa na mtumiaji'
      mainWindow.webContents.send('instagram-auth-error', msg)
      return res.send(callbackPage('❌ Imeghairiwa', msg, '#ef4444'))
    }

    if (!APP_ID || !APP_SECRET || APP_SECRET === 'weka_secret_yako_hapa') {
      const msg = 'META_APP_SECRET haijawekwa kwenye .env file'
      mainWindow.webContents.send('instagram-auth-error', msg)
      return res.send(callbackPage('❌ Configuration Error', msg, '#ef4444'))
    }

    try {
      // 1. Exchange code → short-lived token
      // POST https://api.instagram.com/oauth/access_token (form-encoded)
      const tokenRes = await axios.post(
        'https://api.instagram.com/oauth/access_token',
        new URLSearchParams({
          client_id:     APP_ID,
          client_secret: APP_SECRET,
          grant_type:    'authorization_code',
          redirect_uri:  IG_REDIRECT_URI,
          code
        }).toString(),
        { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
      )

      // Response format: { data: [{ access_token, user_id, permissions }] }
      // or flat: { access_token, user_id }
      const tokenData  = tokenRes.data
      const shortToken = tokenData.data?.[0]?.access_token ?? tokenData.access_token
      const userId     = tokenData.data?.[0]?.user_id      ?? tokenData.user_id

      if (!shortToken) throw new Error('Haikupata access token kutoka Instagram')

      // 2. Exchange short-lived → long-lived token (valid 60 days)
      // GET https://graph.instagram.com/access_token
      const longRes = await axios.get('https://graph.instagram.com/access_token', {
        params: {
          grant_type:    'ig_exchange_token',
          client_secret: APP_SECRET,
          access_token:  shortToken
        }
      })
      const longToken = longRes.data.access_token || shortToken

      // 3. Pata profile ya Instagram
      // GET https://graph.instagram.com/v21.0/me
      const profileRes = await axios.get('https://graph.instagram.com/v21.0/me', {
        params: {
          fields:       'id,username,followers_count,media_count,profile_picture_url',
          access_token: longToken
        }
      })
      const ig = profileRes.data

      const displayName = ig.username ? `@${ig.username}` : 'Instagram Account'

      mainWindow.webContents.send('instagram-auth-success', {
        platform:     'Instagram',
        user_id:      ig.id || userId,
        username:     '@' + (ig.username || 'instagram'),
        access_token: longToken,
        followers:    ig.followers_count ?? null,
        media_count:  ig.media_count     ?? null,
        picture_url:  ig.profile_picture_url || null
      })

      res.send(callbackPage(
        '✅ Imefanikiwa!',
        `Karibu, ${displayName}! Instagram imefanikiwa kuunganishwa na AI Content Studio.`,
        '#833ab4'
      ))

    } catch (err) {
      const msg = err.response?.data?.error_message
             || err.response?.data?.error?.message
             || err.message
      console.error('[IG callback] Error:', err.response?.data || err.message)
      mainWindow.webContents.send('instagram-auth-error', msg)
      res.send(callbackPage('❌ Hitilafu', msg, '#ef4444'))
    }
  })

  // ── TikTok OAuth callback ─────────────────────────────────────
  app.get('/auth/tiktok/callback', async (req, res) => {
    const { code, error, error_description } = req.query

    if (error || !code) {
      const msg = error_description || 'Login imeghairiwa na mtumiaji'
      mainWindow.webContents.send('tiktok-auth-error', msg)
      return res.send(callbackPage('❌ Imeghairiwa', msg, '#ef4444'))
    }

    if (!TT_CLIENT_KEY || !TT_CLIENT_SECRET || TT_CLIENT_KEY === 'weka_client_key_yako_hapa') {
      const msg = 'TIKTOK_CLIENT_KEY au TIKTOK_CLIENT_SECRET haijawekwa kwenye .env file'
      mainWindow.webContents.send('tiktok-auth-error', msg)
      return res.send(callbackPage('❌ Configuration Error', msg, '#ef4444'))
    }

    try {
      // 1. Exchange code → access token (include PKCE verifier)
      const codeVerifier = global.tiktokCodeVerifier
      if (!codeVerifier) {
        const msg = 'PKCE code_verifier haikupatikana — jaribu tena'
        mainWindow.webContents.send('tiktok-auth-error', msg)
        return res.send(callbackPage('❌ Hitilafu', msg, '#ef4444'))
      }
      global.tiktokCodeVerifier = null  // tumia mara moja tu

      const tokenRes = await axios.post(
        TT_TOKEN_URL,
        new URLSearchParams({
          client_key:    TT_CLIENT_KEY,
          client_secret: TT_CLIENT_SECRET,
          code,
          grant_type:    'authorization_code',
          redirect_uri:  TT_REDIRECT_URI,
          code_verifier: codeVerifier
        }).toString(),
        { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
      )

      const { access_token, open_id } = tokenRes.data.data || tokenRes.data
      if (!access_token) throw new Error('Haikupata access token kutoka TikTok')

      // 2. Pata user info
      const userRes = await axios.get(TT_USER_URL, {
        params: { fields: 'open_id,union_id,avatar_url,display_name,follower_count,video_count' },
        headers: { Authorization: `Bearer ${access_token}` }
      })

      const user = userRes.data.data?.user || {}
      const displayName = user.display_name || 'TikTok Account'

      mainWindow.webContents.send('tiktok-auth-success', {
        platform:        'TikTok',
        user_id:         user.open_id || open_id,
        username:        '@' + (user.display_name?.replace(/\s+/g, '') || 'tiktok'),
        access_token,
        picture_url:     user.avatar_url || null,
        follower_count:  user.follower_count ?? null,
        likes_count:     user.likes_count    ?? null,
        video_count:     user.video_count    ?? null
      })

      res.send(callbackPage(
        '✅ Imefanikiwa!',
        `Karibu, ${displayName}! TikTok imefanikiwa kuunganishwa na AI Content Studio.`,
        '#010101'
      ))

    } catch (err) {
      const msg = err.response?.data?.error?.message
             || err.response?.data?.message
             || err.message
      console.error('[TikTok callback] Error:', err.response?.data || err.message)
      mainWindow.webContents.send('tiktok-auth-error', msg)
      res.send(callbackPage('❌ Hitilafu', msg, '#ef4444'))
    }
  })

  // ── Health check ──────────────────────────────────────────────
  app.get('/health', (_req, res) => res.json({ ok: true }))

  server = app.listen(3000, () => {
    console.log('[auth-server] Listening on http://localhost:3000')
  })

  server.on('error', err => {
    if (err.code === 'EADDRINUSE') {
      console.warn('[auth-server] Port 3000 busy — OAuth server not started')
      mainWindow.webContents.send('facebook-auth-error',
        'Port 3000 inatumika na program nyingine. Funga na ujaribu tena.')
    }
  })
}

function stopAuthServer() {
  if (server) { server.close(); server = null }
}

// ── HTML page inaonyeshwa browser baada ya OAuth ──────────────
function callbackPage(title, message, accentColor) {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>${title}</title>
  <style>
    * { margin:0; padding:0; box-sizing:border-box }
    body {
      background: #0f0f13;
      color: #f0f0f8;
      font-family: 'Segoe UI', system-ui, sans-serif;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 100vh;
      gap: 14px;
    }
    .icon  { font-size: 56px }
    h1     { font-size: 26px; color: ${accentColor} }
    p      { color: #9090a8; max-width: 380px; text-align: center; line-height: 1.6 }
    .note  { font-size: 12px; color: #55556a; margin-top: 12px }
    .bar   {
      width: 240px; height: 4px;
      background: #2a2a3a;
      border-radius: 2px;
      overflow: hidden;
      margin-top: 20px;
    }
    .bar-fill {
      height: 100%;
      width: 0%;
      background: ${accentColor};
      border-radius: 2px;
      animation: fill 2.5s ease forwards;
    }
    @keyframes fill { to { width: 100% } }
  </style>
</head>
<body>
  <div class="icon">${title.startsWith('✅') ? '🎉' : '⚠️'}</div>
  <h1>${title}</h1>
  <p>${message}</p>
  <div class="bar"><div class="bar-fill"></div></div>
  <div class="note">Dirisha hili litafungwa kiotomatiki...</div>
  <script>setTimeout(() => window.close(), 3000)</script>
</body>
</html>`
}

module.exports = { startAuthServer, stopAuthServer }
