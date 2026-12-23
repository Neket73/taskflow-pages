// Loopback-only gateway for the disposable test cluster. Never shipped to Pages.
import http from 'node:http'
http.createServer((req, res) => {
  const match = req.url.match(/^\/(auth|rest)\/v1(\/.*)?$/)
  if (!match) return res.writeHead(404).end()
  const cors = {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info, prefer, accept-profile, content-profile, x-supabase-api-version, range, range-unit',
    'access-control-allow-methods': 'GET, POST, PATCH, DELETE, OPTIONS, HEAD',
    'access-control-expose-headers': 'Content-Range, X-Supabase-Api-Version'
  }
  if (req.method === 'OPTIONS') return res.writeHead(204, cors).end()
  const headers = { ...req.headers }
  if (headers.authorization === 'Bearer sb_publishable_local_testing_only') delete headers.authorization
  const upstream = http.request({
    hostname: '127.0.0.1', port: match[1] === 'auth' ? 55322 : 55323,
    path: match[2] || '/', method: req.method, headers
  }, response => {
    res.writeHead(response.statusCode, { ...response.headers, ...cors })
    response.pipe(res)
  })
  upstream.on('error', () => res.writeHead(502, cors).end())
  req.pipe(upstream)
}).listen(55321, '127.0.0.1')
