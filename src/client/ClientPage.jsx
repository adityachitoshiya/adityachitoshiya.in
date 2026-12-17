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

function About({ profile, snapshot, services, experience }) {
  return (
    <section className="cl-about" id="about">
      <h2 className="cl-about__title">About <span>me</span></h2>
      <div className="cl-about__top">
        {profile.heroImage && <img src={profile.heroImage} alt={`${profile.first} ${profile.last}`} loading="lazy" />}
        <div>
          <p className="cl-about__role">{profile.tagline} · {profile.location}</p>
          <p>{profile.intro}</p>
          <p>{profile.mission}</p>
          {snapshot.years && <p className="cl-about__years"><strong>{snapshot.years}</strong> of brand work</p>}
        </div>
      </div>

      {services.length > 0 && (
        <>
          <h3>What I can do for you</h3>
          <ul className="cl-about__cards">
            {services.map((s) => <li key={s.title}><strong>{s.title}</strong><p>{s.body}</p></li>)}
          </ul>
        </>
      )}

      {snapshot.names?.length > 0 && (
        <>
          <h3>Worked with</h3>
          <ul className="cl-about__names">
            {snapshot.names.map((n) => <li key={n}>{n}</li>)}
          </ul>
        </>
      )}

      {experience.length > 0 && (
        <>
          <h3>Experience</h3>
          <ul className="cl-about__exp">
            {experience.map((e) => (
              <li key={`${e.company}-${e.year}`}><strong>{e.company}</strong><span>{e.role}</span><span>{e.year}</span></li>
            ))}
          </ul>
        </>
      )}

      <div className="cl-about__cta">
        <a className="cl-wa" href={waLink(profile.phone, 'Hi Aditya, I saw your work samples and want to talk about a project.')} target="_blank" rel="noreferrer">Talk on WhatsApp</a>
        <a className="cl-link" href="https://www.adityachitoshiya.in">See full portfolio ↗</a>
      </div>
    </section>
  )
}

export default function ClientPage() {
  const { clientWork = [], profile, snapshot = {}, services = [], experience = [] } = useContent()
  const params = useMemo(() => new URLSearchParams(window.location.search), [])
  const making = params.has('make')
  const forName = (params.get('for') || '').replace(/[^\p{L}\p{N} .&'-]/gu, '').slice(0, 40)

  const all = useMemo(
    () => clientWork.filter((p) => p.title && (p.video || p.img || p.slides?.length)).map((p) => ({ ...p, id: slug(p.title) })),
    [clientWork],
  )
  const [only, setOnly] = useState(() => new Set((params.get('w') || '').split(',').filter(Boolean)))
  const [cat, setCat] = useState('')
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
  // Until a tab is tapped, open the first one that has work in it.
  const active = tabs.some(([label]) => label === cat) ? cat : (filled[0]?.[0] ?? (loose.length ? 'More' : TABS[0][0]))
  const activeKey = TABS.find(([label]) => label === active)?.[1]
  const shown = activeKey ? base.filter((p) => inTab(p, activeKey)) : loose

  const toggle = (id) => setCopied('') || setPicked((s) => {
    const next = new Set(s)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    return next
  })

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
        <a className="cl-link" href="#about">About me</a>
        <a className="cl-wa" href={waLink(profile.phone, 'Hi Aditya, I saw your work samples.')} target="_blank" rel="noreferrer">WhatsApp</a>
      </header>

      <h1 className="cl-title">{forName ? <>Work for <span>{forName}</span></> : <>Work <span>samples</span></>}</h1>

      {tabs.length > 0 && (
        <nav className="cl-tabs" aria-label="Filter work">
          {tabs.map(([c]) => (
            <button key={c} aria-pressed={c === active} onClick={() => setCat(c)}>{c}</button>
          ))}
        </nav>
      )}

      {!shown.length && <p className="cl-empty">New work is coming soon.</p>}

      <main className="cl-grid">
        {shown.map((p) => (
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
        ))}
      </main>

      {selection.length > 0 && !making && all.length > selection.length && (
        <button className="cl-more" onClick={() => { setOnly(new Set()); setCat('') }}>See all work</button>
      )}

      <About profile={profile} snapshot={snapshot} services={services} experience={experience} />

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
