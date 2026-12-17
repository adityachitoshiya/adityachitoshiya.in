import { useState } from 'react'
import { TABS, WEDDING, inTab, weddingSection } from '../client/groups'
import { upload } from './api'

// Client page uploader: pick a tab, pick a section, add files. Each upload is
// saved straight away, so there is no form to fill and no Save button to press.

const RATIOS = [['9:16', 9 / 16], ['3:4', 3 / 4], ['4:5', 4 / 5], ['1:1', 1], ['16:9', 16 / 9]]
const nearest = (v) => RATIOS.reduce((a, b) => (Math.abs(b[1] - v) < Math.abs(a[1] - v) ? b : a))[0]

// The shape of a picked file, read in the browser before uploading.
function ratioOf(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const done = (w, h) => { URL.revokeObjectURL(url); resolve(w && h ? nearest(w / h) : '4:5') }
    if (file.type.startsWith('video/')) {
      const v = document.createElement('video')
      v.onloadedmetadata = () => done(v.videoWidth, v.videoHeight)
      v.onerror = () => done()
      v.src = url
    } else {
      const img = new Image()
      img.onload = () => done(img.naturalWidth, img.naturalHeight)
      img.onerror = () => done()
      img.src = url
    }
  })
}

// "my_card-design.png" -> "my card design". Camera and download names
// (long runs of digits) fall back to the section name.
function titleFrom(name, fallback) {
  const t = name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim()
  return !t || /\d{5,}/.test(t) ? fallback : t.slice(0, 80)
}

// Titles must be unique: client links are built from them.
function unique(title, taken) {
  let t = title
  for (let n = 2; taken.has(t.toLowerCase()); n++) t = `${title} ${n}`
  taken.add(t.toLowerCase())
  return t
}

export default function ClientUpload({ items = [], onSave, onError }) {
  const [tab, setTab] = useState('Wedding')
  const [section, setSection] = useState(WEDDING[0][0])
  const [busy, setBusy] = useState('')
  const [over, setOver] = useState(false)

  const wedding = tab === 'Wedding'
  const word = wedding ? WEDDING.find(([label]) => label === section)[2] : ''
  const category = wedding ? `Wedding, ${word}` : tab
  const here = wedding ? section : tab
  const mine = items
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => inTab(p, TABS.find(([l]) => l === tab)[1]) && (!wedding || weddingSection(p) === section))

  const add = async (fileList) => {
    const files = [...fileList].filter((f) => /^(image|video)\//.test(f.type))
    if (!files.length || busy) return
    const taken = new Set(items.map((p) => String(p.title).toLowerCase()))
    const added = []
    try {
      for (const [n, file] of files.entries()) {
        setBusy(`Uploading ${n + 1} of ${files.length}: ${file.name}`)
        const isVideo = file.type.startsWith('video/')
        const ratio = await ratioOf(file)
        const url = await upload(file, isVideo ? 'video' : 'image')
        added.push({
          title: unique(titleFrom(file.name, here), taken), category, ratio,
          img: isVideo ? '' : url, video: isVideo ? url : '', slides: [], desc: '', link: '',
        })
      }
    } catch (err) {
      onError(err)
    }
    // Keep whatever did upload, even if a later file failed.
    if (added.length) await onSave([...added, ...items])
    setBusy('')
  }

  const rename = (i, title) => {
    const t = title.trim()
    if (!t || t === items[i].title) return
    const taken = new Set(items.filter((_, n) => n !== i).map((p) => String(p.title).toLowerCase()))
    onSave(items.map((p, n) => (n === i ? { ...p, title: unique(t, taken) } : p)))
  }

  const remove = (i) => {
    if (window.confirm(`Remove "${items[i].title}" from the client page?`)) onSave(items.filter((_, n) => n !== i))
  }

  const chips = (list, value, set) => (
    <div className="up-chips">
      {list.map((label) => (
        <button type="button" key={label} className={label === value ? 'is-on' : ''} aria-pressed={label === value} onClick={() => set(label)}>{label}</button>
      ))}
    </div>
  )

  return (
    <div className="up">
      <p className="up-step">1. Tab chuno</p>
      {chips(TABS.map(([l]) => l), tab, setTab)}

      {wedding && (
        <>
          <p className="up-step">2. Section chuno</p>
          {chips(WEDDING.map(([l]) => l), section, setSection)}
        </>
      )}

      <p className="up-step">{wedding ? 3 : 2}. Photo ya video daalo</p>
      <label
        className={`up-drop${over ? ' is-over' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setOver(true) }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files) }}
      >
        <strong>{busy ? 'Ruko, upload ho raha hai…' : '+ Files chuno ya yahan drag karo'}</strong>
        <span aria-live="polite">{busy || `${here} mein jayega. Ek saath kai files chal jaati hain.`}</span>
        <input type="file" accept="image/*,video/*" multiple disabled={Boolean(busy)} hidden
          onChange={(e) => { const f = [...e.target.files]; e.target.value = ''; add(f) }} />
      </label>

      <p className="up-step">Is section mein ({mine.length})</p>
      <div className="up-grid">
        {mine.map(({ p, i }) => (
          <div className="up-card" key={`${p.title}-${p.img || p.video}`}>
            {p.video
              ? <video src={p.video} poster={p.img || undefined} muted playsInline preload="metadata" />
              : <img src={p.img || p.slides?.[0]} alt="" loading="lazy" />}
            <input defaultValue={p.title} aria-label="Title" onBlur={(e) => rename(i, e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />
            <button type="button" onClick={() => remove(i)} disabled={Boolean(busy)}>✕ Hatao</button>
          </div>
        ))}
      </div>
    </div>
  )
}
