import express from 'express'
import { runPlaywrightDetection } from './detector'

const app = express()
app.use(express.json())

const PORT = Number(process.env.PORT) || 4000

app.get('/health', (_req, res) => {
  res.json({ ok: true })
})

app.post('/detect', async (req, res) => {
  const url = req.body?.url
  if (!url || typeof url !== 'string') {
    return res.status(400).json({ error: 'Missing or invalid url' })
  }
  try {
    const result = await runPlaywrightDetection(url)
    res.json(result)
  } catch (err) {
    console.error('[Worker] Detection error:', err)
    res.status(500).json({ error: 'Detection failed' })
  }
})

app.listen(PORT, () => {
  console.log(`Tech detection worker listening on port ${PORT}`)
})
