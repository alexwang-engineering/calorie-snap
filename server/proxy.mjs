import express from 'express'
import { readFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'
import { cleanEstimate, cleanMeal, mealProblem, originAllowed, photoProblem } from './guard.mjs'
import { extractJson, parseMeal, PROMPT_V1_BASELINE } from './mealParser.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))

// Load .env — packaged app passes CALORIE_SNAP_ENV_DIR (Application Support);
// dev falls back to the project root.
const envCandidates = [
  process.env.CALORIE_SNAP_ENV_DIR && resolve(process.env.CALORIE_SNAP_ENV_DIR, '.env'),
  resolve(__dirname, '..', '.env'),
].filter(Boolean)
for (const envPath of envCandidates) {
  try {
    const envContent = readFileSync(envPath, 'utf-8')
    for (const line of envContent.split('\n')) {
      const match = line.match(/^([A-Z_]+)=(.*)$/)
      if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, '')
    }
    break
  } catch {
    // try the next candidate
  }
}

const app = express()

// LAN mode (npm run proxy:lan): serve the built app + APIs to phones on the
// same network. Default stays loopback-only.
const LAN_MODE = process.env.CALORIE_SNAP_LAN === '1'
if (LAN_MODE) {
  app.use(express.static(resolve(__dirname, '..', 'dist')))
}

const packaged = Boolean(process.env.CALORIE_SNAP_ENV_DIR)
app.use('/api', (req, res, next) => {
  const { origin, host } = req.headers
  if (!originAllowed(origin, host, { packaged })) {
    res.status(403).json({ error: 'This page may not use the Calorie Snap server.' })
    return
  }
  if (origin) res.setHeader('Access-Control-Allow-Origin', origin)
  res.setHeader('Vary', 'Origin')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  if (req.method === 'OPTIONS') {
    res.sendStatus(204)
    return
  }
  next()
})
app.use(express.json({ limit: '10mb' })) // after the check above, so a refused page cannot make it read 10 MB

const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY
if (!ANTHROPIC_API_KEY) {
  console.error('ANTHROPIC_API_KEY is not set. Add it to .env or set as environment variable.')
  process.exit(1)
}

app.post('/api/analyze-food', async (req, res) => {
  const problem = photoProblem(req.body)
  if (problem) {
    res.status(400).json({ error: problem })
    return
  }
  const { imageBase64, mediaType } = req.body

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      signal: AbortSignal.timeout(60_000),
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 512,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: { type: 'base64', media_type: mediaType, data: imageBase64 },
              },
              {
                type: 'text',
                text: 'Look at this food image. Estimate the nutrition for a typical serving. Reply ONLY with a JSON object (no markdown, no explanation): {"name":"...","calories":number,"protein":number,"carbs":number,"fat":number,"amount":"..."}. Use realistic values. If you cannot identify food, use {"name":"Unknown food","calories":0,"protein":0,"carbs":0,"fat":0,"amount":"1 serving"}.',
              },
            ],
          },
        ],
      }),
    })

    if (!response.ok) {
      console.error('analyze-food: the AI service answered', response.status, await response.text())
      res.status(502).json({ error: 'The AI service did not answer. Please try again.' })
      return
    }

    const data = await response.json()
    const text = data.content?.[0]?.text ?? ''
    res.json(cleanEstimate(extractJson(text)))
  } catch (err) {
    console.error('analyze-food failed:', err)
    res.status(500).json({ error: 'The photo could not be read. Please try again.' })
  }
})

app.post('/api/parse-meal', async (req, res) => {
  const problem = mealProblem(req.body)
  if (problem) {
    res.status(400).json({ error: problem })
    return
  }
  const { text } = req.body

  try {
    // Eval winner (2026-07-09): v1 100% pass vs v2 75% — see server/eval/run-eval.js
    const parsed = await parseMeal(text, PROMPT_V1_BASELINE)
    res.json(cleanMeal(parsed))
  } catch (err) {
    console.error('parseMeal failed:', err)
    res.status(500).json({ error: 'Meal parsing failed. Please try again.' })
  }
})

// A body that is too big or is not JSON: a short answer, not Express's page with a stack trace.
app.use((err, _req, res, next) => {
  if (res.headersSent) { next(err); return }
  const status = err.status >= 400 && err.status < 500 ? err.status : 500
  if (status === 500) console.error(err)
  res.status(status).json({ error: status === 413 ? 'The photo is too large.' : 'The request could not be read.' })
})

const PORT = 5174
app.listen(PORT, LAN_MODE ? '0.0.0.0' : '127.0.0.1', error => {
  if (error) {
    console.error(error.code === 'EADDRINUSE' ? `Port ${PORT} is already in use: is another copy of the server running?` : error)
    process.exit(1)
  }
  console.log(`Calorie Snap proxy running at http://127.0.0.1:${PORT}`)
})
