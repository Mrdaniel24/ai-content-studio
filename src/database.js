const fs   = require('fs')
const path = require('path')

const DATA_DIR = path.join(__dirname, '..', 'data')
const DB_FILE  = path.join(DATA_DIR, 'studio.json')

const DEFAULTS = {
  accounts:        [],
  drafts:          [],
  scheduled_posts: [],
  caption_history: [],
  credit_log:      [],
  user_profile: {
    name:         'Daniel Matope',
    email:        'dtimoth24@gmail.com',
    avatar:       '',
    plan:         'starter',
    credits:      500,
    credits_used: 0,
    credits_total: 500,
    joined:       '2026-01-01',
    next_billing: '2026-05-01'
  },
  settings: {
    api_key:       '',
    language:      'Kiswahili',
    notifications: true,
    auto_save:     true,
    analytics_reports: false,
    auto_post:     { enabled: false, freq: 'daily', time: '08:00', platform: 'Instagram', source: 'ai', caption: 'ai' }
  }
}

// Static billing data (not stored in JSON)
const PLANS = {
  starter: {
    name: 'Starter', price: 10, credits: 500,
    features: ['Credits 500/mwezi','Video generation','Image generation','Caption AI','Social media posting','Basic analytics']
  },
  pro: {
    name: 'Pro', price: 25, credits: 1500,
    features: ['Credits 1500/mwezi','Video generation','Image generation','Caption AI','Social media posting','Advanced analytics','Priority support','Auto scheduler']
  },
  agency: {
    name: 'Agency', price: 60, credits: 4000,
    features: ['Credits 4000/mwezi','Video generation','Image generation','Caption AI','Unlimited posting','Full analytics','Priority support','Auto scheduler','Multiple accounts','White label']
  }
}

const CREDIT_COSTS = { video: 10, image: 3, caption: 1, posting: 0 }

const EXTRA_PACKAGES = [
  { credits: 200,  price: 3,  label: '+200 Credits',  savings: null },
  { credits: 600,  price: 12, label: '+600 Credits',  savings: 'Saves 33%' },
  { credits: 1200, price: 20, label: '+1200 Credits', savings: 'Saves 44%' }
]

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })
}

function load() {
  ensureDir()
  if (!fs.existsSync(DB_FILE)) { persist(DEFAULTS); return structuredClone(DEFAULTS) }
  try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) }
  catch { return structuredClone(DEFAULTS) }
}

function persist(data) {
  ensureDir()
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8')
}

// ── Accounts ──────────────────────────────────────────
const accounts = {
  getAll() { return load().accounts },

  add(account) {
    const data = load()
    const rec = { id: Date.now(), ...account, connected: true, connected_at: new Date().toISOString() }
    data.accounts.push(rec)
    persist(data)
    return rec
  },

  remove(id) {
    const data = load()
    data.accounts = data.accounts.filter(a => a.id !== id)
    persist(data)
  },

  exists(platform) {
    return load().accounts.some(a => a.platform === platform && a.connected)
  }
}

// ── Drafts ────────────────────────────────────────────
const drafts = {
  getAll() { return load().drafts },

  save(draft) {
    const data = load()
    const rec = { id: Date.now(), ...draft, created_at: new Date().toISOString() }
    data.drafts.unshift(rec)
    persist(data)
    return rec
  },

  remove(id) {
    const data = load()
    data.drafts = data.drafts.filter(d => d.id !== id)
    persist(data)
  }
}

// ── Scheduled Posts ───────────────────────────────────
const scheduled = {
  getAll() {
    const all = load().scheduled_posts || []
    return all.sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at))
  },

  add(post) {
    const data = load()
    const rec = { id: Date.now(), ...post, status: 'pending', created_at: new Date().toISOString() }
    if (!data.scheduled_posts) data.scheduled_posts = []
    data.scheduled_posts.push(rec)
    persist(data)
    return rec
  },

  remove(id) {
    const data = load()
    data.scheduled_posts = (data.scheduled_posts || []).filter(p => p.id !== id)
    persist(data)
  },

  upcoming() {
    const now = new Date()
    return this.getAll().filter(p => new Date(p.scheduled_at) >= now && p.status === 'pending')
  },

  past() {
    const now = new Date()
    return this.getAll().filter(p => new Date(p.scheduled_at) < now || p.status === 'published')
  }
}

// ── Caption History ───────────────────────────────────
const captionHistory = {
  getAll() { return load().caption_history || [] },

  save({ topic, platform, niche, caption, type = 'generated' }) {
    const data = load()
    if (!data.caption_history) data.caption_history = []
    const rec = { id: Date.now(), topic, platform, niche, caption, type, created_at: new Date().toISOString() }
    data.caption_history.unshift(rec)
    data.caption_history = data.caption_history.slice(0, 200)
    persist(data)
    return rec
  },

  remove(id) {
    const data = load()
    data.caption_history = (data.caption_history || []).filter(c => c.id !== id)
    persist(data)
  }
}

// ── User Profile & Credits ────────────────────────────
const userProfile = {
  get() {
    const data = load()
    return data.user_profile || DEFAULTS.user_profile
  },

  update(obj) {
    const data = load()
    data.user_profile = { ...DEFAULTS.user_profile, ...data.user_profile, ...obj }
    persist(data)
  },

  useCredits(action, description = '') {
    const cost = CREDIT_COSTS[action] ?? 0
    if (cost === 0) return { ok: true, cost: 0 }

    const data    = load()
    const profile = data.user_profile || { ...DEFAULTS.user_profile }

    if ((profile.credits || 0) < cost) {
      return { ok: false, cost, remaining: profile.credits || 0 }
    }

    profile.credits      = (profile.credits      || 0) - cost
    profile.credits_used = (profile.credits_used || 0) + cost
    data.user_profile    = profile

    if (!data.credit_log) data.credit_log = []
    data.credit_log.unshift({
      id:          Date.now(),
      action,
      credits:     cost,
      description: description || action,
      timestamp:   new Date().toLocaleString('sw-TZ', { dateStyle:'short', timeStyle:'short' }),
      created_at:  new Date().toISOString()
    })
    data.credit_log = data.credit_log.slice(0, 100)

    persist(data)
    return { ok: true, cost, remaining: profile.credits }
  },

  addCredits(amount) {
    const data = load()
    const p    = data.user_profile || { ...DEFAULTS.user_profile }
    p.credits       = (p.credits       || 0) + amount
    p.credits_total = (p.credits_total || 0) + amount
    data.user_profile = p
    persist(data)
    return p.credits
  }
}

// ── Credit Log ────────────────────────────────────────
const creditLog = {
  getAll() { return load().credit_log || [] }
}

// ── Settings ──────────────────────────────────────────
const settings = {
  get()       { return load().settings || {} },
  update(obj) { const data = load(); data.settings = { ...data.settings, ...obj }; persist(data) }
}

module.exports = { accounts, drafts, scheduled, captionHistory, userProfile, creditLog, settings, PLANS, CREDIT_COSTS, EXTRA_PACKAGES }
