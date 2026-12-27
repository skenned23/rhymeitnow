// Runs before `next build` (npm "prebuild"). Splits data/words-content.json (the master file that
// /generator and /api/commit-words write to) into small files the server can read cheaply:
//   data/generated/word-index.json      -> ["word", ...]  (for getStaticPaths and the sitemap)
//   data/generated/words/<word>.json    -> { content, existingWords }  (one page's props)
// Why: /rhymes-for/[word] used to read and parse the whole 18 MB master file on every request,
// which burned through Vercel's Fluid Active CPU allowance when bots crawled the site.
const fs = require('fs')
const path = require('path')

const root = path.join(__dirname, '..')
const src = path.join(root, 'data', 'words-content.json')
const outDir = path.join(root, 'data', 'generated')
const wordsDir = path.join(outDir, 'words')

const wordsContent = JSON.parse(fs.readFileSync(src, 'utf-8'))
const words = Object.keys(wordsContent)
const pronunciationReview = require('../data/pronunciation-review.json')
for (const word of Object.keys(pronunciationReview)) {
  if (!Object.hasOwn(wordsContent, word)) throw new Error('Missing reviewed headword: ' + word)
}

// Only the reviewed claim at this headword may be held. Never hide a replacement by position.
const holds = require('../data/reference-holds.json')
const { createHash } = require('node:crypto')
// Pin the existing nonempty lists, including their word, order and full records.
// New words may omit the field or use []. Changes require a source review and a new pin.
const referenceLists = []
for (const word of [...words].sort()) {
  const refs = wordsContent[word].famous_uses
  if (refs === undefined) continue
  if (!Array.isArray(refs)) throw new Error('Invalid reference list for ' + word)
  if (refs.length) referenceLists.push([word, refs])
}
const approved = '5c9fb75d28608af9240eb0c66d5e7b89245d7b04a0ce99aa1bccd62bc78a8ac8'
if (createHash('sha256').update(JSON.stringify(referenceLists)).digest('hex') !== approved) {
  throw new Error('Unreviewed reference change. Check sources before updating the approved digest.')
}

// Keep existing single holds and check every additional hold independently.
for (const [word, value] of Object.entries(holds)) {
  const entry = wordsContent[word]
  const digests = Array.isArray(value) ? value : [value]
  if (!entry || !digests.length) throw new Error('Review invalid source holds for ' + word)
  for (const digest of digests) {
    const retained = entry.famous_uses.filter(({context, note}) =>
      createHash('sha256').update(JSON.stringify([context, note || ''])).digest('hex') !== digest)
    if (retained.length !== entry.famous_uses.length - 1) {
      throw new Error('Review outdated source hold for ' + word)
    }
    entry.famous_uses = retained
  }
}

fs.rmSync(outDir, { recursive: true, force: true })
fs.mkdirSync(wordsDir, { recursive: true })

// Own keys only: a plain lookup like wordsContent['constructor'] finds a built-in JavaScript
// property and wrongly counted "constructor" as a word that has a page.
const hasPage = w => typeof w === 'string' && Object.prototype.hasOwnProperty.call(wordsContent, w)

for (const word of words) {
  const content = { ...wordsContent[word] }
  // Retain the first display spelling and category. Never rank or infer sounds here.
  const seen = new Set([word])
  for (const group of ['perfect', 'near', 'slant']) {
    if (!content[group]) continue
    content[group] = content[group].filter(item => {
      const key = item.trim().toLowerCase()
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  }
  // Apply only reviewed moves to the deduplicated, reference-filtered record.
  if (Object.hasOwn(pronunciationReview, word)) {
    const review = pronunciationReview[word]
    for (const [term, from, to] of review.moves) {
      const index = content[from].indexOf(term)
      const target = content[to] ??= []
      if (index < 0 || target.includes(term)) {
        throw new Error('Stale pronunciation decision: ' + word + ' / ' + term)
      }
      content[from].splice(index, 1)
      target.push(term)
    }
    if (review.displayNames) content.displayNames = review.displayNames
    if (review.intro) content.intro = review.intro
    if (review.pro_tip) content.pro_tip = review.pro_tip
    content.faq = content.faq.map((item, i) =>
      review.answers[i] ? { ...item, a: review.answers[i] } : item)
  }
  // Same rule as before: only rhyme/related words that have their own page become links.
  const candidateWords = [
    ...(content.perfect || []),
    ...(content.near || []),
    ...(content.slant || []),
    ...(content.variants || []),
    ...(content.homophones || []),
    ...(content.related || []),
  ]
  const existingWords = candidateWords.filter(hasPage)
  // A capitalised related word (e.g. "Americana") whose lowercase page exists links straight to that page.
  for (const r of content.related || []) {
    const lower = typeof r === 'string' ? r.toLowerCase() : r
    if (lower !== r && hasPage(lower) && !existingWords.includes(lower)) existingWords.push(lower)
  }
  fs.writeFileSync(path.join(wordsDir, `${word}.json`), JSON.stringify({ content, existingWords }))
}

fs.writeFileSync(path.join(outDir, 'word-index.json'), JSON.stringify(words))
console.log(`split-words: wrote ${words.length} word files to data/generated/`)

// Blog article addresses for the sitemap: one per data/posts/*.md, the same rule /blog/[slug] uses.
const postsDir = path.join(root, 'data', 'posts')
const blogSlugs = fs.readdirSync(postsDir).filter(f => f.endsWith('.md')).map(f => f.replace('.md', '')).sort()
fs.writeFileSync(path.join(outDir, 'blog-index.json'), JSON.stringify(blogSlugs))
console.log(`split-words: listed ${blogSlugs.length} blog posts in data/generated/blog-index.json`)
