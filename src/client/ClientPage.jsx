import { useEffect, useMemo, useRef, useState } from 'react'
import { useContent } from '../content'
import { waLink } from '../lib/whatsapp'
import './client.css'

// client.adityachitoshiya.in (or /client): work samples to send to clients.
// Everything here comes from the "Client work" tab in /admin.
//   ?make            tick items and copy a link with just those
//   ?w=a,b&for=Name  what the client opens

// Fixed tabs. An item's "Group" text is matched loosely, so "wedding",
// "Brand" or "social media" all land in the right tab.
const TABS = [
  ['Wedding', 'wed'], ['Brands', 'brand'], ['Social', 'soc'],
  ['Events', 'event'], ['Campaigns', 'camp'], ['Collaborations', 'colla'],
]
const inTab = (p, key) => catsOf(p).some((c) => c.toLowerCase().startsWith(key))

// Sections inside the Wedding page. An item's Group reads e.g. "Wedding, Reels".
// Order matters when matching: "activity cards" must not land under wedding cards.
const WEDDING = [
  ['Wedding card design', /card/], ['Digital invitations', /invit|digital/],
  ['Venue design & decor', /venue|vanue|vanew|decor/], ['Banners & hoardings', /banner|hoard|hodd/], ['Games & activity cards', /game|activit|acitiv/],
  ['Reels', /reel/], ['After movies', /after/], ['Cinematic wedding highlights', /highlight|cin[ei]mat/],
]
const MATCH_ORDER = [4, 1, 2, 3, 6, 7, 5, 0]
function weddingSection(p) {
  const words = catsOf(p).map((c) => c.toLowerCase()).filter((c) => c !== 'wedding')
  const i = MATCH_ORDER.find((n) => words.some((c) => WEDDING[n][1].test(c)))
  return i === undefined ? 'More' : WEDDING[i][0]
}

const slug = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const catsOf = (p) => String(p.category || '').split(',').map((c) => c.trim()).filter(Boolean)

// A cover is optional for videos: Cloudinary returns a frame for the .jpg name.
const coverOf = (p) =>
  p.img || p.slides?.[0] ||
  (p.video?.startsWith('https://res.cloudinary.com/') ? p.video.replace(/\.[a-z0-9]+$/i, '.jpg') : '')

function ratioOf(r) {
  const m = String(r || '').match(/^\s*(\d+(?:\.\d+)?)\s*[:/x]\s*(\d+(?:\.\d+)?)\s*$/)
  return m ? `${m[1]} / ${m[2]}` : '4 / 5'
}

// Silent preview that plays only while on screen.
function Preview({ src, poster }) {
  const ref = useRef(null)
  useEffect(() => {
    const v = ref.current
    if (!v || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) v.play().catch(() => {})
      else v.pause()
    }, { threshold: 0.5 })
    io.observe(v)
    return () => io.disconnect()
  }, [src])
  return <video ref={ref} src={src} poster={poster || undefined} muted loop playsInline preload="metadata" />
}

function Viewer({ item, onClose }) {
  const ref = useRef(null)
  useEffect(() => { ref.current?.showModal() }, [])
  const photos = item.slides?.filter(Boolean) || []
  return (
    <dialog ref={ref} className="cl-view" onClose={onClose} onClick={(e) => e.target === ref.current && ref.current.close()}>
      <div className="cl-view__bar">
        <strong>{item.title}</strong>
        <button onClick={() => ref.current.close()}>Close ✕</button>
      </div>
      {item.video
        ? <video src={item.video} poster={coverOf(item) || undefined} controls autoPlay playsInline />
        : (photos.length ? photos : [item.img]).filter(Boolean).map((u) => <img key={u} src={u} alt={item.title} />)}
      {item.desc && <p>{item.desc}</p>}
      {item.link && <a href={item.link} target="_blank" rel="noreferrer">Open full version ↗</a>}
    </dialog>
  )
}

export default function ClientPage() {
  const { clientWork = [], profile } = useContent()
  const params = useMemo(() => new URLSearchParams(window.location.search), [])
  const making = params.has('make')
  const forName = (params.get('for') || '').replace(/[^\p{L}\p{N} .&'-]/gu, '').slice(0, 40)

  const all = useMemo(
    () => clientWork.filter((p) => p.title && (p.video || p.img || p.slides?.length)).map((p) => ({ ...p, id: slug(p.title) })),
    [clientWork],
  )
  const [only, setOnly] = useState(() => new Set((params.get('w') || '').split(',').filter(Boolean)))
  // Each tab is its own page (?tab=wedding), so the phone's back button works.
  const readTab = () => new URLSearchParams(window.location.search).get('tab') || ''
  const [tabKey, setTabKey] = useState(readTab)
  const [open, setOpen] = useState(null)
  const [picked, setPicked] = useState(() => new Set())
  const [name, setName] = useState('')
  const [copied, setCopied] = useState('')

  useEffect(() => {
    document.title = `Work samples — ${profile.first} ${profile.last}`
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    return () => meta.remove()
  }, [profile.first, profile.last])

  const selection = all.filter((p) => only.has(p.id))
  const base = selection.length ? selection : all
  // A client's picked link only shows the tabs that have something in them.
  // There is no "All" tab, so work whose group matches no tab gets "More".
  const filled = TABS.filter(([, key]) => base.some((p) => inTab(p, key)))
  const loose = base.filter((p) => !TABS.some(([, key]) => inTab(p, key)))
  const tabs = [...(selection.length ? filled : TABS), ...(loose.length ? [['More', '']] : [])]
  const page = tabs.find(([label]) => slug(label) === tabKey)
  const shown = !page ? [] : page[1] ? base.filter((p) => inTab(p, page[1])) : loose

  useEffect(() => {
    const onPop = () => setTabKey(readTab())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const go = (key) => {
    const q = new URLSearchParams(window.location.search)
    if (key) q.set('tab', key)
    else q.delete('tab')
    const url = `${window.location.pathname}${q.size ? `?${q}` : ''}`
    // "Back" from a page opened here pops history; a shared tab link replaces it.
    if (!key && window.history.state?.tab) window.history.back()
    else window.history[key ? 'pushState' : 'replaceState'](key ? { tab: key } : null, '', url)
    setTabKey(key)
    window.scrollTo(0, 0)
  }

  const toggle = (id) => setCopied('') || setPicked((s) => {
    const next = new Set(s)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })

  const card = (p) => (
      <article className="cl-card" key={p.id}>
        <button className="cl-media" style={{ aspectRatio: ratioOf(p.ratio) }} onClick={() => setOpen(p)} aria-label={`Open ${p.title}`}>
          {p.video ? <Preview src={p.video} poster={coverOf(p)} /> : <img src={coverOf(p)} alt={p.title} loading="lazy" />}
          {p.video && <span className="cl-play">▶</span>}
          {p.slides?.length > 1 && <span className="cl-count">{p.slides.length} photos</span>}
        </button>
        <h2>{p.title}</h2>
        {p.category && <p>{catsOf(p).join(' · ')}</p>}
        {making && (
          <label className="cl-pick">
            <input type="checkbox" checked={picked.has(p.id)} onChange={() => toggle(p.id)} /> Add to link
          </label>
        )}
      </article>
  )

  const copy = () => {
    const q = new URLSearchParams()
    if (picked.size) q.set('w', [...picked].join(','))
    if (name.trim()) q.set('for', name.trim())
    const link = `${window.location.origin}${window.location.pathname}${q.size ? `?${q}` : ''}`
    setCopied(link)
    navigator.clipboard?.writeText(link).catch(() => {})
  }

  return (
    <div className={`cl${making ? ' cl--making' : ''}`}>
      <header className="cl-head">
        <a className="cl-brand" href="https://www.adityachitoshiya.in">{profile.first} {profile.last}</a>
        <a className="cl-wa" href={waLink(profile.phone, 'Hi Aditya, I saw your work samples.')} target="_blank" rel="noreferrer">WhatsApp</a>
      </header>

      {page ? (
        <>
          <button className="cl-back" onClick={() => go('')}>← Back</button>
          <h1 className="cl-title">{page[0]}</h1>
        </>
      ) : (
        <>
          <h1 className="cl-title">{forName ? <>Work for <span>{forName}</span></> : <>Work <span>samples</span></>}</h1>
          <nav className="cl-tabs" aria-label="Kinds of work">
            {tabs.map(([label]) => (
              <button key={label} onClick={() => go(slug(label))}>{label}</button>
            ))}
          </nav>
        </>
      )}

      {page && page[0] !== 'Wedding' && !shown.length && <p className="cl-empty">New work is coming soon.</p>}

      {page?.[0] === 'Wedding' ? (
        <main>
          {[...WEDDING.map(([label]) => label), 'More'].map((label) => {
            const items = shown.filter((p) => weddingSection(p) === label)
            // Empty sections are listed, except in a client's picked link and "More".
            if (!items.length && (label === 'More' || selection.length)) return null
            return (
              <section className="cl-sec" key={label}>
                <h2 className="cl-sec__title">{label}</h2>
                {items.length ? <div className="cl-grid">{items.map(card)}</div> : <p className="cl-empty">Coming soon.</p>}
              </section>
            )
          })}
        </main>
      ) : (
        <main className="cl-grid">{shown.map(card)}</main>
      )}

      {selection.length > 0 && !making && all.length > selection.length && (
        <button className="cl-more" onClick={() => { setOnly(new Set()); go('') }}>See all work</button>
      )}

      {making && (
        <div className="cl-make">
          <input value={name} onChange={(e) => { setName(e.target.value); setCopied('') }} placeholder="Client name (optional)" maxLength={40} aria-label="Client name" />
          <button onClick={copy}>{copied ? 'Copied ✓' : `Copy link (${picked.size || 'all'})`}</button>
          {copied && <a href={copied} target="_blank" rel="noreferrer">{copied}</a>}
        </div>
      )}

      {open && <Viewer item={open} onClose={() => setOpen(null)} />}
    </div>
  )
}
