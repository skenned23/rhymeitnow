// pages/freestyle.js
import { useState, useEffect, useRef } from 'react'
import Head from 'next/head'
import practice from '../styles/FreestylePractice.module.css'
import Link from 'next/link'
import { SiteNav, SiteFooter } from '../components/Layout'

const STYLES = [
  { key: 'trap', label: 'Trap' },
  { key: 'boom-bap', label: 'Boom Bap' },
  { key: 'melodic', label: 'Emotional' },
  { key: 'aggressive', label: 'Aggressive' },
  { key: 'storytelling', label: 'Storytelling' },
]

const SPECIFIC_STYLES = [
  { key: 'uk-drill', label: 'UK Drill' },
  { key: 'chicago-drill', label: 'Chicago Drill' },
  { key: 'g-funk', label: 'G-funk' },
  { key: 'cloud-rap', label: 'Cloud Rap' },
  { key: 'mumble-rap', label: 'Mumble Rap' },
  { key: 'grime', label: 'Grime' },
  { key: 'latin-trap', label: 'Latin Trap' },
  { key: 'afroswing', label: 'Afroswing' },
  { key: 'chopped-screwed', label: 'Chopped & Screwed' },
  { key: 'phonk', label: 'Phonk' },
]

const BAR_OPTIONS = ['4', '8', '16', 'full-song']
const MOODS = ['any', 'dark', 'euphoric', 'nostalgic', 'emotional', 'aggressive', 'chill', 'romantic', 'cinematic']
const VOCAL_OPTIONS = ['any', 'instrumental', 'female', 'male', 'duet']

const RANDOM_OBJECTS = [
  'a rusted stop sign', 'a half-eaten sandwich', 'a cracked smartphone',
  'a burning candle', 'a cold winter night', 'a broken watch',
  'a neon sign', 'a fast car', 'a Gucci bag', 'a pigeon',
  'a toaster', 'a vintage record player', 'a diamond ring',
  'a leaking faucet', 'a midnight train', 'a torn photograph',
  'a golden trophy', 'a empty bottle', 'a stray cat',
  'a flickering streetlight', 'a rusty key', 'a glass of water',
  'a paper crane', 'a leather jacket', 'a broken mirror',
  'a lottery ticket', 'a old basketball', 'a faded tattoo',
  'a borrowed time', 'a silver chain', 'a crumpled dollar bill',
  'a red umbrella', 'a vintage cassette', 'a wilted rose',
  'a rooftop sunset', 'a payphone', 'a empty stadium',
  'a hurricane', 'a loaded dice', 'a pawn shop guitar',
]

const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5)

const getRandomObjects = (count = 3) => shuffle(RANDOM_OBJECTS).slice(0, count)

const DRAFT_KEY = 'rin.freestyle.draft.v1'

function PracticeRound() {
  const [prompts, setPrompts] = useState([])
  const [deadline, setDeadline] = useState(null)
  const [seconds, setSeconds] = useState(60)
  const [line, setLine] = useState('')
  const [saved, setSaved] = useState(null)
  const [notice, setNotice] = useState('')
  const [memoryOnly, setMemoryOnly] = useState(false)
  const field = useRef(null)
  // Per-mount event stubs only. No text, identifiers, storage or analytics.
  const events = useRef({ starts: 0, completions: 0, saves: 0, repeats: 0 })
  const finished = seconds === 0
  const running = deadline !== null
  const unchanged = saved && saved.line === line && saved.prompts === prompts

  useEffect(() => {
    try {
      const draft = JSON.parse(localStorage.getItem(DRAFT_KEY))
      if (typeof draft?.line === 'string' && Array.isArray(draft.prompts) &&
          draft.prompts.length === 3 && draft.prompts.every(p => typeof p === 'string')) {
        setSaved(draft)
      }
    } catch {
      setMemoryOnly(true)
    }
  }, [])

  useEffect(() => {
    if (!deadline) return
    const tick = () => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
      setSeconds(left)
      if (!left) {
        clearInterval(timer)
        setDeadline(null)
        events.current.completions++
      }
    }
    const timer = setInterval(tick, 250)
    return () => clearInterval(timer)
  }, [deadline])

  function start() {
    if (running || (line.trim() && !unchanged && !window.confirm('Discard your unsaved line and start another round?'))) return
    if (finished) events.current.repeats++
    events.current.starts++
    setPrompts(getRandomObjects(3))
    setLine('')
    setNotice('')
    setSeconds(60)
    setDeadline(Date.now() + 60000)
  }

  function save() {
    if (saved && !window.confirm('Replace the saved draft and its three prompts?')) return
    const draft = { line, prompts }
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft))
      setMemoryOnly(false)
      setNotice('Draft saved in this browser.')
    } catch {
      setMemoryOnly(true)
      setNotice('Draft kept in this tab only. Copy it before leaving. Any older browser copy may remain.')
    }
    setSaved(draft)
    events.current.saves++
  }

  function remove() {
    if (!window.confirm('Delete the saved draft?')) return
    try {
      localStorage.removeItem(DRAFT_KEY)
      setNotice('Draft deleted.')
    } catch {
      setNotice('Tab copy cleared. Browser storage is unavailable. Check site data for any older copy.')
    }
    if (unchanged) setLine('')
    setSaved(null)
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(line)
      setNotice('Line copied.')
    } catch {
      field.current.focus()
      field.current.select()
      setNotice('Text selected. Use your device’s Copy command.')
    }
  }

  return (
    <section className={practice.panel} aria-labelledby="practice-title">
      <div className={practice.header}>
        <div>
          <div className={practice.label}>Solo practice</div>
          <h2 id="practice-title">Three words. One minute.</h2>
        </div>
        <span className={practice.clock} role="timer" aria-label="Time remaining">
          {seconds === 60 ? '1:00' : '0:' + String(seconds).padStart(2, '0')}
        </span>
      </div>
      <div className={practice.track} aria-hidden="true"><div style={{ width: (seconds / 60) * 100 + '%' }} /></div>
      <p role="status">{finished ? 'Time’s up. Keep editing or save your line.' : running
        ? 'Work all three prompts into your verse.' : 'Freestyle out loud or write a line. No microphone or AI needed.'}</p>
      {prompts.length > 0 && <>
        <ul className={practice.prompts}>{prompts.map(p => <li key={p}>{p}</li>)}</ul>
        <label htmlFor="practice-line">Your lyrics</label>
        <textarea id="practice-line" ref={field} rows={3} spellCheck={false} autoComplete="off"
          placeholder="Write your best line here…" value={line}
          onChange={e => { setLine(e.target.value); setNotice('') }} />
      </>}
      <div className={practice.actions}>
        {!running && <button className={practice.primary} onClick={start}>
          {finished ? 'Another round' : 'Practice for 60 seconds'}
        </button>}
        {prompts.length > 0 && <>
          <button disabled={!line.trim() || unchanged} onClick={save}>
            {unchanged ? 'Saved' : saved ? 'Replace draft' : 'Save draft'}
          </button>
          <button disabled={!line.trim()} onClick={copy}>Copy</button>
        </>}
      </div>
      <div role="status">{notice}</div>
      {saved && <div className={practice.saved}>
        <div className={practice.label}>Saved draft</div>
        <p>{saved.prompts.join(' · ')}</p>
        <blockquote>{saved.line}</blockquote>
        <button onClick={remove}>Delete draft</button>
      </div>}
      <small>{memoryOnly ? 'Storage unavailable. A draft kept in this tab is lost on reload.'
        : 'Save keeps one draft and its prompts in this browser on this device. Clearing site data erases it. Unsaved lines disappear on reload.'}</small>
    </section>
  )
}

export default function Freestyle() {
  const [objects, setObjects] = useState([])
  const [customInput, setCustomInput] = useState('')
  const [style, setStyle] = useState('trap')
  const [showSpecific, setShowSpecific] = useState(false)
  const [mood, setMood] = useState('any')
  const [vocals, setVocals] = useState('any')
  const [sunoPrompt, setSunoPrompt] = useState(null)
  const [sunoLoading, setSunoLoading] = useState(false)
  const [sunoCopied, setSunoCopied] = useState(false)
  const [bars, setBars] = useState('8')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [teleprompter, setTeleprompter] = useState(false)
  const [copied, setCopied] = useState(false)
  const [scrolling, setScrolling] = useState(false)
  const [scrollSpeed, setScrollSpeed] = useState('normal')
  const SPEEDS = {
    slow: { px: 1, interval: 60 },
    normal: { px: 2, interval: 30 },
    fast: { px: 3, interval: 20 },
  }
  const scrollRef = useRef(null)
  const scrollInterval = useRef(null)

  useEffect(() => {
    setObjects(getRandomObjects(3))
  }, [])

  const handleShuffle = () => {
    setObjects(getRandomObjects(3))
    setResult(null)
    setSunoPrompt(null)
  }

  const addCustomObject = () => {
    const trimmed = customInput.trim()
    if (!trimmed || objects.length >= 10) return
    setObjects(prev => [...prev, trimmed])
    setCustomInput('')
  }

  const removeObject = (i) => {
    setObjects(prev => prev.filter((_, idx) => idx !== i))
  }

  const generate = async () => {
    if (objects.length === 0) return
    setLoading(true)
    setResult(null)
    setSunoPrompt(null)
    setTeleprompter(false)

    const isFullSong = bars === 'full-song'
    const prompt = isFullSong
      ? `Write a full ${style} rap song (Verse 1, Hook, Verse 2, Outro) that naturally incorporates these items: ${objects.join(', ')}. Make the flow feel authentic and the rhymes tight. Each item should appear meaningfully — not just name-dropped.`
      : `Write a ${bars}-bar ${style} rap verse that naturally incorporates these items: ${objects.join(', ')}. Make the flow feel authentic and the rhymes tight. Each item should appear meaningfully — not just name-dropped.`

    try {
      const res = await fetch('/api/rap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ line: prompt, style, bars, mode: isFullSong ? 'full-song' : undefined }),
      })
      const data = await res.json()
      if (isFullSong) {
        setResult(data.sections || [])
      } else {
        setResult(data.generated_bars || [])
      }
    } catch (err) {
      console.error(err)
    }
    setLoading(false)
  }

  const copyResult = () => {
    if (!result) return
    const text = bars === 'full-song'
      ? result.map(section => `[${section.label}]\n${section.lines.join('\n')}`).join('\n\n')
      : result.join('\n')
    navigator.clipboard?.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }

  const getSunoPrompt = async () => {
    if (!result) return
    setSunoLoading(true)
    setSunoPrompt(null)
    const lyricsText = bars === 'full-song'
      ? result.map(section => `[${section.label}]\n${section.lines.join('\n')}`).join('\n\n')
      : result.join('\n')
    try {
      const res = await fetch('/api/suno-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lyrics: lyricsText, style, mood, vocals }),
      })
      const data = await res.json()
      setSunoPrompt(data.suno_prompt || null)
    } catch (err) {
      console.error(err)
    }
    setSunoLoading(false)
  }

  const copySunoPrompt = () => {
    if (!sunoPrompt) return
    navigator.clipboard?.writeText(sunoPrompt)
    setSunoCopied(true)
    setTimeout(() => setSunoCopied(false), 1600)
  }

  const startScroll = () => {
    setScrolling(true)
    const speed = SPEEDS[scrollSpeed]
    scrollInterval.current = setInterval(() => {
      if (scrollRef.current) {
        scrollRef.current.scrollTop += speed.px
      }
    }, speed.interval)
  }

  const stopScroll = () => {
    setScrolling(false)
    clearInterval(scrollInterval.current)
  }

  useEffect(() => {
    return () => clearInterval(scrollInterval.current)
  }, [])

  const s = {
    page: { minHeight: '100vh', background: '#080604', color: '#f0e4c8', fontFamily: 'Georgia, serif' },
    main: { maxWidth: '720px', margin: '0 auto', padding: '2rem 1.5rem' },
    hero: { textAlign: 'center', marginBottom: '2.5rem' },
    badge: { display: 'inline-block', fontSize: '11px', letterSpacing: '4px', color: '#c8a86a', textTransform: 'uppercase', marginBottom: '0.75rem', background: '#1e1a0e', padding: '4px 12px', borderRadius: '20px', border: '1px solid #3a2e1a' },
    h1: { fontSize: 'clamp(1.8rem, 5vw, 2.8rem)', fontWeight: '700', color: '#f0e4c8', margin: '0 0 0.5rem', letterSpacing: '-1px' },
    sub: { color: '#5a4e38', fontSize: '1rem', lineHeight: '1.6' },
    card: { background: '#120e08', border: '1px solid #251e10', borderRadius: '12px', padding: '1.5rem', marginBottom: '1.25rem' },
    cardLabel: { fontSize: '11px', letterSpacing: '3px', color: '#c8a86a', textTransform: 'uppercase', marginBottom: '0.75rem', display: 'block' },
    objectsGrid: { display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '1rem' },
    objectTag: { maxWidth: '100%', overflowWrap: 'anywhere', background: '#1e1a0e', border: '1px solid #3a2e1a', borderRadius: '20px', padding: '6px 12px', fontSize: '13px', color: '#c8b890', display: 'flex', alignItems: 'center', gap: '6px', fontStyle: 'italic' },
    removeBtn: { background: 'none', border: 'none', color: '#5a4e38', cursor: 'pointer', fontSize: '14px', padding: '0', lineHeight: '1' },
    addRow: { display: 'flex', gap: '8px' },
    input: { flex: 1, minWidth: 0, padding: '0.65rem 1rem', fontSize: '0.9rem', background: '#1a1510', border: '1px solid #3a2e1a', borderRadius: '8px', color: '#f0e4c8', fontFamily: 'Georgia, serif', outline: 'none' },
    addBtn: { padding: '0.65rem 1.25rem', background: '#1e1a0e', color: '#c8a86a', border: '1px solid #3a2e1a', borderRadius: '8px', fontSize: '13px', cursor: 'pointer', fontFamily: 'Georgia, serif', whiteSpace: 'nowrap' },
    shuffleBtn: { width: '100%', padding: '0.75rem', background: 'transparent', color: '#7a6a4a', border: '1px solid #251e10', borderRadius: '8px', fontSize: '13px', cursor: 'pointer', fontFamily: 'Georgia, serif', marginTop: '0.75rem', letterSpacing: '1px' },
    stylesRow: { display: 'flex', flexWrap: 'wrap', gap: '8px' },
    styleBtn: (active) => ({
      padding: '0.5rem 1.1rem', fontSize: '13px', borderRadius: '20px', cursor: 'pointer', fontFamily: 'Georgia, serif',
      background: active ? '#c8a86a' : '#1a1510', color: active ? '#0e0c08' : '#7a6a4a',
      border: active ? 'none' : '1px solid #2a2010', fontWeight: active ? '700' : '400',
    }),
    barsRow: { display: 'flex', flexWrap: 'wrap', gap: '8px' },
    barBtn: (active) => ({
      flex: 1, padding: '0.6rem', fontSize: '13px', borderRadius: '8px', cursor: 'pointer', fontFamily: 'Georgia, serif', textAlign: 'center',
      background: active ? '#c8a86a' : '#1a1510', color: active ? '#0e0c08' : '#7a6a4a',
      border: active ? 'none' : '1px solid #2a2010', fontWeight: active ? '700' : '400',
    }),
    generateBtn: { width: '100%', padding: '1rem', background: loading ? '#6a5835' : '#c8a86a', color: '#0e0c08', border: 'none', borderRadius: '10px', fontSize: '1rem', fontWeight: '700', cursor: loading ? 'not-allowed' : 'pointer', fontFamily: 'Georgia, serif', letterSpacing: '1px', marginBottom: '1.25rem' },
    resultCard: { background: '#120e08', border: '1px solid #251e10', borderRadius: '12px', padding: '1.5rem', marginBottom: '1rem' },
    barLine: { fontSize: '1.05rem', color: '#f0e4c8', lineHeight: '1.9', marginBottom: '0.25rem' },
    actionRow: { display: 'flex', gap: '8px', flexWrap: 'wrap' },
    actionBtn: (gold) => ({
      flex: 1, padding: '0.75rem', fontSize: '13px', borderRadius: '8px', cursor: 'pointer', fontFamily: 'Georgia, serif', textAlign: 'center', minWidth: '120px',
      background: gold ? '#c8a86a' : '#1e1a0e', color: gold ? '#0e0c08' : '#c8a86a',
      border: gold ? 'none' : '1px solid #3a2e1a', fontWeight: '700',
    }),
    sunoBtn: { width: '100%', padding: '0.85rem', background: '#7a00ff', color: '#ffffff', border: 'none', borderRadius: '10px', fontSize: '14px', fontWeight: '700', cursor: 'pointer', fontFamily: 'Georgia, serif', letterSpacing: '0.5px', marginTop: '0.75rem' },
    sunoCard: { background: '#0d0a1a', border: '1px solid #2a1a4a', borderRadius: '10px', padding: '1.25rem', marginTop: '0.75rem' },
    sunoPromptText: { color: '#e0d4f0', fontSize: '0.95rem', lineHeight: '1.6', marginBottom: '1rem', fontStyle: 'italic' },
    pickerRow: { display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '0.75rem' },
    pickerBtn: (active) => ({
      padding: '0.4rem 0.9rem', fontSize: '12px', borderRadius: '16px', cursor: 'pointer', fontFamily: 'Georgia, serif', textTransform: 'capitalize',
      background: active ? '#9a50ff' : '#1a1024', color: active ? '#fff' : '#8a7a9a',
      border: active ? 'none' : '1px solid #2a1a3a', fontWeight: active ? '700' : '400',
    }),
    teleprompterOverlay: {
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: '#000', zIndex: 1000, display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'flex-start',
    },
    teleprompterText: {
      fontSize: 'clamp(1.8rem, 6vw, 3rem)', lineHeight: '1.7', color: '#f0e4c8',
      fontFamily: 'Georgia, serif', textAlign: 'center', padding: '2rem',
      overflowY: 'auto', height: '80vh', width: '100%', maxWidth: '800px',
    },
    teleprompterControls: {
      position: 'fixed', bottom: 0, left: 0, right: 0,
      display: 'flex', gap: '12px', padding: '1rem', background: '#000',
      justifyContent: 'center',
    },
  }

  return (
    <>
      <Head>
        <title>Freestyle Challenge — AI Rap Generator | RhymeItNow</title>
        <meta name="description" content="The AI Freestyle Challenge — throw any objects at the AI and watch it build fire bars instantly. Trap, boom bap, emotional and more." />
        <link rel="canonical" href="https://rhymeitnow.com/freestyle" />
      </Head>

      <SiteNav />

      {/* Teleprompter Mode */}
      {teleprompter && result && (
        <div style={s.teleprompterOverlay}>
          <div ref={scrollRef} style={s.teleprompterText}>
            {bars === 'full-song'
              ? result.map((section, i) => (
                  <div key={i} style={{ marginBottom: '2rem' }}>
                    <div style={{ fontSize: '0.9rem', color: '#c8a86a', marginBottom: '0.75rem', letterSpacing: '2px' }}>{section.label}</div>
                    {section.lines.map((line, j) => (
                      <div key={j} style={{ marginBottom: '1rem' }}>{line}</div>
                    ))}
                  </div>
                ))
              : result.map((line, i) => (
                  <div key={i} style={{ marginBottom: '1rem' }}>{line}</div>
                ))}
            <div style={{ height: '50vh' }} />
          </div>
          <div style={s.teleprompterControls}>
            {['slow', 'normal', 'fast'].map(sp => (
              <button key={sp} onClick={() => { stopScroll(); setScrollSpeed(sp) }}
                style={{ padding: '0.6rem 1rem', background: scrollSpeed === sp ? '#c8a86a' : '#1e1a0e', color: scrollSpeed === sp ? '#000' : '#c8a86a', border: '1px solid #3a2e1a', borderRadius: '8px', fontSize: '12px', cursor: 'pointer', fontFamily: 'Georgia, serif', textTransform: 'uppercase', letterSpacing: '1px', fontWeight: scrollSpeed === sp ? '700' : '400' }}>
                {sp}
              </button>
            ))}
            <button onClick={scrolling ? stopScroll : startScroll}
              style={{ padding: '0.75rem 2rem', background: scrolling ? '#c86a6a' : '#c8a86a', color: '#000', border: 'none', borderRadius: '8px', fontSize: '1rem', fontWeight: '700', cursor: 'pointer', fontFamily: 'Georgia, serif' }}>
              {scrolling ? '⏸ Pause' : '▶ Scroll'}
            </button>
            <button onClick={() => { setTeleprompter(false); stopScroll() }}
              style={{ padding: '0.75rem 2rem', background: '#1e1a0e', color: '#c8a86a', border: '1px solid #3a2e1a', borderRadius: '8px', fontSize: '1rem', cursor: 'pointer', fontFamily: 'Georgia, serif' }}>
              ✕ Exit
            </button>
          </div>
        </div>
      )}

      <main style={s.main}>
        {/* Hero */}
        <div style={s.hero}>
          <div style={s.badge}>🎤 Freestyle Challenge</div>
          <h1 style={s.h1}>Rap About Anything</h1>
          <p style={s.sub}>Throw any objects at the AI — watch it build fire bars instantly.<br />Perfect for TikTok challenges, practice, and pure fun.</p>
        </div>

        <PracticeRound />

        {/* Objects */}
        <div style={s.card}>
          <span style={s.cardLabel}>What is your rap about? Pick your ingredients ({objects.length}/10)</span>
          <div style={s.objectsGrid}>
            {objects.map((obj, i) => (
              <div key={i} style={s.objectTag}>
                {obj}
                <button style={s.removeBtn} onClick={() => removeObject(i)}>✕</button>
              </div>
            ))}
            {objects.length === 0 && (
              <div style={{ color: '#3a3020', fontSize: '13px', fontStyle: 'italic' }}>No objects yet — shuffle or add your own</div>
            )}
          </div>
          {objects.length < 10 && (
            <div style={s.addRow}>
              <input
                type="text"
                value={customInput}
                onChange={e => setCustomInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addCustomObject()}
                placeholder="Add your own ingredient..."
                style={s.input}
              />
              <button onClick={addCustomObject} style={s.addBtn}>+ Add</button>
            </div>
          )}
          <button onClick={handleShuffle} style={s.shuffleBtn}>
            🔀 Shuffle New Objects
          </button>
        </div>

        {/* Style */}
        <div style={s.card}>
          <span style={s.cardLabel}>Style</span>
          <div style={s.stylesRow}>
            {STYLES.map(st => (
              <button key={st.key} style={s.styleBtn(style === st.key)} onClick={() => setStyle(st.key)}>
                {st.label}
              </button>
            ))}
          </div>
          <div style={{ ...s.stylesRow, marginTop: '0.5rem' }}>
            {SPECIFIC_STYLES.map(st => (
              <button key={st.key} style={s.styleBtn(style === st.key)} onClick={() => setStyle(st.key)}>
                {st.label}
              </button>
            ))}
          </div>
        </div>

        {/* Bars */}
        <div style={s.card}>
          <span style={s.cardLabel}>Bars</span>
          <div style={s.barsRow}>
            {BAR_OPTIONS.map(b => (
              <button key={b} style={s.barBtn(bars === b)} onClick={() => setBars(b)}>
                {b === 'full-song' ? 'Full Song' : `${b} Bars`}
              </button>
            ))}
          </div>
        </div>

        {/* Generate */}
        <button onClick={generate} disabled={loading || objects.length === 0} style={s.generateBtn}>
          {loading ? 'Building bars...' : '🔥 Generate Freestyle'}
        </button>

        {/* Result */}
        {result && (
          <>
            <div style={s.resultCard}>
              <span style={{ ...s.cardLabel, marginBottom: '1rem' }}>
                Your Freestyle — {style} · {bars === 'full-song' ? 'Full Song' : `${bars} bars`}
              </span>
              {bars === 'full-song'
                ? result.map((section, i) => (
                    <div key={i} style={{ marginBottom: '1.25rem' }}>
                      <div style={{ fontSize: '11px', letterSpacing: '2px', color: '#c8a86a', textTransform: 'uppercase', marginBottom: '0.5rem' }}>
                        {section.label}
                      </div>
                      {section.lines.map((line, j) => (
                        <div key={j} style={s.barLine}>{line}</div>
                      ))}
                    </div>
                  ))
                : result.map((line, i) => (
                    <div key={i} style={s.barLine}>{line}</div>
                  ))}
            </div>
            <div style={s.actionRow}>
              <button onClick={copyResult} style={s.actionBtn(false)}>
                {copied ? '✓ Copied!' : '⧉ Copy Bars'}
              </button>
              <button onClick={() => setTeleprompter(true)} style={s.actionBtn(true)}>
                📺 Teleprompter Mode
              </button>
              <button onClick={generate} style={s.actionBtn(false)}>
                🔄 Regenerate
              </button>
            </div>

            {/* Suno Style Prompt Section */}
            <div style={s.sunoCard}>
              <div style={{ fontSize: '11px', letterSpacing: '3px', color: '#9a50ff', textTransform: 'uppercase', marginBottom: '0.75rem' }}>
                🎵 Get Suno Style Prompt for This
              </div>
              <div style={s.pickerRow}>
                {MOODS.map(m => (
                  <button key={m} style={s.pickerBtn(mood === m)} onClick={() => setMood(m)}>{m}</button>
                ))}
              </div>
              <div style={s.pickerRow}>
                {VOCAL_OPTIONS.map(v => (
                  <button key={v} style={s.pickerBtn(vocals === v)} onClick={() => setVocals(v)}>{v}</button>
                ))}
              </div>
              <button onClick={getSunoPrompt} disabled={sunoLoading} style={s.sunoBtn}>
                {sunoLoading ? 'Writing style prompt...' : '🎵 Get Suno Style Prompt for This'}
              </button>
              {sunoPrompt && (
                <>
                  <div style={{ ...s.sunoPromptText, marginTop: '1rem' }}>{sunoPrompt}</div>
                  <button onClick={copySunoPrompt} style={{ ...s.actionBtn(false), width: '100%' }}>
                    {sunoCopied ? '✓ Copied!' : '⧉ Copy Suno Prompt'}
                  </button>
                </>
              )}
            </div>

            {/* MusicAPI Affiliate Banner */}
            <div style={{ background: '#0d0a1a', border: '1px solid #2a1a4a', borderRadius: '10px', padding: '1rem 1.25rem', marginTop: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
              <div>
                <div style={{ fontSize: '11px', letterSpacing: '3px', color: '#9a50ff', textTransform: 'uppercase', marginBottom: '0.25rem' }}>🎵 Turn Your Freestyle Into a Real Song</div>
                <div style={{ color: '#7a6a8a', fontSize: '13px' }}>Add a beat and vocals to your bars with MusicAPI</div>
              </div>
              <a href="https://www.musicapi.ai?via=stephen-kennedy" target="_blank" rel="noopener noreferrer"
                style={{ background: '#7a00ff', color: '#ffffff', borderRadius: '8px', padding: '0.6rem 1.25rem', fontSize: '13px', fontWeight: '700', fontFamily: 'Georgia, serif', textDecoration: 'none', whiteSpace: 'nowrap' }}>
                Try MusicAPI →
              </a>
            </div>

            <button onClick={handleShuffle} style={{ ...s.shuffleBtn, marginTop: '0.75rem' }}>
              🔀 New Objects → New Challenge
            </button>
          </>
        )}

        {/* Footer CTA */}
        <div style={{ textAlign: 'center', padding: '2rem 0', borderTop: '1px solid #1e1810', marginTop: '2rem' }}>
          <div style={{ fontSize: '12px', color: '#3a3020', marginBottom: '0.5rem' }}>Want to find rhymes for a specific word?</div>
          <Link href="/" style={{ color: '#c8a86a', fontSize: '13px', textDecoration: 'none' }}>← Back to Rhyme Finder</Link>
        </div>
      </main>

      <SiteFooter />
    </>
  )
}