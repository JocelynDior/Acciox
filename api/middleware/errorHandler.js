// api/middleware/errorHandler.js (Phase 4, ONCE)
// One place that turns errors into safe JSON. Details go to the server log, never to the browser.
import { env } from '../lib/env.js'

export function notFound(req, res) {
  res.status(404).json({ error: 'Not found' })
}

// Express recognises an error handler by its four arguments, so keep all four.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  // Bad input checked with zod
  if (err?.name === 'ZodError') {
    return res.status(400).json({
      error: 'Invalid request',
      issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    })
  }

  // Errors that carry a client-side status (bad JSON, body too large, ...)
  const status = err?.status ?? err?.statusCode
  if (Number.isInteger(status) && status >= 400 && status < 500) {
    const message = status === 413 ? 'Request too large' : status === 400 ? 'Bad request' : 'Request failed'
    return res.status(status).json({ error: message })
  }

  // Everything else is our fault: log it, say nothing useful to the caller.
  console.error(`[error] ${req.method} ${req.path}:`, err?.message ?? err)
  res.status(500).json({
    error: 'Something went wrong',
    ...(env.debugErrors ? { debug: `${req.method} ${req.path}: ${err?.message ?? err}` } : {}),
  })
}

export default errorHandler
