// 鉴权前端工具：token 存于 cookie，便于 SSR 路由守卫读取
export const TOKEN_COOKIE = 'blog_token'
export const TOKEN_MAX_AGE = 7 * 24 * 60 * 60 // 秒，与后端 token 有效期一致

// 解析 cookie 字符串为对象
export function parseCookies(cookieStr) {
  const result = {}
  if (!cookieStr) return result
  cookieStr.split(';').forEach((pair) => {
    const idx = pair.indexOf('=')
    if (idx === -1) return
    const key = pair.slice(0, idx).trim()
    const val = pair.slice(idx + 1).trim()
    if (key) {
      try {
        result[key] = decodeURIComponent(val)
      } catch (e) {
        result[key] = val
      }
    }
  })
  return result
}

export function getTokenFromCookieString(cookieStr) {
  return parseCookies(cookieStr)[TOKEN_COOKIE] || ''
}

export function getClientToken() {
  if (typeof document === 'undefined') return ''
  return getTokenFromCookieString(document.cookie)
}

export function setTokenCookie(token) {
  if (typeof document === 'undefined') return
  document.cookie = `${TOKEN_COOKIE}=${encodeURIComponent(token)}; path=/; max-age=${TOKEN_MAX_AGE}; SameSite=Lax`
}

export function clearTokenCookie() {
  if (typeof document === 'undefined') return
  document.cookie = `${TOKEN_COOKIE}=; path=/; max-age=0; SameSite=Lax`
}

function b64urlDecode(str) {
  let s = String(str).replace(/-/g, '+').replace(/_/g, '/')
  while (s.length % 4) s += '='
  if (typeof atob === 'function') {
    const bin = atob(s)
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
    return new TextDecoder('utf-8').decode(bytes)
  }
  return Buffer.from(s, 'base64').toString('utf8')
}

// 仅解析 payload 用于 UI 显示/过期判断；签名由服务端校验，伪造 token 无法通过写接口
export function parseTokenPayload(token) {
  if (!token || typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 2) return null
  try {
    return JSON.parse(b64urlDecode(parts[0]))
  } catch (e) {
    return null
  }
}

export function isTokenExpired(payload) {
  if (!payload || typeof payload.exp !== 'number') return true
  return payload.exp < Date.now()
}
