import path from 'node:path'
import { fileURLToPath } from 'node:url'
import cors from 'cors'
import dotenv from 'dotenv'
import express from 'express'
import db from './db.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

dotenv.config({ path: path.resolve(__dirname, '../.env') })

const app = express()
const port = Number(process.env.PORT) || 3001

app.use(cors())
app.use(express.json())

app.get('/api/health', (_req, res) => {
  try {
    const row = db.prepare('SELECT 1 AS ok').get()
    res.json({ status: 'ok', db: row?.ok === 1 })
  } catch (error) {
    console.error('Health check failed:', error)
    res.status(500).json({ status: 'error', db: false })
  }
})

app.listen(port, () => {
  console.log(`API server listening on http://localhost:${port}`)
})
