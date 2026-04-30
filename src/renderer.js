const { ipcRenderer } = require('electron')
const { accounts, drafts, scheduled, captionHistory, userProfile, creditLog, settings, PLANS, CREDIT_COSTS, EXTRA_PACKAGES } = require('./database')

// ══════════════════════════════════════════
//  Window controls
// ══════════════════════════════════════════
window.electronControls = {
  close:    () => ipcRenderer.send('window-close'),
  minimize: () => ipcRenderer.send('window-minimize'),
  maximize: () => ipcRenderer.send('window-maximize')
}

// ══════════════════════════════════════════
//  Helpers
// ══════════════════════════════════════════
function pause(ms) { return new Promise(r => setTimeout(r, ms)) }

function fmtDate(iso) {
  return new Date(iso).toLocaleDateString('sw-TZ', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  })
}

function fmtScheduled(iso) {
  const d = new Date(iso)
  return {
    day:   d.getDate(),
    month: d.toLocaleString('sw-TZ', { month: 'short' }).toUpperCase(),
    time:  d.toLocaleTimeString('sw-TZ', { hour: '2-digit', minute: '2-digit' })
  }
}

const PLATFORM_CSS = { Instagram:'ig', TikTok:'tt', Facebook:'fb', YouTube:'yt' }

// Real SVG brand icons — white on brand color (for logo badges)
const PLATFORM_SVG = {
  Instagram: `<svg viewBox="0 0 24 24" fill="white" xmlns="http://www.w3.org/2000/svg" style="width:60%;height:60%"><path d="M12 0C8.74 0 8.333.015 7.053.072 5.775.132 4.905.333 4.14.63c-.789.306-1.459.717-2.126 1.384S.935 3.35.63 4.14C.333 4.905.131 5.775.072 7.053.012 8.333 0 8.74 0 12c0 3.259.014 3.668.072 4.948.06 1.277.261 2.148.558 2.913.306.788.717 1.459 1.384 2.126.667.666 1.336 1.079 2.126 1.384.766.296 1.636.499 2.913.558C8.333 23.988 8.74 24 12 24s3.667-.015 4.947-.072c1.277-.06 2.148-.262 2.913-.558.788-.306 1.459-.718 2.126-1.384.666-.667 1.079-1.335 1.384-2.126.296-.765.499-1.636.558-2.913.06-1.28.072-1.689.072-4.948 0-3.259-.014-3.667-.072-4.947-.06-1.277-.262-2.149-.558-2.913-.306-.789-.718-1.459-1.384-2.126C21.319 1.347 20.651.935 19.86.63c-.765-.297-1.636-.499-2.913-.558C15.667.012 15.26 0 12 0zm0 2.16c3.203 0 3.585.016 4.85.071 1.17.055 1.805.249 2.227.415.562.217.96.477 1.382.896.419.42.679.819.896 1.381.164.422.36 1.057.413 2.227.057 1.266.07 1.646.07 4.85s-.015 3.585-.074 4.85c-.061 1.17-.256 1.805-.421 2.227-.224.562-.479.96-.899 1.382-.419.419-.824.679-1.38.896-.42.164-1.065.36-2.235.413-1.274.057-1.649.07-4.859.07-3.211 0-3.586-.015-4.859-.074-1.171-.061-1.816-.256-2.236-.421-.569-.224-.96-.479-1.379-.899-.421-.419-.69-.824-.9-1.38-.165-.42-.359-1.065-.42-2.235-.045-1.26-.061-1.649-.061-4.844 0-3.196.016-3.586.061-4.861.061-1.17.255-1.814.42-2.234.21-.57.479-.96.9-1.381.419-.419.81-.689 1.379-.898.42-.166 1.051-.361 2.221-.421 1.275-.045 1.65-.06 4.859-.06zm0 3.678c-3.405 0-6.162 2.76-6.162 6.162 0 3.405 2.76 6.162 6.162 6.162 3.405 0 6.162-2.76 6.162-6.162 0-3.405-2.76-6.162-6.162-6.162zM12 16c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>`,

  Facebook: `<svg viewBox="0 0 24 24" fill="white" xmlns="http://www.w3.org/2000/svg" style="width:55%;height:55%"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>`,

  TikTok: `<svg viewBox="0 0 24 24" fill="white" xmlns="http://www.w3.org/2000/svg" style="width:58%;height:58%"><path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.27 6.27 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34l-.02-8.59a8.28 8.28 0 004.84 1.55V4.83a4.85 4.85 0 01-1.05-.14z"/></svg>`,

  YouTube: `<svg viewBox="0 0 24 24" fill="white" xmlns="http://www.w3.org/2000/svg" style="width:65%;height:65%"><path d="M23.495 6.205a3.007 3.007 0 00-2.088-2.088c-1.87-.501-9.396-.501-9.396-.501s-7.507-.01-9.396.501A3.007 3.007 0 00.527 6.205a31.247 31.247 0 00-.522 5.805 31.247 31.247 0 00.522 5.783 3.007 3.007 0 002.088 2.088c1.868.502 9.396.502 9.396.502s7.506 0 9.396-.502a3.007 3.007 0 002.088-2.088 31.247 31.247 0 00.5-5.783 31.247 31.247 0 00-.5-5.805zM9.609 15.601V8.408l6.264 3.602z"/></svg>`
}

// Full-color picker icons (larger, in modal)
const PLATFORM_PICKER_SVG = {
  Instagram: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" style="width:36px;height:36px;display:block;margin:0 auto 8px"><defs><linearGradient id="ig-pick" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stop-color="#f09433"/><stop offset="25%" stop-color="#e6683c"/><stop offset="50%" stop-color="#dc2743"/><stop offset="75%" stop-color="#cc2366"/><stop offset="100%" stop-color="#bc1888"/></linearGradient></defs><path fill="url(#ig-pick)" d="M12 0C8.74 0 8.333.015 7.053.072 5.775.132 4.905.333 4.14.63c-.789.306-1.459.717-2.126 1.384S.935 3.35.63 4.14C.333 4.905.131 5.775.072 7.053.012 8.333 0 8.74 0 12c0 3.259.014 3.668.072 4.948.06 1.277.261 2.148.558 2.913.306.788.717 1.459 1.384 2.126.667.666 1.336 1.079 2.126 1.384.766.296 1.636.499 2.913.558C8.333 23.988 8.74 24 12 24s3.667-.015 4.947-.072c1.277-.06 2.148-.262 2.913-.558.788-.306 1.459-.718 2.126-1.384.666-.667 1.079-1.335 1.384-2.126.296-.765.499-1.636.558-2.913.06-1.28.072-1.689.072-4.948 0-3.259-.014-3.667-.072-4.947-.06-1.277-.262-2.149-.558-2.913-.306-.789-.718-1.459-1.384-2.126C21.319 1.347 20.651.935 19.86.63c-.765-.297-1.636-.499-2.913-.558C15.667.012 15.26 0 12 0zm0 2.16c3.203 0 3.585.016 4.85.071 1.17.055 1.805.249 2.227.415.562.217.96.477 1.382.896.419.42.679.819.896 1.381.164.422.36 1.057.413 2.227.057 1.266.07 1.646.07 4.85s-.015 3.585-.074 4.85c-.061 1.17-.256 1.805-.421 2.227-.224.562-.479.96-.899 1.382-.419.419-.824.679-1.38.896-.42.164-1.065.36-2.235.413-1.274.057-1.649.07-4.859.07-3.211 0-3.586-.015-4.859-.074-1.171-.061-1.816-.256-2.236-.421-.569-.224-.96-.479-1.379-.899-.421-.419-.69-.824-.9-1.38-.165-.42-.359-1.065-.42-2.235-.045-1.26-.061-1.649-.061-4.844 0-3.196.016-3.586.061-4.861.061-1.17.255-1.814.42-2.234.21-.57.479-.96.9-1.381.419-.419.81-.689 1.379-.898.42-.166 1.051-.361 2.221-.421 1.275-.045 1.65-.06 4.859-.06zm0 3.678c-3.405 0-6.162 2.76-6.162 6.162 0 3.405 2.76 6.162 6.162 6.162 3.405 0 6.162-2.76 6.162-6.162 0-3.405-2.76-6.162-6.162-6.162zM12 16c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>`,

  Facebook: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" style="width:36px;height:36px;display:block;margin:0 auto 8px"><path fill="#1877F2" d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>`,

  TikTok: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" style="width:36px;height:36px;display:block;margin:0 auto 8px"><path fill="white" d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.27 6.27 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34l-.02-8.59a8.28 8.28 0 004.84 1.55V4.83a4.85 4.85 0 01-1.05-.14z"/></svg>`,

  YouTube: `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" style="width:36px;height:36px;display:block;margin:0 auto 8px"><path fill="#FF0000" d="M23.495 6.205a3.007 3.007 0 00-2.088-2.088c-1.87-.501-9.396-.501-9.396-.501s-7.507-.01-9.396.501A3.007 3.007 0 00.527 6.205a31.247 31.247 0 00-.522 5.805 31.247 31.247 0 00.522 5.783 3.007 3.007 0 002.088 2.088c1.868.502 9.396.502 9.396.502s7.506 0 9.396-.502a3.007 3.007 0 002.088-2.088 31.247 31.247 0 00.5-5.783 31.247 31.247 0 00-.5-5.805zM9.609 15.601V8.408l6.264 3.602z"/></svg>`
}

// ══════════════════════════════════════════
//  Toast
// ══════════════════════════════════════════
let _toastTimer = null
function toast(msg, type = 'success') {
  const el = document.getElementById('toast')
  el.textContent = msg
  el.className = `show ${type}`
  clearTimeout(_toastTimer)
  _toastTimer = setTimeout(() => { el.className = '' }, 3000)
}

// ══════════════════════════════════════════
//  Navigation
// ══════════════════════════════════════════
function navigate(pageId) {
  document.querySelectorAll('.nav-item').forEach(el =>
    el.classList.toggle('active', el.dataset.page === pageId)
  )
  document.querySelectorAll('.page').forEach(el =>
    el.classList.toggle('active', el.id === 'page-' + pageId)
  )
  if (pageId === 'connect')   renderAccounts()
  if (pageId === 'create')    { renderDrafts(); renderCaptionHistory() }
  if (pageId === 'analytics') { switchTab('analytics'); renderCalendar(); renderHistory() }
  if (pageId === 'dashboard') updateDashboardStats()
  if (pageId === 'builder')   { setTimeout(initCanvas, 50) }
  if (pageId === 'billing')   { setTimeout(renderBilling, 60) }
}

document.querySelectorAll('.nav-item').forEach(item =>
  item.addEventListener('click', () => navigate(item.dataset.page))
)

// ══════════════════════════════════════════
//  Tab switching (Analytics page)
// ══════════════════════════════════════════
function switchTab(tabId) {
  document.querySelectorAll('.tab-btn').forEach((btn, i) => {
    const ids = ['analytics', 'calendar', 'history']
    btn.classList.toggle('active', ids[i] === tabId)
  })
  document.querySelectorAll('.tab-panel').forEach(p =>
    p.classList.toggle('active', p.id === 'tab-' + tabId)
  )
  if (tabId === 'calendar') renderCalendar()
  if (tabId === 'history')  renderHistory()
}

// ══════════════════════════════════════════
//  Platform meta for mock data
// ══════════════════════════════════════════
const PLATFORM_META = {
  Instagram: {
    stat1Label:'Followers', stat2Label:'Reach', stat3Label:'Posts',
    mockStats: () => ({ stat1: fmtNum(randInt(5000,80000)), stat2: 'N/A', stat3: randInt(10,300) + ' posts' })
  },
  TikTok: {
    stat1Label:'Followers', stat2Label:'Engagement', stat3Label:'Last Post',
    mockStats: () => ({ stat1: fmtNum(randInt(3000,50000)), stat2: (Math.random()*8+4).toFixed(1)+'%', stat3: pick(['Leo','Jana','Juzi']) })
  },
  Facebook: {
    stat1Label:'Page Likes', stat2Label:'Reach Rate', stat3Label:'Last Post',
    mockStats: () => ({ stat1: fmtNum(randInt(1000,30000)), stat2: (Math.random()*3+1).toFixed(1)+'%', stat3: pick(['Leo','Jana','Wiki iliyopita']) })
  },
  YouTube: {
    stat1Label:'Subscribers', stat2Label:'Avg Views', stat3Label:'Last Video',
    mockStats: () => ({ stat1: fmtNum(randInt(500,20000)), stat2: fmtNum(randInt(200,15000)), stat3: pick(['Jana','Wiki hii','Wiki 2 zilizopita']) })
  }
}

function randInt(min,max) { return Math.floor(Math.random()*(max-min+1))+min }
function fmtNum(n) { return n>=1000 ? (n/1000).toFixed(1).replace('.0','')+'K' : String(n) }
function pick(arr) { return arr[Math.floor(Math.random()*arr.length)] }

// ══════════════════════════════════════════
//  Dashboard stats (from real DB)
// ══════════════════════════════════════════
function updateDashboardStats() {
  const accs   = accounts.getAll()
  const sched  = scheduled.upcoming()
  const draftList = drafts.getAll()
  const totalCaptions = draftList.length + scheduled.getAll().length

  set('dash-accounts',  accs.length)
  set('dash-scheduled', sched.length)
  set('dash-drafts',    draftList.length)
  set('dash-captions',  totalCaptions)

  setTxt('dash-accounts-sub',  accs.length > 0 ? `↑ ${accs.map(a=>a.platform).join(', ')}` : '— Bonyeza Connect')
  setTxt('dash-scheduled-sub', sched.length > 0 ? `↑ ${sched.length} inayokuja` : '— Panga post mpya')
  setTxt('dash-drafts-sub',    draftList.length > 0 ? `↑ ${draftList.length} zimehifadhiwa` : '— Create Content')

  // Update sidebar badge
  const badge = document.querySelector('[data-page="connect"] .nav-badge')
  if (badge) badge.textContent = accs.length
}

function set(id, val)    { const el = document.getElementById(id); if(el) el.textContent = val }
function setTxt(id, val) { const el = document.getElementById(id); if(el) el.textContent = val }

// ══════════════════════════════════════════
//  Connect Accounts — render
// ══════════════════════════════════════════
function renderAccounts() {
  const grid = document.getElementById('accounts-grid')
  const accs  = accounts.getAll()

  updateDashboardStats()

  if (accs.length === 0) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        <div class="empty-icon">🔗</div>
        <h3>Hakuna accounts zilizounganishwa</h3>
        <p>Bonyeza "+ Ongeza Platform" kuanza.</p>
        <button class="btn btn-primary" onclick="openConnectModal()">+ Unganisha Platform ya Kwanza</button>
      </div>`
    return
  }

  grid.innerHTML = accs.map(acc => {
    const meta  = PLATFORM_META[acc.platform] || PLATFORM_META.Instagram
    const stats = acc.stats || meta.mockStats()
    const icon  = PLATFORM_SVG[acc.platform]   || '📱'
    const css   = PLATFORM_CSS[acc.platform]   || 'ig'
    return `
      <div class="platform-card connected">
        <div class="platform-header">
          <div class="platform-logo ${css}">${icon}</div>
          <div class="platform-info">
            <div class="platform-name">${acc.platform}</div>
            <div class="platform-user">${acc.username}</div>
          </div>
          <span class="status-pill connected">● Connected</span>
        </div>
        <div class="platform-stats">
          <div class="pstat-item"><span class="pstat-value">${stats.stat1}</span>${meta.stat1Label}</div>
          <div class="pstat-item"><span class="pstat-value">${stats.stat2}</span>${meta.stat2Label}</div>
          <div class="pstat-item"><span class="pstat-value">${stats.stat3}</span>${meta.stat3Label}</div>
        </div>
        <button class="btn btn-ghost"
          style="width:100%; justify-content:center; color:var(--red)"
          onclick="disconnectAccount(${acc.id}, '${acc.platform}')">
          Disconnect
        </button>
      </div>`
  }).join('')
}

function refreshAccounts() { renderAccounts(); toast('✅ Accounts zimesasishwa!') }

function disconnectAccount(id, platform) {
  if (!confirm(`Unataka kutenganisha ${platform}?`)) return
  accounts.remove(id)
  renderAccounts()
  toast(`🔌 ${platform} imetenganishwa`, 'error')
}

// ══════════════════════════════════════════
//  Connect Modal
// ══════════════════════════════════════════
let _selectedPlatform = null

function openConnectModal() {
  _selectedPlatform = null
  document.getElementById('modal-form').style.display = 'none'
  document.getElementById('modal-username').value = ''

  const connected = accounts.getAll().map(a => a.platform)
  ;['Instagram','TikTok','Facebook','YouTube'].forEach(p => {
    const el  = document.getElementById('pick-' + p)
    const tag = el.querySelector('.picker-tag')
    if (connected.includes(p)) {
      el.classList.add('disabled'); el.classList.remove('chosen')
      tag.textContent = '✓ Connected'; tag.style.color = 'var(--green)'
    } else {
      el.classList.remove('disabled','chosen'); tag.textContent = ''
    }
  })
  document.getElementById('modal-connect').classList.add('open')
}

function closeConnectModal() {
  document.getElementById('modal-connect').classList.remove('open')
  _selectedPlatform = null
}

document.getElementById('modal-connect').addEventListener('click', e => {
  if (e.target === e.currentTarget) closeConnectModal()
})

function pickPlatform(platform) {
  if (accounts.getAll().map(a=>a.platform).includes(platform)) return

  // Platforms zenye real OAuth
  if (platform === 'Facebook')  { startFacebookOAuth();  return }
  if (platform === 'Instagram') { startInstagramOAuth(); return }
  if (platform === 'TikTok')    { startTikTokOAuth();    return }

  // Other platforms → mock username flow
  _selectedPlatform = platform
  document.querySelectorAll('.picker-item').forEach(el => el.classList.remove('chosen'))
  document.getElementById('pick-' + platform).classList.add('chosen')
  document.getElementById('modal-form').style.display = 'block'
  document.getElementById('modal-username').placeholder = '@username_wako'
  document.getElementById('modal-username').focus()
}

function cancelPick() {
  _selectedPlatform = null
  document.getElementById('modal-form').style.display = 'none'
  document.querySelectorAll('.picker-item').forEach(el => el.classList.remove('chosen'))
}

// ══════════════════════════════════════════
//  Real OAuth — shared helpers
// ══════════════════════════════════════════
function startOAuth(platform, ipcEvent, toastMsg) {
  const pick = document.getElementById('pick-' + platform)
  if (pick) {
    pick.innerHTML = `
      <span class="picker-emoji"><span class="spinner" style="width:24px;height:24px;border-width:3px"></span></span>
      <div class="picker-name">Inafungua...</div>
      <div class="picker-tag" style="color:var(--yellow)">Subiri browser</div>`
  }
  toast(toastMsg)
  ipcRenderer.send(ipcEvent)
}

function saveOAuthAccount(data) {
  // Hakuna fake numbers — null inaonyeshwa kama "—"
  const fmt = v => (v === null || v === undefined) ? '—' : fmtNum(v)

  let stats
  if (data.platform === 'Facebook') {
    stats = {
      stat1: fmt(data.fan_count),
      stat2: 'N/A',                                          // Reach inahitaji App Review
      stat3: data.last_post_text || '—'
    }
  } else if (data.platform === 'Instagram') {
    stats = {
      stat1: fmt(data.followers),
      stat2: 'N/A',                                          // Reach inahitaji App Review
      stat3: data.media_count != null ? `${data.media_count} posts` : '—'
    }
  } else if (data.platform === 'TikTok') {
    stats = {
      stat1: fmt(data.follower_count),
      stat2: data.likes_count != null ? fmtNum(data.likes_count) + ' likes' : 'N/A',
      stat3: data.video_count != null ? `${data.video_count} videos` : '—'
    }
  } else {
    // YouTube — bado mock
    const meta = PLATFORM_META[data.platform] || PLATFORM_META.Instagram
    stats = meta.mockStats()
  }

  accounts.add({
    platform:     data.platform,
    username:     data.username,
    user_id:      data.user_id,
    access_token: data.access_token,
    picture_url:  data.picture_url || null,
    stats
  })
}

function restorePickerCard(platform) {
  const pick = document.getElementById('pick-' + platform)
  if (!pick) return
  const isConnected = accounts.getAll().some(a => a.platform === platform)
  const oauthPlatforms = ['Facebook', 'Instagram', 'TikTok']
  const oauthBadge  = oauthPlatforms.includes(platform)
    ? `<div class="picker-tag" style="color:${isConnected ? 'var(--green)' : 'var(--accent-lit)'}; font-size:9px">${isConnected ? '✓ Connected' : '🔐 Real OAuth'}</div>`
    : `<div class="picker-tag" style="color:var(--green)">${isConnected ? '✓ Connected' : ''}</div>`
  pick.innerHTML = `
    <span class="picker-emoji">${PLATFORM_PICKER_SVG[platform] || '📱'}</span>
    <div class="picker-name">${platform}</div>
    ${oauthBadge}`
  if (isConnected) pick.classList.add('disabled')
}

// ── TikTok ───────────────────────────────────────────────────
function startTikTokOAuth() {
  closeConnectModal()
  startOAuth('TikTok', 'open-tiktok-auth', '🎵 Inafungua TikTok Login kwenye browser...')
}

ipcRenderer.on('tiktok-auth-success', (_event, data) => {
  restorePickerCard('TikTok')
  saveOAuthAccount(data)
  navigate('connect')
  toast('✅ TikTok imefanikiwa kuunganishwa!')
  updateDashboardStats()
})

ipcRenderer.on('tiktok-auth-error', (_event, message) => {
  restorePickerCard('TikTok')
  toast(`❌ TikTok: ${message}`, 'error')
})

// ── Facebook ─────────────────────────────────────────────────
function startFacebookOAuth() {
  closeConnectModal()
  startOAuth('Facebook', 'open-facebook-auth', '🌐 Inafungua Facebook Login kwenye browser...')
}

ipcRenderer.on('facebook-auth-success', (_event, data) => {
  restorePickerCard('Facebook')
  saveOAuthAccount(data)
  navigate('connect')
  toast('✅ Facebook imefanikiwa kuunganishwa!')
  updateDashboardStats()
})

ipcRenderer.on('facebook-auth-error', (_event, message) => {
  restorePickerCard('Facebook')
  toast(`❌ Facebook: ${message}`, 'error')
})

// ── Instagram — Instagram API with Instagram Login (hakuna Facebook Page) ──
function startInstagramOAuth() {
  closeConnectModal()
  startOAuth('Instagram', 'open-instagram-auth', 'Inafungua Instagram Login kwenye browser...')
}

ipcRenderer.on('instagram-auth-success', (_event, data) => {
  restorePickerCard('Instagram')
  saveOAuthAccount(data)
  navigate('connect')
  toast('✅ Instagram imefanikiwa kuunganishwa!')
  updateDashboardStats()
})

ipcRenderer.on('instagram-auth-error', (_event, message) => {
  restorePickerCard('Instagram')
  toast(`❌ Instagram: ${message}`, 'error')
})

function doConnect() {
  if (!_selectedPlatform) return
  const username = document.getElementById('modal-username').value.trim()
  if (!username) { toast('⚠️ Andika username kwanza', 'error'); return }

  const btn = document.getElementById('btn-do-connect')
  btn.disabled = true
  btn.innerHTML = '<span class="spinner"></span> Inaunganisha...'

  setTimeout(() => {
    const meta  = PLATFORM_META[_selectedPlatform]
    const stats = meta.mockStats()
    accounts.add({
      platform: _selectedPlatform,
      username: username.startsWith('@') ? username : '@' + username,
      stats
    })
    closeConnectModal()
    navigate('connect')
    toast(`✅ ${_selectedPlatform} imefanikiwa kuunganishwa!`)
    btn.disabled = false
    btn.innerHTML = '🔗 Unganisha'
  }, 1200)
}

// ══════════════════════════════════════════
//  Caption Generator — AI
// ══════════════════════════════════════════
const POST_TIMES = {
  Instagram: 'Saa 2 asubuhi (8:00 AM) · Saa 7 jioni (7:00 PM)',
  TikTok:    'Saa 1 jioni (7:00 PM) · Saa 3 usiku (9:00 PM)',
  Facebook:  'Saa 6 mchana (12:00 PM) · Saa 9 mchana (3:00 PM)',
  YouTube:   'Saa 9 asubuhi (3:00 PM) · Ijumaa na Jumamosi'
}

let _currentModel = 'claude-haiku-4-5-20251001'

function selectModel(modelId, btn) {
  _currentModel = modelId
  document.querySelectorAll('.model-pill').forEach(p => p.classList.remove('active'))
  btn.classList.add('active')
}

async function generateCaption() {
  const topic    = document.getElementById('inp-topic').value.trim()
  const platform = document.getElementById('inp-platform').value
  const niche    = document.getElementById('inp-niche').value
  const extra    = document.getElementById('inp-extra').value.trim()
  const s        = settings.get()
  const apiKey   = (s.api_key || '').trim()
  const language = s.language || 'Kiswahili'

  if (!topic) { toast('⚠️ Andika topic kwanza', 'error'); return }

  const creditResult = useCredits('caption', `Caption - ${topic.slice(0, 40)}`)
  if (!creditResult.ok) return

  const btn = document.getElementById('btn-generate')
  btn.disabled = true
  btn.innerHTML = '<span class="spinner"></span> AI inafikiria...'
  showOutput('', true)

  try {
    if (!apiKey) {
      await pause(1600)
      await typeWriter(buildDemoCaption(topic, platform, niche, language))
    } else {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
          model: _currentModel,
          max_tokens: 1200,
          messages: [{ role: 'user', content: buildPrompt(topic, platform, niche, extra, language) }]
        })
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err?.error?.message || `HTTP ${res.status}`)
      }

      const data = await res.json()
      await typeWriter(data.content[0].text)
    }

    showTimeSuggestion(platform)

    const caption = document.getElementById('output-text').textContent
    if (caption) {
      captionHistory.save({ topic, platform, niche, caption, type: 'generated' })
      if (s.auto_save) _pendingDraft = { topic, platform, niche, caption }
    }
  } catch (err) {
    showOutput(`❌ Hitilafu: ${err.message}\n\nHakikisha:\n• API key iko sahihi kwenye Settings\n• Una connection ya internet`, false)
  } finally {
    btn.disabled = false
    btn.innerHTML = '✨ Tengeneza Caption'
  }
}

function buildPrompt(topic, platform, niche, extra, language) {
  const langNote = language === 'Kiswahili'           ? 'Jibu KWA KISWAHILI PEKE YAKE.'
                 : language === 'English'              ? 'Answer IN ENGLISH ONLY.'
                 : 'Jibu kwa Kiswahili na English (bilingual).'

  return `Wewe ni mtaalamu wa social media marketing Afrika Mashariki.

Niandikia caption bora ya ${platform} kuhusu: "${topic}"
Niche: ${niche}
${extra ? `Maelezo zaidi: ${extra}` : ''}

Jibu kwa muundo huu kamili:

📝 CAPTION:
[Caption ya kuvutia na ya kibiashara — maneno 80-150, ongeza emojis]

#️⃣ HASHTAGS (30):
[Orodha hashtags 30 maalum kwa ${platform} na niche ya ${niche} — zote kwenye mstari mmoja]

⏰ WAKATI BORA:
[Saa nzuri 2 za kuposta kwa ${platform} — watazamaji Afrika Mashariki]

💡 USHAURI WA HARAKA:
[Ushauri mmoja wa vitendo wa kuongeza engagement — sentensi 1-2]

${langNote}`
}

function buildDemoCaption(topic, platform, niche, language) {
  const isEng  = language === 'English'
  const isBoth = language === 'Kiswahili + English'

  return `📝 CAPTION:
${isBoth ? `[SW] ` : ''}Ndoto kubwa zinaanza na hatua ndogo! 🚀✨

"${topic}" — hii ndiyo nguvu ya mabadiliko tunayoyahitaji leo. Kama mfanyabiashara, creator, au mtu anayetaka mabadiliko — kumbuka: mafanikio yanakuja kwa wale wanaochukua hatua SASA.${isBoth ? `\n\n[EN] Big dreams start with small steps! "${topic}" is the change we need today. Take action now — success belongs to those who move first!` : ''}

Drop comment: Ni hatua gani unayofanya leo? 👇

#️⃣ HASHTAGS (30):
#${niche}KE #${niche}TZ #BiasharaAfrica #ContentCreator #AfrikaInaweza #MafanikizoAfrica #DigitalAfrica #TanzaniaCreatives #KenyaBusiness #UgandaEntrepreneur #AfricanEntrepreneur #BusinessAfrica #SocialMediaAfrica #ContentMarketing #DigitalMarketing #AfricaRising #EastAfrica #NairobiLife #DarEsSalaam #KampalaCity #MaishaMazuri #JamiiYetu #MafanikizoYako #AfricaBusiness #CreativeAfrica #YouthAfrica #TechAfrica #GrowthMindset #SuccessAfrica #${niche}Africa

⏰ WAKATI BORA:
${POST_TIMES[platform] || 'Angalia analytics za account yako'}

💡 USHAURI WA HARAKA:
Ongeza swali mwishoni mwa kila caption — engagement inaongezeka kwa ~40% kwa platforms zote!

─────────────────────────────────────
⚠️  Demo Mode · Weka Claude API key kwenye Settings → kupata captions za kweli za AI`
}

// Typewriter animation
async function typeWriter(text) {
  const ph  = document.getElementById('output-placeholder')
  const out = document.getElementById('output-text')
  const act = document.getElementById('output-actions')

  ph.style.display  = 'none'
  out.style.display = 'block'
  out.textContent   = ''
  act.style.display = 'none'

  const CHUNK = 4
  for (let i = 0; i < text.length; i += CHUNK) {
    out.textContent = text.slice(0, i + CHUNK)
    out.scrollTop   = out.scrollHeight
    await new Promise(r => requestAnimationFrame(r))
  }
  out.textContent   = text
  act.style.display = 'flex'
  const refine = document.getElementById('refine-box')
  if (refine) refine.style.display = 'block'
}

function showOutput(text, loading) {
  const ph      = document.getElementById('output-placeholder')
  const out     = document.getElementById('output-text')
  const act     = document.getElementById('output-actions')
  const refine  = document.getElementById('refine-box')

  if (loading) {
    ph.style.display = 'flex'; ph.style.flexDirection = 'column'; ph.style.alignItems = 'center'
    ph.innerHTML = '<span class="spinner"></span><span style="margin-top:10px;color:var(--text-3);font-size:12px">AI inafikiria...</span>'
    out.style.display = 'none'; act.style.display = 'none'
    if (refine) refine.style.display = 'none'
    return
  }
  ph.style.display = 'none'; out.style.display = 'block'
  out.textContent  = text;   act.style.display = 'flex'
  if (refine) refine.style.display = 'block'
}

async function refineCaption() {
  const current = document.getElementById('output-text').textContent.trim()
  const instr   = document.getElementById('inp-refine').value.trim()

  if (!current) { toast('⚠️ Hakuna caption ya kurekebisha', 'error'); return }
  if (!instr)   { toast('⚠️ Andika maelekezo kwanza', 'error'); return }

  const s      = settings.get()
  const apiKey = (s.api_key || '').trim()
  const btn    = document.getElementById('btn-refine')

  btn.disabled = true
  btn.innerHTML = '<span class="spinner"></span>'
  showOutput('', true)

  try {
    let refined

    if (!apiKey) {
      await pause(1200)
      refined = `[DEMO] ${instr} — ${current.slice(0, 200)}...\n\n⚠️ Weka Claude API key kwenye Settings kupata matokeo halisi.`
    } else {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
          model: _currentModel,
          max_tokens: 1200,
          messages: [{
            role: 'user',
            content: `Rekebisha caption hii ya social media kulingana na maelekezo niliyoyatoa.

CAPTION YA SASA:
${current}

MAELEKEZO YA KUBORESHA:
${instr}

Rudisha caption iliyoboreshwa tu — muundo ule ule (Caption, Hashtags, Wakati Bora, Ushauri). Usiseme chochote kingine.`
          }]
        })
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err?.error?.message || `HTTP ${res.status}`)
      }

      const data = await res.json()
      refined = data.content[0].text
    }

    document.getElementById('inp-refine').value = ''
    await typeWriter(refined)
    showTimeSuggestion(document.getElementById('inp-platform').value)
    toast('✅ Caption imeboreshwa!')

    const topic2    = document.getElementById('inp-topic').value.trim()
    const platform2 = document.getElementById('inp-platform').value
    const niche2    = document.getElementById('inp-niche').value
    if (refined) {
      captionHistory.save({ topic: topic2 + ' (refined)', platform: platform2, niche: niche2, caption: refined, type: 'refined' })
      if (s.auto_save) _pendingDraft = { topic: topic2 + ' (refined)', platform: platform2, niche: niche2, caption: refined }
    }
  } catch (err) {
    showOutput(current, false)
    toast(`❌ Hitilafu: ${err.message}`, 'error')
  } finally {
    btn.disabled = false
    btn.innerHTML = '✏️ Rekebisha'
  }
}

function showTimeSuggestion(platform) {
  const el  = document.getElementById('time-suggest')
  const txt = document.getElementById('time-suggest-text')
  if (el && txt) {
    el.style.display = 'block'
    txt.innerHTML = `📱 <strong>${platform}</strong>: ${POST_TIMES[platform] || '—'}`
  }
}

// ══════════════════════════════════════════
//  Copy / Save / Schedule
// ══════════════════════════════════════════
let _pendingDraft = null

function copyCaption() {
  const text = document.getElementById('output-text').textContent
  if (!text) return
  navigator.clipboard.writeText(text).then(() => toast('📋 Caption imenakiliwa!'))
}

function saveDraft() {
  const topic   = document.getElementById('inp-topic').value.trim()
  const platform= document.getElementById('inp-platform').value
  const niche   = document.getElementById('inp-niche').value
  const caption = document.getElementById('output-text').textContent
  if (!caption) { toast('⚠️ Hakuna caption ya kuhifadhi', 'error'); return }
  drafts.save({ topic, platform, niche, caption })
  toast('💾 Draft imehifadhiwa!')
  renderDrafts()
  updateDashboardStats()
}

// ══════════════════════════════════════════
//  Schedule Modal
// ══════════════════════════════════════════
function openScheduleModal(prefillCaption) {
  // Populate platform dropdown from connected accounts
  const accs = accounts.getAll()
  const sel  = document.getElementById('sched-platform')
  const platforms = accs.length > 0
    ? accs.map(a => a.platform)
    : ['Instagram','TikTok','Facebook','YouTube']

  sel.innerHTML = platforms.map(p =>
    `<option value="${p}">${p}</option>`
  ).join('')

  // Pre-fill caption from generator if available
  const caption = prefillCaption
    || document.getElementById('output-text')?.textContent
    || ''
  document.getElementById('sched-caption').value = caption.slice(0, 500)

  // Set default date = tomorrow
  const tomorrow = new Date()
  tomorrow.setDate(tomorrow.getDate() + 1)
  document.getElementById('sched-date').value = tomorrow.toISOString().split('T')[0]
  document.getElementById('sched-time').value = '08:00'

  document.getElementById('modal-schedule').classList.add('open')
}

function closeScheduleModal() {
  document.getElementById('modal-schedule').classList.remove('open')
}

document.getElementById('modal-schedule').addEventListener('click', e => {
  if (e.target === e.currentTarget) closeScheduleModal()
})

function doSchedule() {
  const platform = document.getElementById('sched-platform').value
  const date     = document.getElementById('sched-date').value
  const time     = document.getElementById('sched-time').value
  const caption  = document.getElementById('sched-caption').value.trim()

  if (!date) { toast('⚠️ Chagua tarehe', 'error'); return }
  if (!caption) { toast('⚠️ Andika caption ya post', 'error'); return }

  const scheduled_at = new Date(`${date}T${time}:00`).toISOString()
  const topic = caption.slice(0, 50) + (caption.length > 50 ? '...' : '')

  scheduled.add({ platform, scheduled_at, caption, topic })

  closeScheduleModal()
  updateDashboardStats()
  toast(`✅ Post imepangwa — ${platform} · ${new Date(scheduled_at).toLocaleDateString('sw-TZ', {day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}`)

  // Navigate to calendar tab
  navigate('analytics')
  setTimeout(() => switchTab('calendar'), 100)
}

// ══════════════════════════════════════════
//  KIE AI — Media Generation
// ══════════════════════════════════════════
let _kieActiveTab   = 'video'
let _kieCurrentUrl  = null
let _kieCurrentType = null
let _kiePollingTimer = null

function switchMediaTab(tab) {
  _kieActiveTab = tab
  document.getElementById('tab-video')?.classList.toggle('active', tab === 'video')
  document.getElementById('tab-image')?.classList.toggle('active', tab === 'image')
  document.getElementById('kie-video-opts').style.display = tab === 'video' ? 'flex' : 'none'
  document.getElementById('kie-image-opts').style.display = tab === 'image' ? 'block' : 'none'
  const btn = document.getElementById('btn-kie-generate')
  if (btn) btn.innerHTML = tab === 'video' ? '🎬 Tengeneza Video' : '🖼️ Tengeneza Image'
  const promptEl = document.getElementById('kie-prompt')
  if (promptEl) promptEl.placeholder = tab === 'video'
    ? 'Mfano: Mwanamke anafanya biashara ya vitenge, mwanga wa jua la asubuhi, Afrika Mashariki...'
    : 'Mfano: Picha ya mtaalamu wa biashara akiwa ofisini, mwanga wa asili, 4K realistic...'
}

async function generateKieMedia() {
  const prompt = document.getElementById('kie-prompt').value.trim()
  if (!prompt) { toast('⚠️ Andika maelezo ya media kwanza', 'error'); return }

  const kieAction = _kieActiveTab === 'video' ? 'video' : 'image'
  const creditResult = useCredits(kieAction, `${kieAction === 'video' ? 'Video' : 'Image'} - ${prompt.slice(0, 40)}`)
  if (!creditResult.ok) return

  if (_kiePollingTimer) { clearTimeout(_kiePollingTimer); _kiePollingTimer = null }

  const btn = document.getElementById('btn-kie-generate')
  btn.disabled = true
  btn.innerHTML = '<span class="spinner"></span> Inatuma...'

  _showKieProgress('Inatuma ombi kwa KIE AI...')

  try {
    let result
    if (_kieActiveTab === 'video') {
      const aspectRatio = document.getElementById('kie-ratio')?.value    || '9:16'
      const duration    = parseInt(document.getElementById('kie-duration')?.value || '5')
      console.log('[KIE-UI] invoking kie-generate-video', { prompt: prompt.slice(0,40), aspectRatio, duration })
      result = await ipcRenderer.invoke('kie-generate-video', { prompt, aspectRatio, duration })
    } else {
      const size = document.getElementById('kie-size')?.value || '1:1'
      console.log('[KIE-UI] invoking kie-generate-image', { prompt: prompt.slice(0,40), size })
      result = await ipcRenderer.invoke('kie-generate-image', { prompt, size })
    }

    console.log('[KIE-UI] generate result:', result)
    btn.innerHTML = _kieActiveTab === 'video' ? '🎬 Tengeneza Video' : '🖼️ Tengeneza Image'

    if (!result.ok) throw new Error(result.error)

    _showKieProgress(_kieActiveTab === 'video'
      ? 'Seedance 2.0 inatengeneza video... (dakika 1–3)'
      : 'GPT Image 2 inatengeneza picha... (sekunde 20–60)')
    _startKiePoll(result.taskId, result.type, 0)

  } catch (err) {
    console.error('[KIE-UI] generate error:', err.message)
    btn.disabled = false
    btn.innerHTML = _kieActiveTab === 'video' ? '🎬 Tengeneza Video' : '🖼️ Tengeneza Image'
    _hideKieResult()
    toast(`❌ KIE AI: ${err.message}`, 'error')
  }
}

function _startKiePoll(taskId, type, attempts) {
  if (attempts > 80) {
    document.getElementById('btn-kie-generate').disabled = false
    _hideKieResult()
    toast('⏱️ Imechukua muda mrefu — jaribu tena', 'error')
    return
  }

  _kiePollingTimer = setTimeout(async () => {
    try {
      const status = await ipcRenderer.invoke('kie-check-status', { taskId, type })
      console.log(`[KIE-UI] poll #${attempts + 1} →`, JSON.stringify(status))

      if (status.done) {
        document.getElementById('btn-kie-generate').disabled = false
        if (status.success && status.urls?.length > 0) {
          console.log('[KIE-UI] result URL:', status.urls[0])
          _showKieResult(status.urls[0], type)
          toast(type === 'video' ? '🎬 Video iko tayari!' : '🖼️ Image iko tayari!')
        } else {
          console.error('[KIE-UI] generation failed:', status.error)
          _hideKieResult()
          toast(`❌ ${status.error || 'Imeshindwa kutengeneza'}`, 'error')
        }
      } else {
        const stateLabels = { waiting: 'Inasubiri...', queuing: 'Kwenye foleni...', generating: 'Inatengeneza...' }
        const label = stateLabels[status.state] || 'Inafanya kazi...'
        const prog  = status.progress ? ` ${status.progress}%` : ''
        _showKieProgress(`${label}${prog}`)
        _startKiePoll(taskId, type, attempts + 1)
      }
    } catch (err) {
      console.error(`[KIE-UI] poll #${attempts + 1} error:`, err.message)
      _startKiePoll(taskId, type, attempts + 1)
    }
  }, 3000)
}

function _showKieProgress(msg) {
  document.getElementById('kie-result').style.display   = 'block'
  document.getElementById('kie-progress').style.display = 'block'
  document.getElementById('kie-output').style.display   = 'none'
  document.getElementById('kie-progress-text').textContent = msg
}

function _hideKieResult() {
  document.getElementById('kie-result').style.display = 'none'
}

function _showKieResult(url, type) {
  _kieCurrentUrl  = url
  _kieCurrentType = type

  document.getElementById('kie-result').style.display   = 'block'
  document.getElementById('kie-progress').style.display = 'none'
  document.getElementById('kie-output').style.display   = 'block'

  const preview = document.getElementById('kie-media-preview')
  if (type === 'video') {
    preview.innerHTML = `
      <video controls autoplay muted loop>
        <source src="${url}" type="video/mp4">
      </video>`
  } else {
    preview.innerHTML = `<img src="${url}" alt="Generated Image">`
  }
}

function downloadKieMedia() {
  if (!_kieCurrentUrl) return
  ipcRenderer.send('kie-download', _kieCurrentUrl)
}

function copyKieUrl() {
  if (!_kieCurrentUrl) return
  navigator.clipboard.writeText(_kieCurrentUrl)
    .then(() => toast('🔗 URL imenakiliwa!'))
}

function postKieToIG() {
  if (!_kieCurrentUrl) return
  const label = _kieCurrentType === 'video' ? 'VIDEO' : 'IMAGE'
  openScheduleModal(`[KIE AI ${label}] ${_kieCurrentUrl}\n\nOngeza caption hapa...`)
}

// Quick schedule from Create Content page
function schedulePost() {
  const caption = document.getElementById('output-text')?.textContent || ''
  openScheduleModal(caption)
}

// ══════════════════════════════════════════
//  Calendar — render scheduled posts
// ══════════════════════════════════════════
function renderCalendar() {
  const list    = document.getElementById('calendar-list')
  const label   = document.getElementById('cal-month-label')
  const countEl = document.getElementById('cal-count-label')
  const upcoming = scheduled.upcoming()

  if (label) {
    const now = new Date()
    label.textContent = now.toLocaleDateString('sw-TZ', { month: 'long', year: 'numeric' })
  }
  if (countEl) countEl.textContent = `${upcoming.length} post${upcoming.length !== 1 ? 's' : ''} zilizopangwa`

  if (upcoming.length === 0) {
    list.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📅</div>
        <h3>Hakuna posts zilizopangwa</h3>
        <p>Tengeneza caption, kisha bonyeza "Panga Post" kuiweka kwenye kalenda.</p>
        <button class="btn btn-primary" onclick="openScheduleModal()">+ Panga Post Mpya</button>
      </div>`
    return
  }

  list.innerHTML = upcoming.map(post => {
    const dt    = fmtScheduled(post.scheduled_at)
    const emoji = PLATFORM_PICKER_SVG[post.platform] || '📱'
    const prev  = (post.caption || '').slice(0, 100) + '...'
    return `
      <div class="schedule-item">
        <div class="schedule-date-block">
          <div class="schedule-day">${dt.day}</div>
          <div class="schedule-month">${dt.month}</div>
        </div>
        <div class="schedule-body">
          <div class="schedule-title">${emoji} ${post.platform} · ${dt.time}</div>
          <div class="schedule-meta">${post.topic || 'Post iliyopangwa'}</div>
          <div class="schedule-preview">${prev}</div>
        </div>
        <div style="display:flex; flex-direction:column; gap:6px; align-items:flex-end">
          <span class="schedule-status status-pending">⏳ Pending</span>
          <button class="btn btn-ghost" style="font-size:11px; padding:4px 10px; color:var(--red)"
            onclick="cancelScheduled(${post.id})">Futa</button>
        </div>
      </div>`
  }).join('')
}

function cancelScheduled(id) {
  scheduled.remove(id)
  renderCalendar()
  updateDashboardStats()
  toast('🗑️ Post iliyopangwa imefutwa', 'error')
}

// ══════════════════════════════════════════
//  History — past posts (mock + real)
// ══════════════════════════════════════════
function renderHistory() {
  const list = document.getElementById('history-list')
  const past = scheduled.past()

  const MOCK_HISTORY = [
    { platform:'TikTok',    topic:'"5 Siri za Biashara Tanzania"', date:'Aprili 20, 2026', likes:'3.8K', views:'42K', comments:'240' },
    { platform:'Instagram', topic:'"Sunset ya Zanzibar 🌅"',       date:'Aprili 18, 2026', likes:'2.1K', views:'18K', comments:'89' },
    { platform:'Facebook',  topic:'"Mapishi ya Pilau ya Asili"',    date:'Aprili 15, 2026', likes:'870',  views:'9K',  comments:'156' },
    { platform:'Instagram', topic:'"Biashara ya Online 2026"',      date:'Aprili 10, 2026', likes:'1.4K', views:'12K', comments:'67' },
  ]

  const realPast = past.map(p => ({
    platform: p.platform,
    topic:    p.topic || 'Post iliyopita',
    date:     fmtDate(p.scheduled_at),
    likes:    fmtNum(randInt(100, 5000)),
    views:    fmtNum(randInt(500, 50000)),
    comments: String(randInt(10, 300))
  }))

  const allHistory = [...realPast, ...MOCK_HISTORY]

  if (allHistory.length === 0) {
    list.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">🕐</div>
        <h3>Historia ni tupu</h3>
        <p>Posts zako zilizopita zitaonekana hapa.</p>
      </div>`
    return
  }

  list.innerHTML = allHistory.map(h => {
    const icon = PLATFORM_SVG[h.platform] || '📱'
    const css  = PLATFORM_CSS[h.platform] || 'ig'
    return `
      <div class="history-item">
        <div class="history-platform-badge platform-logo ${css}">${icon}</div>
        <div class="history-body">
          <div class="history-title">${h.topic}</div>
          <div class="history-date">📅 ${h.date}</div>
        </div>
        <div class="history-stats">
          <div class="hstat"><span>❤️ ${h.likes}</span>Likes</div>
          <div class="hstat"><span>👁 ${h.views}</span>Views</div>
          <div class="hstat"><span>💬 ${h.comments}</span>Comments</div>
        </div>
      </div>`
  }).join('')
}

// ══════════════════════════════════════════
//  Drafts — render
// ══════════════════════════════════════════
function renderDrafts() {
  const list    = document.getElementById('drafts-list')
  const countEl = document.getElementById('drafts-count')
  const all     = drafts.getAll()

  if (countEl) countEl.textContent = `${all.length} draft${all.length !== 1 ? 's' : ''}`

  if (all.length === 0) {
    list.innerHTML = `
      <div class="empty-state" style="padding:30px">
        <div class="empty-icon">📝</div>
        <p>Drafts zako zitaonekana hapa. Bonyeza "Hifadhi Draft" baada ya kutengeneza caption.</p>
      </div>`
    return
  }

  list.innerHTML = all.map(d => {
    const date    = new Date(d.created_at).toLocaleDateString('sw-TZ', { day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' })
    const preview = (d.caption || '').slice(0, 80) + '...'
    return `
      <div class="draft-item">
        <div class="draft-meta">
          <div class="draft-topic">${d.topic || '(Bila kichwa)'}</div>
          <div class="draft-info">${d.platform} · ${d.niche} · ${date}</div>
          <div style="font-size:12px; color:var(--text-3); margin-top:4px">${preview}</div>
        </div>
        <div class="draft-actions">
          <button class="btn btn-ghost" style="font-size:11px; padding:5px 10px" onclick="loadDraft(${d.id})">Fungua</button>
          <button class="btn btn-ghost" style="font-size:11px; padding:5px 10px; color:var(--red)" onclick="deleteDraft(${d.id})">Futa</button>
        </div>
      </div>`
  }).join('')
}

function loadDraft(id) {
  const draft = drafts.getAll().find(d => d.id === id)
  if (!draft) return
  document.getElementById('inp-topic').value    = draft.topic    || ''
  document.getElementById('inp-platform').value = draft.platform || 'Instagram'
  document.getElementById('inp-niche').value    = draft.niche    || 'Business'
  showOutput(draft.caption, false)
  document.getElementById('main').scrollTo({ top: 0, behavior: 'smooth' })
  toast('📂 Draft imefunguliwa!')
}

function deleteDraft(id) {
  drafts.remove(id)
  renderDrafts()
  updateDashboardStats()
  toast('🗑️ Draft imefutwa', 'error')
}

// ══════════════════════════════════════════
//  Templates
// ══════════════════════════════════════════
const TEMPLATE_TOPICS = {
  Travel:   'Uzuri wa Afrika Mashariki — Beach, Safari na Utamaduni wa kipekee',
  Food:     'Mapishi ya jadi ya Tanzania yanayopendeza kila mtu',
  Business: 'Jinsi ya kuanza biashara ya online kwa mtaji mdogo Tanzania',
  Fashion:  'African fashion trends zinazovutia dunia nzima 2026',
  Tech:     'Tech solutions za kisasa kwa matatizo ya Afrika'
}

function useTemplate(niche) {
  document.getElementById('inp-niche').value = niche
  document.getElementById('inp-topic').value = TEMPLATE_TOPICS[niche] || ''
  navigate('create')
  document.getElementById('inp-topic').focus()
}

// ══════════════════════════════════════════
//  Settings
// ══════════════════════════════════════════
function saveSettings() {
  const key      = document.getElementById('inp-api-key').value.trim()
  const language = document.getElementById('inp-language')?.value || 'Kiswahili'
  settings.update({ api_key: key, language })
  toast('✅ Mabadiliko yamehifadhiwa!')
}

// saveApiKey kept for backward compat
function saveApiKey() { saveSettings() }

// ══════════════════════════════════════════
//  Init
// ══════════════════════════════════════════
window.addEventListener('DOMContentLoaded', () => {
  const s = settings.get()

  // Load saved API key
  const inp = document.getElementById('inp-api-key')
  if (inp && s.api_key) inp.value = s.api_key

  // Load saved language
  const lang = document.getElementById('inp-language')
  if (lang && s.language) lang.value = s.language

  // Load saved model
  if (s.model) {
    _currentModel = s.model
    document.querySelectorAll('.model-pill').forEach(p => p.classList.remove('active'))
    if (s.model.includes('sonnet')) {
      document.getElementById('pill-sonnet')?.classList.add('active')
    } else {
      document.getElementById('pill-haiku')?.classList.add('active')
    }
  }

  // Render initial data
  renderAccounts()
  renderDrafts()
  renderCaptionHistory()
  updateDashboardStats()
  _updateAutoCount()
})

// Save selected model to settings when changed
function selectModel(modelId, btn) {
  _currentModel = modelId
  document.querySelectorAll('.model-pill').forEach(p => p.classList.remove('active'))
  btn.classList.add('active')
  settings.update({ model: modelId })
}

// ══════════════════════════════════════════
//  POST BUILDER — HTML5 Canvas + Drag & Drop
// ══════════════════════════════════════════
let _canvas, _ctx
let _canvasW = 1080, _canvasH = 1080
let _bgType  = 'color'
let _bgImage = null
let _textAlign = 'center'
let _autoFolderFiles = []

// Drag state
let _textX = null, _textY = null
let _dragging = false, _dragOffX = 0, _dragOffY = 0

function initCanvas() {
  _canvas = document.getElementById('post-canvas')
  if (!_canvas) return
  _ctx = _canvas.getContext('2d')
  _textX = _canvasW / 2
  _textY = _canvasH / 2

  _canvas.addEventListener('mousedown', _onMouseDown)
  _canvas.addEventListener('mousemove', _onMouseMove)
  _canvas.addEventListener('mouseup',   _onMouseUp)
  _canvas.style.cursor = 'grab'
  updateCanvasPreview()
}

function _canvasCoords(e) {
  const rect  = _canvas.getBoundingClientRect()
  return {
    x: (e.clientX - rect.left) * (_canvasW / rect.width),
    y: (e.clientY - rect.top)  * (_canvasH / rect.height)
  }
}

function _isNearText(cx, cy) {
  if (_textX === null) return false
  const size  = parseInt(document.getElementById('canvas-font-size')?.value || '60')
  const text  = document.getElementById('canvas-text')?.value || ''
  const font  = document.getElementById('canvas-font')?.value || 'Arial'
  _ctx.font   = `bold ${size}px ${font}`
  const w     = _ctx.measureText(text).width
  const tx    = _textAlign === 'center' ? _textX - w/2 : _textAlign === 'right' ? _textX - w : _textX
  return cx >= tx - 30 && cx <= tx + w + 30 && cy >= _textY - size - 10 && cy <= _textY + 20
}

function _onMouseDown(e) {
  const { x, y } = _canvasCoords(e)
  if (_isNearText(x, y)) {
    _dragging  = true
    _dragOffX  = x - _textX
    _dragOffY  = y - _textY
    _canvas.style.cursor = 'grabbing'
  }
}

function _onMouseMove(e) {
  if (!_dragging) return
  const { x, y } = _canvasCoords(e)
  _textX = x - _dragOffX
  _textY = y - _dragOffY
  updateCanvasPreview()
}

function _onMouseUp() {
  _dragging = false
  _canvas.style.cursor = 'grab'
}

function setTextAlign(a) {
  _textAlign = a
  updateCanvasPreview()
}

function setCanvasSize(w, h) {
  _canvasW = w; _canvasH = h
  if (_canvas) { _canvas.width = w; _canvas.height = h }
  updateCanvasPreview()
}

function setTextAlign(a) { _textAlign = a }
function setTextPos(p) {
  _textY = p === 'top' ? _canvasH * 0.15 : p === 'bottom' ? _canvasH * 0.85 : _canvasH / 2
  updateCanvasPreview()
}

function switchBgTab(tab) {
  ['color','image','ai'].forEach(t => {
    document.getElementById('bg-tab-'  + t)?.classList.toggle('active', t === tab)
    const panel = document.getElementById('bg-panel-' + t)
    if (panel) panel.style.display = t === tab ? 'block' : 'none'
  })
  _bgType = tab
  updateCanvasPreview()
}

function applyBgColor() { updateCanvasPreview() }

function loadBgImage(event) {
  const file = event.target.files[0]
  if (!file) return
  const reader = new FileReader()
  reader.onload = e => {
    const img = new Image()
    img.onload = () => { _bgImage = img; updateCanvasPreview() }
    img.src = e.target.result
  }
  reader.readAsDataURL(file)
}

function showFolderImages(event) {
  const files = Array.from(event.target.files)
  const grid  = document.getElementById('folder-grid')
  grid.innerHTML = ''
  files.forEach(file => {
    const reader = new FileReader()
    reader.onload = e => {
      const div = document.createElement('div')
      div.style.cssText = 'cursor:pointer; border-radius:6px; overflow:hidden; border:2px solid transparent; transition:all 0.2s'
      div.innerHTML = `<img src="${e.target.result}" style="width:100%; height:70px; object-fit:cover; display:block">`
      div.onclick = () => {
        const img = new Image()
        img.onload = () => { _bgImage = img; updateCanvasPreview() }
        img.src = e.target.result
        grid.querySelectorAll('div').forEach(d => d.style.borderColor = 'transparent')
        div.style.borderColor = 'var(--accent)'
      }
      grid.appendChild(div)
    }
    reader.readAsDataURL(file)
  })
}

function updateCanvasPreview() {
  if (!_ctx) { initCanvas(); return }
  const w = _canvasW, h = _canvasH
  _ctx.clearRect(0, 0, w, h)

  if (_bgType === 'color') {
    const c1  = document.getElementById('bg-color-solid')?.value || '#020308'
    const c2  = document.getElementById('bg-color-grad2')?.value || '#0d1425'
    const dir = document.getElementById('bg-grad-dir')?.value    || 'to bottom right'
    let gx1 = 0, gy1 = 0, gx2 = w, gy2 = h
    if (dir === 'to bottom') { gx2 = 0; }
    if (dir === 'to right')  { gy2 = 0; }
    const grad = _ctx.createLinearGradient(gx1, gy1, gx2, gy2)
    grad.addColorStop(0, c1)
    grad.addColorStop(1, c2)
    _ctx.fillStyle = grad
    _ctx.fillRect(0, 0, w, h)
  } else if (_bgImage) {
    _ctx.drawImage(_bgImage, 0, 0, w, h)
  } else {
    _ctx.fillStyle = '#020308'
    _ctx.fillRect(0, 0, w, h)
  }

  const text  = document.getElementById('canvas-text')?.value?.trim()
  const font  = document.getElementById('canvas-font')?.value    || 'Arial'
  const size  = parseInt(document.getElementById('canvas-font-size')?.value || '60')
  const color = document.getElementById('canvas-text-color')?.value || '#ffffff'

  if (text) {
    _ctx.fillStyle    = color
    _ctx.font         = `bold ${size}px ${font}`
    _ctx.textAlign    = _textAlign
    _ctx.textBaseline = 'middle'
    _ctx.shadowColor  = 'rgba(0,0,0,0.75)'
    _ctx.shadowBlur   = 14
    _ctx.shadowOffsetX = 2; _ctx.shadowOffsetY = 2

    const cx = _textX ?? (
      _textAlign === 'left' ? 80 : _textAlign === 'right' ? w - 80 : w / 2
    )
    const cy = _textY ?? h / 2

    const maxW = w - 160
    const words = text.split(' ')
    let line = '', lines = []
    for (const word of words) {
      const test = line + (line ? ' ' : '') + word
      if (_ctx.measureText(test).width > maxW && line) { lines.push(line); line = word }
      else line = test
    }
    lines.push(line)

    const lineH  = size * 1.25
    const startY = cy - ((lines.length - 1) * lineH) / 2
    lines.forEach((l, i) => _ctx.fillText(l, cx, startY + i * lineH, maxW))

    _ctx.shadowBlur = 0; _ctx.shadowOffsetX = 0; _ctx.shadowOffsetY = 0

    // Draw drag handle ring around text when hovering
    if (!_dragging) {
      const tw = _ctx.measureText(lines[0]).width
      _ctx.strokeStyle = 'rgba(0,212,255,0.4)'
      _ctx.lineWidth   = 1.5
      _ctx.setLineDash([6, 4])
      const bx = _textAlign === 'center' ? cx - tw/2 - 10 : _textAlign === 'right' ? cx - tw - 10 : cx - 10
      _ctx.strokeRect(bx, startY - size * 0.8, tw + 20, lines.length * lineH + 4)
      _ctx.setLineDash([])
    }
  }
}

function handleCanvasClick(event) {
  if (!_canvas) return
  const rect  = _canvas.getBoundingClientRect()
  const scaleX = _canvasW / rect.width
  const scaleY = _canvasH / rect.height
  const cx = (event.clientX - rect.left) * scaleX
  const cy = (event.clientY - rect.top)  * scaleY
  const rel = cy / _canvasH
  _textPos = rel < 0.33 ? 'top' : rel > 0.66 ? 'bottom' : 'center'
  updateCanvasPreview()
}

async function generateAIBackground() {
  const prompt = document.getElementById('bg-ai-prompt')?.value.trim()
  if (!prompt) { toast('⚠️ Andika maelezo ya background kwanza', 'error'); return }

  const btn = document.getElementById('btn-bg-ai')
  btn.disabled = true
  btn.innerHTML = '<span class="spinner"></span> Inatengeneza...'

  try {
    const result = await ipcRenderer.invoke('kie-generate-image', { prompt, size: '1:1' })
    if (!result.ok) throw new Error(result.error)

    let attempts = 0
    const poll = async () => {
      const status = await ipcRenderer.invoke('kie-check-status', { taskId: result.taskId, type: 'image' })
      if (status.done && status.success && status.urls?.[0]) {
        const img = new Image()
        img.crossOrigin = 'anonymous'
        img.onload = () => { _bgImage = img; _bgType = 'image'; updateCanvasPreview(); toast('✅ Background imetengenezwa na AI!') }
        img.onerror = () => toast('⚠️ Imepata URL lakini haikuweza kupakia', 'error')
        img.src = status.urls[0]
      } else if (status.done) {
        throw new Error(status.error || 'Imeshindwa')
      } else if (attempts++ < 60) {
        setTimeout(poll, 3000)
        return
      }
      btn.disabled = false
      btn.innerHTML = '✦ Tengeneza na AI'
    }
    await poll()
  } catch (err) {
    toast(`❌ AI Background: ${err.message}`, 'error')
    btn.disabled = false
    btn.innerHTML = '✦ Tengeneza na AI'
  }
}

function downloadCanvas() {
  if (!_canvas) return
  const link = document.createElement('a')
  link.download = `acs-post-${Date.now()}.png`
  link.href = _canvas.toDataURL('image/png')
  link.click()
  toast('✅ Post imehifadhiwa kama PNG!')
}

function postBuilderToSchedule() {
  if (!_canvas) return
  const dataUrl = _canvas.toDataURL('image/png')
  openScheduleModal(`[POST BUILDER IMAGE] ${dataUrl.slice(0,60)}...\n\nOngeza caption hapa...`)
}

function postBuilderToIG() {
  if (!_canvas) return
  toast('💡 Pakua picha kwanza, kisha posta IG moja kwa moja', 'info')
  downloadCanvas()
}

// ══════════════════════════════════════════
//  AUTO SCHEDULER — Settings UI
// ══════════════════════════════════════════
function setAutoFolder(event) {
  _autoFolderFiles = Array.from(event.target.files)
  const el = document.getElementById('auto-folder-status')
  if (el) el.textContent = `✅ Picha ${_autoFolderFiles.length} zimechaguliwa`
  toast(`📁 Picha ${_autoFolderFiles.length} zimechaguliwa`)
}

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('input[name="auto-source"]').forEach(r => {
    r.addEventListener('change', () => {
      const v = document.querySelector('input[name="auto-source"]:checked')?.value
      document.getElementById('auto-folder-section').style.display = v === 'folder' ? 'block' : 'none'
      document.getElementById('auto-ai-section').style.display     = v === 'ai'     ? 'block' : 'none'
    })
  })
  document.querySelectorAll('input[name="auto-caption"]').forEach(r => {
    r.addEventListener('change', () => {
      const v = document.querySelector('input[name="auto-caption"]:checked')?.value
      document.getElementById('auto-template-section').style.display = v === 'template' ? 'block' : 'none'
    })
  })
  initCanvas()
})

async function toggleAutoPost() {
  const tog  = document.getElementById('auto-toggle')
  const isOn = tog?.classList.toggle('on')
  const label = document.getElementById('auto-status-label')
  if (label) {
    label.textContent = isOn ? 'IMEWASHWA' : 'IMEZIMWA'
    label.style.color = isOn ? 'var(--green)' : 'var(--red)'
  }

  if (isOn) {
    await saveAutoSettings(true)
  } else {
    await ipcRenderer.invoke('scheduler-stop')
    toast('⚠️ Auto Post imezimwa', 'error')
  }
}

async function saveAutoSettings(startNow = false) {
  const freq        = document.getElementById('auto-frequency')?.value    || 'daily'
  const time        = document.getElementById('auto-time')?.value         || '08:00'
  const platform    = document.getElementById('auto-platform')?.value     || 'Instagram'
  const source      = document.querySelector('input[name="auto-source"]:checked')?.value   || 'ai'
  const captionMode = document.querySelector('input[name="auto-caption"]:checked')?.value  || 'ai'
  const template    = document.getElementById('auto-caption-template')?.value || ''
  const aiPrompt    = document.getElementById('auto-ai-prompt')?.value        || ''

  const cfg = { freq, time, platform, source, captionMode, template, aiPrompt, enabled: startNow }
  settings.update({ auto_post: cfg })

  if (startNow) {
    const result = await ipcRenderer.invoke('scheduler-start', cfg)
    if (result.ok) {
      toast(`✅ Auto Post imewashwa! (${result.expr})`)
    } else {
      toast(`❌ Hitilafu: ${result.error}`, 'error')
      document.getElementById('auto-toggle')?.classList.remove('on')
      return
    }
  } else {
    toast('✅ Mipangilio imehifadhiwa!')
  }

  const nextEl = document.getElementById('auto-next-label')
  if (nextEl && time) {
    const now = new Date()
    const [hh, mm] = time.split(':')
    const next = new Date()
    next.setHours(parseInt(hh), parseInt(mm), 0, 0)
    if (next <= now) next.setDate(next.getDate() + (freq === 'weekly' ? 7 : 1))
    nextEl.textContent = next.toLocaleDateString('sw-TZ', { weekday:'short', hour:'2-digit', minute:'2-digit' })
  }

  _updateAutoCount()
}

function _updateAutoCount() {
  const hist = captionHistory.getAll().filter(c => c.type === 'auto')
  const el   = document.getElementById('auto-count-label')
  if (el) el.textContent = hist.length
}

// Listen for cron auto-post results
ipcRenderer.on('auto-post-done', (_e, data) => {
  if (data.success) {
    toast(`✅ Auto Post imepangwa — ${data.platform}`)
    _updateAutoCount()
    renderCaptionHistory()
  } else {
    toast(`❌ Auto Post imeshindwa: ${data.error}`, 'error')
  }
})

// ══════════════════════════════════════════
//  Caption History
// ══════════════════════════════════════════
function renderCaptionHistory() {
  const container = document.getElementById('caption-history-list')
  const countEl   = document.getElementById('caption-history-count')
  if (!container) return

  const all = captionHistory.getAll()
  if (countEl) countEl.textContent = `${all.length} captions`

  if (all.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="padding:30px">
        <div class="empty-icon">📜</div>
        <p>Captions zilizoundwa zitaonekana hapa kiotomatiki.</p>
      </div>`
    return
  }

  container.innerHTML = all.slice(0, 50).map(c => {
    const date    = new Date(c.created_at).toLocaleDateString('sw-TZ', { day:'numeric', month:'short', hour:'2-digit', minute:'2-digit' })
    const preview = (c.caption || '').slice(0, 100) + '...'
    const typeColor = c.type === 'auto' ? 'var(--accent-second)' : c.type === 'refined' ? 'var(--yellow)' : 'var(--accent)'
    const typeLabel = c.type === 'auto' ? 'AUTO' : c.type === 'refined' ? 'REFINED' : 'AI'
    const platIcon  = `<span style="display:inline-flex;align-items:center;width:14px;height:14px;vertical-align:middle">${PLATFORM_SVG[c.platform] || ''}</span>`
    return `
      <div class="draft-item" style="gap:14px">
        <div style="flex:1; min-width:0">
          <div style="display:flex; align-items:center; gap:8px; margin-bottom:5px">
            <span style="font-size:11px; font-family:'JetBrains Mono',monospace; color:${typeColor}; background:rgba(0,212,255,0.08); padding:2px 8px; border-radius:20px; border:1px solid ${typeColor}40">${typeLabel}</span>
            <span style="font-size:11px; color:var(--text-3); display:inline-flex; align-items:center; gap:4px">${platIcon} ${c.platform}</span>
            <span style="font-size:10px; color:var(--text-3); font-family:'JetBrains Mono',monospace; margin-left:auto">${date}</span>
          </div>
          <div style="font-size:13px; font-weight:600; color:var(--text-1); margin-bottom:3px">${c.topic || '(Bila kichwa)'}</div>
          <div style="font-size:12px; color:var(--text-2); line-height:1.5">${preview}</div>
        </div>
        <div style="display:flex; flex-direction:column; gap:6px; flex-shrink:0">
          <button class="btn btn-ghost" style="font-size:11px; padding:5px 10px" onclick="reloadCaptionFromHistory(${c.id})">↩ Pakia</button>
          <button class="btn btn-ghost" style="font-size:11px; padding:5px 10px; color:var(--red)" onclick="deleteCaptionHistory(${c.id})">Futa</button>
        </div>
      </div>`
  }).join('')
}

function reloadCaptionFromHistory(id) {
  const item = captionHistory.getAll().find(c => c.id === id)
  if (!item) return
  document.getElementById('inp-topic').value    = item.topic    || ''
  document.getElementById('inp-platform').value = item.platform || 'Instagram'
  document.getElementById('inp-niche').value    = item.niche    || 'Business'
  showOutput(item.caption, false)
  navigate('create')
  document.getElementById('main').scrollTo({ top: 0, behavior: 'smooth' })
  toast('📜 Caption imepakiwa!')
}

function deleteCaptionHistory(id) {
  captionHistory.remove(id)
  renderCaptionHistory()
  toast('🗑️ Imefutwa', 'error')
}

// ══════════════════════════════════════════
//  CREDITS — useCredits & modal
// ══════════════════════════════════════════
function useCredits(action, description) {
  const result = userProfile.useCredits(action, description)
  if (!result.ok) {
    const el = document.getElementById('credits-needed')
    const bl = document.getElementById('credits-balance')
    if (el) el.textContent = result.cost
    if (bl) bl.textContent = result.remaining
    document.getElementById('modal-credits')?.classList.add('open')
    return { ok: false }
  }
  refreshCreditsUI()
  return result
}

function closeCreditsModal() {
  document.getElementById('modal-credits')?.classList.remove('open')
}

document.getElementById('modal-credits')?.addEventListener('click', e => {
  if (e.target === e.currentTarget) closeCreditsModal()
})

function refreshCreditsUI() {
  const p = userProfile.get()
  const badge = document.getElementById('sidebar-credits-badge')
  if (badge) badge.textContent = p.credits
  const bigNum = document.getElementById('bill-credits')
  if (bigNum) bigNum.textContent = p.credits
}

// ══════════════════════════════════════════
//  BILLING PAGE — render
// ══════════════════════════════════════════
let _kieStatusTimer = null

function renderBilling() {
  const p   = userProfile.get()
  const log = creditLog.getAll()

  // A. Account card
  const setEl = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v }

  setEl('bill-name',    p.name  || 'Daniel Matope')
  setEl('bill-email',   p.email || 'dtimoth24@gmail.com')
  setEl('bill-credits', p.credits ?? 500)

  const joinedDate = p.joined
    ? new Date(p.joined).toLocaleDateString('en-US', { month:'long', year:'numeric' })
    : 'January 2026'
  setEl('bill-joined', joinedDate)

  const nextDate = p.next_billing
    ? new Date(p.next_billing).toLocaleDateString('en-US', { month:'long', day:'numeric', year:'numeric' })
    : 'May 1, 2026'
  setEl('bill-next', nextDate)

  const planBadge = document.getElementById('bill-plan-badge')
  if (planBadge) {
    const planEmojis = { starter:'⚡', pro:'🌟', agency:'🏢' }
    const planName   = PLANS[p.plan]?.name?.toUpperCase() || 'STARTER'
    planBadge.textContent = `${planEmojis[p.plan] || '⚡'} ${planName}`
  }

  // Quick stats from log
  const videoCount   = log.filter(l => l.action === 'video').length
  const imageCount   = log.filter(l => l.action === 'image').length
  const captionCount = log.filter(l => l.action === 'caption').length
  setEl('bill-stat-videos',   `${videoCount} used`)
  setEl('bill-stat-images',   `${imageCount} used`)
  setEl('bill-stat-captions', `${captionCount} used`)

  // Sidebar badge
  refreshCreditsUI()

  // B. Credits bar
  const total     = p.credits_total || 500
  const used      = p.credits_used  || 0
  const remaining = p.credits ?? 500
  const pct       = total > 0 ? Math.round((remaining / total) * 100) : 100

  setEl('bar-used',  used)
  setEl('bar-total', total)
  setEl('bar-pct',   `${pct}% remaining`)

  // Animate bar (delay so CSS transition fires)
  const fill = document.getElementById('credits-bar-fill')
  if (fill) {
    fill.style.width = '0%'
    requestAnimationFrame(() => setTimeout(() => { fill.style.width = pct + '%' }, 60))
  }

  // Usage cells
  const videoCredits   = log.filter(l => l.action === 'video').reduce((s, l) => s + l.credits, 0)
  const imageCredits   = log.filter(l => l.action === 'image').reduce((s, l) => s + l.credits, 0)
  const captionCredits = log.filter(l => l.action === 'caption').reduce((s, l) => s + l.credits, 0)

  setEl('uc-video-credits',   videoCredits)
  setEl('uc-image-credits',   imageCredits)
  setEl('uc-caption-credits', captionCredits)
  setEl('uc-video-count',     `${videoCount} generated`)
  setEl('uc-image-count',     `${imageCount} generated`)
  setEl('uc-caption-count',   `${captionCount} generated`)

  // Credit log table
  const tbody = document.getElementById('credit-log-body')
  if (tbody) {
    if (log.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:28px; color:var(--text-3)">Bado hujatumia credits</td></tr>`
    } else {
      const badgeClass = { video:'badge-video', image:'badge-image', caption:'badge-caption', auto:'badge-auto' }
      tbody.innerHTML = log.slice(0, 10).map(l => `
        <tr>
          <td><span class="credit-action-badge ${badgeClass[l.action] || 'badge-caption'}">${l.action}</span></td>
          <td style="font-family:'JetBrains Mono',monospace; color:var(--red)">-${l.credits}</td>
          <td style="color:var(--text-2)">${l.description || l.action}</td>
          <td style="color:var(--text-3); font-family:'JetBrains Mono',monospace; font-size:11px">${l.timestamp || '—'}</td>
        </tr>`).join('')
    }
  }

  // D. Plans grid
  _renderPlansGrid(p.plan)

  // KIE status check
  _startKieStatusCheck()
}

function _renderPlansGrid(currentPlan) {
  const grid = document.getElementById('plans-grid')
  if (!grid) return

  const planKeys = ['starter', 'pro', 'agency']
  grid.innerHTML = planKeys.map(key => {
    const plan    = PLANS[key]
    const isCur   = key === currentPlan
    const isPop   = key === 'pro'
    const cardCls = isCur ? 'plan-card current' : isPop ? 'plan-card popular' : 'plan-card'
    const btnHtml = isCur
      ? `<button class="btn" disabled style="width:100%; justify-content:center; background:rgba(0,212,255,0.08); border:1px solid rgba(0,212,255,0.2); color:var(--accent); cursor:default">✓ Current Plan</button>`
      : `<button class="btn btn-primary" style="width:100%; justify-content:center; background:linear-gradient(135deg,var(--accent-second),var(--accent)); box-shadow:0 0 20px var(--glow-purple)" onclick="toast('🔒 Stripe integration coming soon!', 'error')">🚀 Upgrade</button>`

    return `
      <div class="${cardCls}">
        ${isPop ? `<div class="popular-badge">MOST POPULAR ⭐</div>` : ''}
        <div class="plan-name" style="color:${isCur ? 'var(--accent)' : 'var(--text-1)'}">${plan.name}</div>
        <div class="plan-price">$${plan.price}<span>/mo</span></div>
        <div class="plan-credits">${fmtNum(plan.credits)} credits/mwezi</div>
        <ul class="plan-features">
          ${plan.features.map(f => `<li>${f}</li>`).join('')}
        </ul>
        ${btnHtml}
      </div>`
  }).join('')
}

function _startKieStatusCheck() {
  if (_kieStatusTimer) { clearInterval(_kieStatusTimer); _kieStatusTimer = null }

  const updateDot = (online) => {
    const dot  = document.getElementById('kie-status-dot')
    const text = document.getElementById('kie-status-text')
    if (!dot || !text) return
    if (online) {
      dot.classList.remove('offline')
      text.style.color = 'var(--green)'
      text.textContent = '● Online'
    } else {
      dot.classList.add('offline')
      text.style.color = 'var(--red)'
      text.textContent = '● Offline'
    }
  }

  const check = async () => {
    try {
      const res = await ipcRenderer.invoke('kie-health')
      updateDot(res.ok)
    } catch { updateDot(false) }
  }

  check()
  _kieStatusTimer = setInterval(check, 5 * 60 * 1000)
}

console.log('AI Content Studio — renderer v5.0 (billing + credits + TikTok OAuth)')
