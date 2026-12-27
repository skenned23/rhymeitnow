// pages/api/commit-words.js
export default async function handler(req, res) {
  // Owner-only tool: never available on the public site (production or preview).
  // It answers "not found" before reading the request or contacting GitHub or Anthropic.
  if (process.env.NODE_ENV !== 'development') return res.status(404).json({ error: 'Not found' })
  if (req.method !== 'POST') return res.status(405).end()

  const { content } = req.body
  if (!content) return res.status(400).json({ error: 'No content provided' })

  const sanitized = content.trim()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2013|\u2014/g, '-')
    .replace(/[^\x00-\x7F]/g, '')
  // Check exactly the normalized fragment that would be appended, before network access.
  try {
    const entries = Object.values(JSON.parse('{' + sanitized.replace(/^,/, '') + '}'))
    if (!sanitized.startsWith(',') || !entries.length || entries.some(entry =>
      !entry || typeof entry !== 'object' || Array.isArray(entry) ||
      ('famous_uses' in entry && (!Array.isArray(entry.famous_uses) || entry.famous_uses.length)))) {
      return res.status(400).json({ error: 'Only new entries without references are allowed' })
    }
  } catch {
    return res.status(400).json({ error: 'Invalid dictionary fragment' })
  }

  const GITHUB_TOKEN = process.env.GITHUB_TOKEN
  const REPO = 'skenned23/rhymeitnow'
  const FILE_PATH = 'data/words-content.json'
  const BASE = `https://api.github.com/repos/${REPO}`

  try {
    // 1. Get file SHA and download URL
    const metaRes = await fetch(`${BASE}/contents/${FILE_PATH}`, {
      headers: {
        Authorization: `Bearer ${GITHUB_TOKEN}`,
        Accept: 'application/vnd.github+json',
      },
    })
    const metaData = await metaRes.json()
    const sha = metaData.sha
    const downloadUrl = metaData.download_url

    // 2. Fetch actual content via download_url (no size limit)
    const rawRes = await fetch(downloadUrl, {
      headers: { Authorization: `Bearer ${GITHUB_TOKEN}` },
    })
    const currentContent = await rawRes.text()

    // 3. Insert before final closing }
    const trimmed = currentContent.trimEnd()
    const lastBrace = trimmed.lastIndexOf('}')
    if (lastBrace === -1) {
      return res.status(500).json({ error: 'Could not find closing brace in words-content.json' })
    }

    const newContent = trimmed.slice(0, lastBrace) + sanitized + '\n}'

    // 4. Commit updated file
    const updateRes = await fetch(`${BASE}/contents/${FILE_PATH}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${GITHUB_TOKEN}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: `Add word entries via generator`,
        content: Buffer.from(newContent).toString('base64'),
        sha,
      }),
    })

    const updateData = await updateRes.json()
    if (updateData.commit) {
      res.status(200).json({ success: true, commit: updateData.commit.sha })
    } else {
      res.status(500).json({ error: updateData.message || 'GitHub update failed' })
    }
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}
