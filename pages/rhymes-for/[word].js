import { useState } from 'react'
import fs from 'fs'
import path from 'path'
import Head from 'next/head'
import Link from 'next/link'
import { SiteNav, SiteFooter } from '../../components/Layout'

// Word data comes from small per-word files made by scripts/split-words.js (runs before every build),
// never from the 18 MB data/words-content.json: parsing that on each request burned Vercel CPU.
const GENERATED = path.join(process.cwd(), 'data', 'generated')

// Unknown or malformed words: cache the 404 for a day so repeat bot hits don't re-run this function.
const NOT_FOUND = { notFound: true, revalidate: 86400 }

export async function getStaticPaths() {
  const words = JSON.parse(fs.readFileSync(path.join(GENERATED, 'word-index.json'), 'utf-8'))
  const paths = words.map(word => ({ params: { word } }))
  return { paths, fallback: 'blocking' }
}

export async function getStaticProps({ params }) {
  const { word } = params

  // Redirect uppercase URLs to lowercase
  if (word !== word.toLowerCase()) {
    return NOT_FOUND
  }

  // Only plain words map to a data file (also blocks path tricks like "../").
  if (!/^[a-z0-9][a-z0-9 '\-]*$/.test(word)) {
    return NOT_FOUND
  }

  let data
  try {
    data = JSON.parse(fs.readFileSync(path.join(GENERATED, 'words', `${word}.json`), 'utf-8'))
  } catch {
    // Redirect unknown words to homepage
    return NOT_FOUND
  }

  // existingWords = the rhyme/related words that already have their own page (precomputed at build).
  // Only those get turned into internal links — everything else stays
  // as copy-to-clipboard so we never link to a page that doesn't exist yet.
  return { props: { word, content: data.content, existingWords: data.existingWords } }
}

const CATEGORIES = [
  { key: 'perfect', label: 'Perfect Rhymes', accent: '#c8a86a' },
  { key: 'near', label: 'Near Rhymes', accent: '#7aafc8' },
  { key: 'slant', label: 'Slant Rhymes', accent: '#8dba8a' },
]

// Additional labels are confined to the reviewed static lists.
const STATIC_CATEGORIES = [
  ...CATEGORIES,
  { key: 'variants', label: 'Depends on pronunciation', accent: '#d6b87c' },
  { key: 'homophones', label: 'Homophones (same sound)', accent: '#d6b87c' },
]

export default function RhymesForWord({ word, content, existingWords }) {
  const [results, setResults] = useState(null)
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(null)
  const [inputWord, setInputWord] = useState('')

  const existingSet = new Set(existingWords || [])

  const findRhymes = async (w) => {
    const searchWord = w || word
    setLoading(true)
    try {
      const res = await fetch('/api/rhymes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ word: searchWord }),
      })
      const data = await res.json()
      setResults(data)
    } catch {
      console.error('Failed to fetch rhymes')
    } finally {
      setLoading(false)
    }
  }

  const copyWord = (w) => {
    navigator.clipboard?.writeText(w)
    setCopied(w)
    setTimeout(() => setCopied(null), 1400)
  }

  const hasStaticRhymes = content.perfect?.length || content.near?.length || content.slant?.length

  // Shared button style for the copy-to-clipboard fallback
  const chipStyle = (isCopied, accent) => ({
    background: isCopied ? accent : '#1e1a0e',
    color: isCopied ? '#0e0c08' : '#c8b890',
    border: `1px solid ${isCopied ? accent : '#302818'}`,
    borderRadius: '4px',
    padding: '4px 10px',
    fontSize: '13px',
    cursor: 'pointer',
    fontFamily: 'Georgia, serif',
    fontStyle: 'italic',
    textDecoration: 'none',
    display: 'inline-block',
  })

  return (
    <>
      <Head>
        <title>{`Words That Rhyme With ${word} | ${content.seo_benefit || 'Perfect, Near & Slant Rhymes'} | RhymeItNow`}</title>
        <meta name="description" content={content.intro ? content.intro.slice(0, 155) + '…' : `Find perfect, near & slant rhymes for "${word}". Free rhyme finder for songwriters and poets.`} />
        <meta property="og:title" content={`Rhymes for "${word}" | RhymeItNow`} />
        <meta property="og:description" content={content.intro} />
        <link rel="canonical" href={`https://rhymeitnow.com/rhymes-for/${word}`} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          "mainEntity": (content.faq || []).map(f => ({
            "@type": "Question",
            "name": f.q,
            "acceptedAnswer": { "@type": "Answer", "text": f.a }
          }))
        }).replace(/</g, '\\u003c') }} />
      </Head>

      <SiteNav />

      <main style={{ maxWidth: '820px', margin: '0 auto', padding: '2rem 1.5rem' }}>

        <div style={{ fontSize: '13px', color: '#5a4e38', marginBottom: '1.5rem' }}>
          <Link href="/" style={{ color: '#c8a86a', textDecoration: 'none' }}>RhymeItNow</Link>
          <span style={{ margin: '0 0.5rem', color: '#3a3020' }}>→</span>
          <span>Rhymes for "{word}"</span>
        </div>

        <h1 style={{ fontSize: 'clamp(1.6rem, 4vw, 2.4rem)', fontWeight: '700', color: '#f0e4c8', marginBottom: '1rem', letterSpacing: '-0.5px' }}>
          Words That Rhyme With "{word}" — Rhymes for Songwriters & Poets
        </h1>

        <p style={{ fontSize: '1rem', lineHeight: '1.8', color: '#8a7a5a', marginBottom: '2rem', borderLeft: '3px solid #c8a86a', paddingLeft: '1rem' }}>
          {content.intro}
        </p>

        {hasStaticRhymes && (
          <div style={{ marginBottom: '2.5rem' }}>
            <h2 style={{ fontSize: '1.3rem', marginBottom: '1.25rem', color: '#f0e4c8', fontWeight: '700' }}>
            What Rhymes With "{word}"?
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
              {STATIC_CATEGORIES.map(cat => (
                (content[cat.key]?.length > 0) && (
                  <div key={cat.key} style={{ background: '#130f08', borderRadius: '10px', padding: '1.25rem', borderTop: `3px solid ${cat.accent}` }}>
                    <div style={{ fontSize: '11px', letterSpacing: '2px', color: cat.accent, textTransform: 'uppercase', marginBottom: '0.75rem' }}>{cat.label}</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {content[cat.key].map(w => {
                        const label = content.displayNames?.[w] ?? w
                        return existingSet.has(w) ? (
                          <Link key={w} href={`/rhymes-for/${w}`} style={chipStyle(false, cat.accent)}>
                            {label}
                          </Link>
                        ) : (
                          <button key={w} onClick={() => copyWord(label)} style={chipStyle(copied === label, cat.accent)}>
                            {copied === label ? '✓' : label}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )
              ))}
            </div>
          </div>
        )}

        <div style={{ background: '#130f08', border: '1px solid #251e10', borderRadius: '12px', padding: '2rem', marginBottom: '2.5rem' }}>
          {!results && !loading && (
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: '14px', color: '#7a6a4a', marginBottom: '1rem' }}>
                Find rhymes for <em style={{ color: '#c8a86a' }}>"{word}"</em> — or search any word
              </div>
              <div style={{ display: 'flex', gap: '0.6rem', maxWidth: '400px', margin: '0 auto 1rem' }}>
                <input
                  type="text"
                  value={inputWord}
                  onChange={e => setInputWord(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && findRhymes(inputWord || word)}
                  placeholder={word}
                  style={{ flex: 1, minWidth: 0, padding: '0.75rem 1rem', fontSize: '1rem', background: '#1a1510', border: '1px solid #3a2e1a', borderRadius: '8px', color: '#f0e4c8', fontFamily: 'Georgia, serif' }}
                />
                <button onClick={() => findRhymes(inputWord || word)}
                  style={{ padding: '0.75rem 1.25rem', background: '#c8a86a', color: '#0e0c08', border: 'none', borderRadius: '8px', fontSize: '0.9rem', fontWeight: '700', cursor: 'pointer', fontFamily: 'Georgia, serif', whiteSpace: 'nowrap' }}>
                  Find →
                </button>
              </div>
            </div>
          )}

          {loading && (
            <div style={{ textAlign: 'center', padding: '1rem', color: '#7a6a4a' }}>
              <div style={{ display: 'inline-block', width: '24px', height: '24px', border: '2px solid #2a2010', borderTop: '2px solid #c8a86a', borderRadius: '50%', animation: 'spin 0.8s linear infinite', marginBottom: '0.5rem' }} />
              <p style={{ fontSize: '0.9rem' }}>Finding rhymes...</p>
            </div>
          )}

          {results && !loading && (
            <div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
                {CATEGORIES.map(cat => (
                  <div key={cat.key} style={{ borderTop: `3px solid ${cat.accent}`, paddingTop: '0.75rem' }}>
                    <div style={{ fontSize: '11px', letterSpacing: '2px', color: cat.accent, textTransform: 'uppercase', marginBottom: '0.75rem' }}>{cat.label}</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {/* Live search results come from the API, not build-time data,
                          so we can't safely verify these words have their own page —
                          keep these as copy-to-clipboard only. */}
                      {(results[cat.key] || []).map(w => (
                        <button key={w} onClick={() => copyWord(w)} style={chipStyle(copied === w, cat.accent)}>
                          {copied === w ? '✓' : w}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <button onClick={() => setResults(null)} style={{ background: 'none', border: 'none', color: '#4a4030', fontSize: '12px', cursor: 'pointer', marginTop: '0.5rem' }}>← Search again</button>
            </div>
          )}
        </div>

        {content.famous_uses?.length > 0 && (
          <>
            <h2 style={{ fontSize: '1.3rem', marginBottom: '1rem', color: '#f0e4c8', fontWeight: '700' }}>
              Famous uses of "{word}" in music and poetry
            </h2>
            <div style={{ display: 'grid', gap: '10px', marginBottom: '2.5rem' }}>
              {(content.famous_uses || []).map((use, i) => (
                <div key={i} style={{ background: '#130f08', borderRadius: '8px', padding: '1rem 1.25rem', borderLeft: '3px solid #c8a86a' }}>
                  <div style={{ fontSize: '13px', fontWeight: '700', color: '#c8a86a', marginBottom: '4px' }}>{use.context}</div>
                  <div style={{ fontSize: '14px', color: '#7a6a4a', lineHeight: '1.6' }}>{use.note}</div>
                </div>
              ))}
            </div>
          </>
        )}

        <h2 style={{ fontSize: '1.3rem', marginBottom: '1rem', color: '#f0e4c8', fontWeight: '700' }}>
          Frequently asked questions
        </h2>
        <div style={{ marginBottom: '2.5rem' }}>
          {(content.faq || []).map((item, i) => (
            <div key={i} style={{ borderBottom: '1px solid #1e1810', paddingBottom: '1rem', marginBottom: '1rem' }}>
              <div style={{ fontWeight: '700', fontSize: '15px', color: '#d8c8a8', marginBottom: '6px' }}>{item.q}</div>
              <div style={{ fontSize: '14px', color: '#7a6a4a', lineHeight: '1.7' }}>{item.a}</div>
            </div>
          ))}
        </div>

        <h2 style={{ fontSize: '1.3rem', marginBottom: '1rem', color: '#f0e4c8', fontWeight: '700' }}>
          Related words to explore
        </h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '2.5rem' }}>
          {(content.related || []).map(r => {
            // Link only when the word has its own page; themes and phrases without a page
            // stay visible as plain labels instead of links to a "not found" address.
            const lower = String(r).toLowerCase()
            const target = existingSet.has(r) ? r : (existingSet.has(lower) ? lower : null)
            const relatedStyle = { background: '#130f08', border: '1px solid #251e10', borderRadius: '20px', padding: '6px 14px', fontSize: '14px', color: '#7a6a4a', textDecoration: 'none', fontStyle: 'italic' }
            return target ? (
              <Link key={r} href={`/rhymes-for/${target}`} style={relatedStyle}>
                {r}
              </Link>
            ) : (
              <span key={r} style={relatedStyle}>
                {r}
              </span>
            )
          })}
        </div>
<div style={{ textAlign: 'center', padding: '2rem', background: '#130f08', border: '1px solid #251e10', borderRadius: '12px', marginBottom: '1.5rem' }}>

  <div style={{ fontSize: '16px', color: '#d8c8a8', marginBottom: '1rem', fontWeight: '700' }}>

    Got your rhymes for "{word}"? Turn them into bars.

  </div>

  <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>

    <Link href="/rap-builder" style={{ display: 'inline-block', padding: '0.85rem 1.75rem', background: '#c8a86a', color: '#0e0c08', borderRadius: '8px', fontSize: '15px', fontWeight: '700', textDecoration: 'none', fontFamily: 'Georgia, serif' }}>

      Try the Rap Builder →

    </Link>

    <Link href="/freestyle" style={{ display: 'inline-block', padding: '0.85rem 1.75rem', background: 'transparent', color: '#c8a86a', border: '1px solid #c8a86a', borderRadius: '8px', fontSize: '15px', fontWeight: '700', textDecoration: 'none', fontFamily: 'Georgia, serif' }}>

      Freestyle Challenge →

    </Link>

  </div>

</div>


        <div style={{ textAlign: 'center', padding: '2rem', background: '#130f08', border: '1px solid #251e10', borderRadius: '12px' }}>
          <div style={{ fontSize: '14px', color: '#5a4e38', marginBottom: '0.75rem' }}>Search any word on RhymeItNow</div>
          <Link href="/" style={{ display: 'inline-block', padding: '0.85rem 2rem', background: '#c8a86a', color: '#0e0c08', borderRadius: '8px', fontSize: '15px', fontWeight: '700', textDecoration: 'none', fontFamily: 'Georgia, serif' }}>
            Back to Rhyme Finder →
          </Link>
        </div>
      </main>

      <SiteFooter />
    </>
  )
}