/**
 * Host half of dsh-balance-reminder.
 *
 * The Client half renders a bottom status bar. The balance itself is read here
 * so the account token stays on the Host: the route below resolves the stored
 * DeepSeek account grant once per request and asks the official API balance
 * endpoint (`api.deepseek.com/user/balance`). That endpoint stays available
 * when the Platform account web API (`platform.deepseek.com`) is degraded.
 *
 * The route is admitted through the same browser-session authentication as
 * `/api` (`ctx.connection.authentication`), so only the owner browser can read
 * it. The response is a small JSON projection:
 * `{ ok: true, normal: Wallet[], bonus: Wallet[] }`.
 */

const ROUTE = '/balance-reminder/summary'
const ACCOUNT_KEY = 'deepseek-account-platform/default'

function writeJson(res, status, body) {
  const text = JSON.stringify(body)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': String(Buffer.byteLength(text)),
  })
  res.end(text)
}

function walletsFromBalance(payload) {
  const infos = Array.isArray(payload && payload.balance_infos) ? payload.balance_infos : []
  const normal = []
  const bonus = []
  for (const info of infos) {
    if (!info || typeof info !== 'object') continue
    const currency = typeof info.currency === 'string' ? info.currency : null
    if (!currency) continue
    const toppedUp = info.topped_up_balance ?? info.total_balance ?? '0'
    const granted = info.granted_balance ?? '0'
    normal.push({ currency, balance: String(toppedUp) })
    bonus.push({ currency, balance: String(granted) })
  }
  return { normal, bonus }
}

export const inject = ['webServer', 'credentials', 'connection']

export function apply(ctx) {
  const route = {
    kind: 'exact',
    path: ROUTE,
    // Admission is done explicitly below so it works on both the Web carrier
    // and the Desktop shell carrier, where named-route Peer admission differs.
    auth: 'anonymous',
    handler: async (req, res) => {
      try {
        const connection = ctx.get('connection')
        if (!connection || typeof connection.admit !== 'function') {
          writeJson(res, 503, { ok: false, error: 'authentication unavailable' })
          return
        }
        let admission
        try {
          admission = connection.admit({
            headers: req.headers,
            method: req.method,
            url: new URL(req.url || ROUTE, 'http://localhost').href,
          })
        } catch (error) {
          writeJson(res, 503, { ok: false, error: 'authentication unavailable' })
          return
        }
        if (!admission || !admission.peer) {
          const status = admission && (admission.rejection === 403 || admission.rejection === 503)
            ? admission.rejection
            : 401
          writeJson(res, status, { ok: false, error: 'unauthorized' })
          return
        }

        let record
        try {
          record = await ctx.credentials.readRecord(ACCOUNT_KEY)
        } catch (error) {
          writeJson(res, 200, { ok: false, error: 'credential read failed' })
          return
        }
        const token = record && record.kind === 'grant' && record.payload && typeof record.payload.token === 'string'
          ? record.payload.token
          : null
        if (!token) {
          writeJson(res, 200, { ok: false, signedOut: true })
          return
        }

        let response
        try {
          response = await fetch('https://api.deepseek.com/user/balance', {
            headers: {
              accept: 'application/json',
              'x-dsh-auth-token': token,
            },
            signal: AbortSignal.timeout(10000),
          })
        } catch (error) {
          writeJson(res, 200, { ok: false, error: 'balance request failed' })
          return
        }
        if (!response.ok) {
          writeJson(res, 200, { ok: false, error: `balance endpoint HTTP ${response.status}`, status: response.status })
          return
        }
        let payload
        try {
          payload = await response.json()
        } catch (error) {
          writeJson(res, 200, { ok: false, error: 'balance response invalid' })
          return
        }
        const { normal, bonus } = walletsFromBalance(payload)
        writeJson(res, 200, { ok: true, normal, bonus, at: Date.now(), source: 'api' })
      } catch (error) {
        if (!res.headersSent) writeJson(res, 500, { ok: false, error: 'internal error' })
        else res.destroy()
      }
    },
  }

  ctx.effect(() => ctx.webServer.register(route), 'balance-reminder: host balance route')
}
