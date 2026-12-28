import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * Host half of the "点着玩 / Click to play" bundle.
 *
 * The client module registers one conversation tab. This host half only
 * serves that tab's lines by reading a local Markdown document on each request.
 */
const NAME = 'dsh-dianzhewan'
const PLUGIN_DIR = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT_DOC = path.join(PLUGIN_DIR, '话本.md')

export const name = NAME

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

function short(err) {
  const text = err && err.message ? err.message : String(err == null ? '' : err)
  return text.replace(/\s+/g, ' ').trim().slice(0, 160)
}

/** Configure a source document through the plugin config or DIANZHEWAN_DOC. */
function resolveDoc(config) {
  const fromConfig = config && typeof config.docPath === 'string' ? config.docPath.trim() : ''
  const fromEnv = typeof process.env.DIANZHEWAN_DOC === 'string' ? process.env.DIANZHEWAN_DOC.trim() : ''
  const raw = fromConfig || fromEnv
  if (!raw) return DEFAULT_DOC
  return path.isAbsolute(raw) ? raw : path.resolve(PLUGIN_DIR, raw)
}

function readLines(doc) {
  const text = fs.readFileSync(doc, 'utf8')
  const lines = []
  for (const raw of text.split(/\r?\n/)) {
    const m = raw.match(/^\d+\.\s+(.+?)\s*$/)
    if (m && m[1]) lines.push(m[1])
  }
  return lines
}

export function apply(ctx, config = {}) {
  const docPath = resolveDoc(config)
  let routeError = ''
  const route = {
    path: '/api/dianzhewan.lines',
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: async () => {
      try {
        return json({ ok: true, lines: readLines(docPath) })
      } catch (e) {
        return json({ ok: false, lines: [], error: short(e) }, 500)
      }
    },
  }

  const register = (scope) => {
    try {
      const connection = scope && typeof scope.get === 'function' ? scope.get('connection') : undefined
      const reg = connection && connection.fetch ? connection.fetch.register : undefined
      if (typeof reg !== 'function') { routeError = 'connection 服务还没就绪'; return false }
      try {
        if (typeof ctx.effect === 'function') ctx.effect(() => reg(route), NAME + ': ' + route.path)
        else reg(route)
      } catch (e) { routeError = route.path + ' 挂不上：' + short(e); return false }
      return true
    } catch (e) { routeError = short(e); return false }
  }

  let routeTimer = null
  const stopRouteRetry = () => {
    if (routeTimer) {
      try { clearInterval(routeTimer) } catch (_e) {}
      routeTimer = null
    }
  }
  const tryRoutes = (scope) => {
    if (!register(scope)) return false
    stopRouteRetry()
    try { console.log('[点着玩] 话本接口已注册 ' + route.path + ' -> ' + docPath) } catch (_e) {}
    return true
  }
  const startRouteRetry = (scope) => {
    if (routeTimer) return
    let tries = 0
    routeTimer = setInterval(() => {
      try {
        tries += 1
        if (tryRoutes(scope)) return
        if (tries >= 60) {
          stopRouteRetry()
          try { console.log('[点着玩] 话本接口注册失败：' + (routeError || '不知道原因')) } catch (_e) {}
        }
      } catch (e) { routeError = short(e) }
    }, 1000)
    if (routeTimer && typeof routeTimer.unref === 'function') routeTimer.unref()
  }

  try {
    if (typeof ctx.inject === 'function') {
      ctx.inject(['connection'], (scope) => {
        try {
          if (tryRoutes(scope || ctx)) return
          startRouteRetry(scope || ctx)
        } catch (e) { routeError = short(e); startRouteRetry(scope || ctx) }
      })
    } else if (!tryRoutes(ctx)) {
      startRouteRetry(ctx)
    }
  } catch (e) { routeError = short(e) }

  try {
    ctx.on('dispose', () => { stopRouteRetry() })
  } catch (_e) {}
}
