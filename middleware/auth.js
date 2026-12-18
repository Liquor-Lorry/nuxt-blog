import axios from 'axios'
import {
  getTokenFromCookieString,
  parseTokenPayload,
  isTokenExpired,
  clearTokenCookie
} from '~/utils/auth'

// 服务端 SSR 调用自身接口需绝对地址（与 api/http.js 保持一致）
function serverBaseURL() {
  const port = process.env.API_PORT || process.env.PORT || '3500'
  return `http://127.0.0.1:${port}`
}

// 向服务端确认 token 签名/用户有效性，防止伪造或已失效的 token 仅凭 payload 进入编辑器
async function verifyTokenWithServer(token) {
  try {
    const base = process.server ? serverBaseURL() : ''
    const res = await axios.get(`${base}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      timeout: 5000
    })
    return !!(res.data && res.data.code === 'success')
  } catch (e) {
    return false
  }
}

// 需要登录的路由守卫（编辑器等）
export default async function({ req, redirect, route }) {
  let cookieStr = ''
  if (process.server) {
    cookieStr = (req && req.headers && req.headers.cookie) || ''
  } else if (typeof document !== 'undefined') {
    cookieStr = document.cookie
  }

  const token = getTokenFromCookieString(cookieStr)
  const payload = token && parseTokenPayload(token)
  const localValid = !!(payload && !isTokenExpired(payload))

  if (localValid) {
    const serverValid = await verifyTokenWithServer(token)
    if (serverValid) return
  }

  // 本地校验失败或服务端验签失败：清掉浏览器里的无效 cookie，避免残留导致状态混乱
  if (token && process.client) {
    clearTokenCookie()
  }

  const current = route && route.fullPath ? route.fullPath : '/'
  const query = current && current !== '/' ? `?redirect=${encodeURIComponent(current)}` : ''
  return redirect(`/login${query}`)
}
