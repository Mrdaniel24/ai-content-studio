const axios = require('axios')

const KIE_BASE = 'https://api.kie.ai/api/v1'

function headers() {
  const key = process.env.KIE_API_KEY
  if (!key) throw new Error('KIE_API_KEY haijawekwa kwenye .env')
  return { 'Authorization': `Bearer ${key}`, 'Content-Type': 'application/json' }
}

async function generateVideo(prompt, opts = {}) {
  const res = await axios.post(`${KIE_BASE}/jobs/createTask`, {
    model: 'bytedance/seedance-2',
    input: {
      prompt,
      aspect_ratio:   opts.aspectRatio || '9:16',
      duration:       opts.duration    || 5,
      resolution:     '720p',
      generate_audio: false
    }
  }, { headers: headers() })

  if (res.data.code !== 200) throw new Error(res.data.msg || 'Video generation imeshindwa')
  return { ok: true, taskId: res.data.data.taskId, type: 'video' }
}

async function generateImage(prompt, opts = {}) {
  const res = await axios.post(`${KIE_BASE}/gpt4o-image/generate`, {
    prompt,
    size:      opts.size || '1:1',
    nVariants: 1,
    isEnhance: true
  }, { headers: headers() })

  if (res.data.code !== 200) throw new Error(res.data.msg || 'Image generation imeshindwa')
  return { ok: true, taskId: res.data.data.taskId, type: 'image' }
}

async function checkStatus(taskId, type) {
  if (type === 'image') {
    const res = await axios.get(`${KIE_BASE}/gpt4o-image/record-info`, {
      params:  { taskId },
      headers: headers()
    })
    const d = res.data.data
    if (d.successFlag === 1) return { done: true, success: true,  urls: d.response?.resultUrls || d.response?.result_urls || [] }
    if (d.successFlag === 2) return { done: true, success: false, error: d.errorMessage || 'Imeshindwa' }
    return { done: false, progress: Math.round(parseFloat(d.progress || 0) * 100) }
  }

  const res = await axios.get(`${KIE_BASE}/jobs/recordInfo`, {
    params:  { taskId },
    headers: headers()
  })
  const d = res.data.data
  if (d.state === 'success') {
    let urls = []
    try { urls = JSON.parse(d.resultJson || '{}').resultUrls || [] } catch {}
    return { done: true, success: true, urls }
  }
  if (d.state === 'fail') return { done: true, success: false, error: d.failMsg || 'Imeshindwa' }
  return { done: false, progress: d.progress || 0, state: d.state }
}

module.exports = { generateVideo, generateImage, checkStatus }
