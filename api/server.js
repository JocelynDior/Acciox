// api/server.js (Phase 4, ONCE)
// The Acciox server. It finds every file in api/routes/ by itself, so later phases only add route files.
//
// A route file looks like this (and nothing else is needed):
//   import { Router } from 'express'
//   export const mount = '/api/proposals'
//   export const router = Router()
//   router.get('/', handler)
//
// Optional flags a route file may export:
//   export const open = true          no login needed (health, login and sign-up endpoints only)
//   export const allowPending = true  signed-in accounts still waiting for approval may use it
//                                     (chat, AI assistant, profile). Suspended accounts never can.
// Without a flag, a route needs a login AND an approved account.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { env } from './lib/env.js'
import { verifyToken } from './middleware/verifyToken.js'
import { requireApproved } from './middleware/requireApproved.js'
import { errorHandler, notFound } from './middleware/errorHandler.js'

const here = path.dirname(fileURLToPath(import.meta.url))
const routesDir = path.join(here, 'routes')

async function mountRoutes(app) {
  const files = fs.readdirSync(routesDir).filter((f) => f.endsWith('.js')).sort()
  for (const file of files) {
    const mod = await import(pathToFileURL(path.join(routesDir, file)).href)
    if (typeof mod.mount !== 'string' || !mod.mount.startsWith('/api/') || typeof mod.router !== 'function') {
      throw new Error(`api/routes/${file} must export "mount" (a path starting with /api/) and "router"`)
    }
    const guards = mod.open ? [] : mod.allowPending ? [verifyToken] : [verifyToken, requireApproved]
    app.use(mod.mount, ...guards, mod.router)
    console.log(`mounted ${mod.mount} (${file})${mod.open ? ' [open]' : mod.allowPending ? ' [pending allowed]' : ''}`)
  }
}

export async function createApp() {
  const app = express()

  app.set('trust proxy', 1) // Render puts one proxy in front, so req.ip is the real visitor
  app.use(helmet())
  app.use(cors({
    origin(origin, callback) {
      // no Origin header = not a browser (health checks, curl): allow
      if (!origin || env.allowedOrigins.includes(origin)) return callback(null, true)
      return callback(null, false)
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type'],
    maxAge: 600,
  }))
  // Large enough for base64 uploads (logos 2 MB, receipts 10 MB). Each route checks its own limit.
  app.use(express.json({ limit: '15mb' }))

  await mountRoutes(app)

  app.use(notFound)
  app.use(errorHandler)
  return app
}

// Start listening only when this file is run directly (node api/server.js), not when tests import it.
const runDirectly = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
if (runDirectly) {
  createApp()
    .then((app) => app.listen(env.PORT, () => console.log(`Acciox API listening on port ${env.PORT}`)))
    .catch((err) => {
      console.error('Server failed to start:', err.message)
      process.exit(1)
    })
}
