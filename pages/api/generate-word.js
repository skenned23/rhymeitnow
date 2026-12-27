// pages/api/generate-word.js

export default async function handler(req, res) {
  // Owner-only tool: never available on the public site (production or preview).
  // It answers "not found" before reading the request or contacting GitHub or Anthropic.
  if (process.env.NODE_ENV !== 'development') return res.status(404).json({ error: 'Not found' })
  if (req.method !== 'POST') return res.status(405).end()

  const { word } = req.body
  if (!word) return res.status(400).json({ error: 'No word provided' })

  const systemPrompt = `You are a rhyme content expert generating structured JSON for an SEO rhyming dictionary site called RhymeItNow.

Leave famous_uses empty. Do not cite songs, artists, poems or other works in any field. Do not quote lyrics or attribute examples.

For each word, generate a JSON object with this exact structure (no markdown, no explanation, just valid JSON starting with a comma and the key):

,
  "word": {
    "intro": "2-3 sentence intro about the word's use in songwriting/poetry. Mention the rhyme family, genres it appears in, and emotional weight.",
    "perfect": ["word1", "word2", "word3", "word4", "word5", "word6", "word7", "word8"],
    "near": ["word1", "word2", "word3", "word4", "word5", "word6", "word7", "word8"],
    "slant": ["word1", "word2", "word3", "word4", "word5", "word6", "word7", "word8"],
    "famous_uses": [],
    "faq": [
      { "q": "What rhymes perfectly with [word]?", "a": "List 10-15 perfect rhymes with brief explanation of their use." },
      { "q": "What are near rhymes for [word]?", "a": "List 8-10 near rhymes with explanation." },
      { "q": "What are slant rhymes for [word]?", "a": "List 6-8 slant rhymes with explanation." },
      { "q": "How do you use [word] in a rap song?", "a": "Practical advice for rappers using this word." },
      { "q": "What is the best rhyme scheme for [word] in poetry?", "a": "Advice on rhyme schemes that work well with this word." }
    ],
    "pro_tip": "One paragraph of advanced, specific advice for songwriters or poets using this word.",
    "related": ["tag1", "tag2", "tag3", "tag4", "tag5", "tag6", "tag7", "tag8"],
    "seo_benefit": "4-6 word benefit phrase describing this word's best use — e.g. 'for Ballads & Heartbreak Songs' or 'for Rap & Intense Verse' or 'for Country & Folk Lyrics'"
  }

IMPORTANT: Output ONLY valid JSON in this exact format. No extra text. Start with a comma. Use the actual word in lowercase as the JSON key. Replace [word] with the actual word throughout in the FAQ questions. For perfect/near/slant arrays, provide real rhyming words only — no placeholders.`

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 2000,
        system: systemPrompt,
        messages: [{ role: 'user', content: `Generate the JSON entry for the word: ${word}` }],
      }),
    })

    const data = await response.json()

    if (data.error) {
      return res.status(200).json({ content: '', error: data.error.message })
    }

    // The model is never a source of record, even when it ignores the prompt.
    const fragment = (data.content?.[0]?.text || '').trim().replace(/^,/, '')
    const entries = Object.entries(JSON.parse('{' + fragment + '}'))
    if (entries.length !== 1 || entries[0][0] !== word.toLowerCase() ||
        !entries[0][1] || typeof entries[0][1] !== 'object' || Array.isArray(entries[0][1])) {
      return res.status(422).json({ error: 'Unexpected dictionary entry' })
    }
    entries[0][1].famous_uses = []
    const content = ',' + JSON.stringify(Object.fromEntries(entries)).slice(1, -1)
    return res.status(200).json({ content })

  } catch (err) {
    return res.status(500).json({ error: err.message })
  }
}