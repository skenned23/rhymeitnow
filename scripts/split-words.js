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
  // Same rule as before: only rhyme/related words that have their own page become links.
  const candidateWords = [
    ...(content.perfect || []),
    ...(content.near || []),
    ...(content.slant || []),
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
