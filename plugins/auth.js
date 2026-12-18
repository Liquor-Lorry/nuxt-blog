import Vue from 'vue'
import axios from 'axios'
import {
  getTokenFromCookieString,
  parseTokenPayload,
  isTokenExpired,
  setTokenCookie,
  clearTokenCookie
} from '~/utils/auth'

// 注入 $auth：提供响应式登录态与登录/退出能力
export default function(ctx, inject) {
  const state = Vue.observable({
    token: '',
    username: ''
  })

  // 初始化登录态：SSR 从请求 cookie 读取，客户端从 document.cookie 读取，
  // 保证服务端与客户端渲染一致
  let cookieStr = ''
  if (process.server) {
    cookieStr = (ctx.req && ctx.req.headers && ctx.req.headers.cookie) || ''
  } else if (typeof document !== 'undefined') {
    cookieStr = document.cookie
  }
  const initialToken = getTokenFromCookieString(cookieStr)
  if (initialToken) {
    const payload = parseTokenPayload(initialToken)
    if (payload && !isTokenExpired(payload)) {
      state.token = initialToken
      state.username = payload.username || ''
    }
  }

  function setSession(token, username) {
    const payload = parseTokenPayload(token)
    state.token = token
    state.username = username || (payload && payload.username) || ''
    setTokenCookie(token)
  }

  function clearSession() {
    state.token = ''
    state.username = ''
    clearTokenCookie()
  }

  // 从当前 cookie 重新同步登录态（同浏览器其他标签页登录/退出后保持一致）
  function syncFromCookie() {
    const cookie = typeof document !== 'undefined' ? document.cookie : ''
    const token = getTokenFromCookieString(cookie)
    const payload = token && parseTokenPayload(token)
    if (token && payload && !isTokenExpired(payload)) {
      state.token = token
      state.username = payload.username || ''
    } else {
      state.token = ''
      state.username = ''
    }
  }

  const auth = {
    state,
    get token() {
      return state.token
    },
    get username() {
      return state.username
    },
    get isLoggedIn() {
      const payload = state.token && parseTokenPayload(state.token)
      return !!(payload && !isTokenExpired(payload))
    },
    setSession,
    clearSession,
    syncFromCookie
  }

  inject('auth', auth)

  if (process.client) {
    // 切回标签页/窗口重新获得焦点时，与 cookie 对齐（多标签登录/退出后 UI 不再滞后）
    window.addEventListener('focus', syncFromCookie)
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) syncFromCookie()
    })

    // 带着 cookie 初始化时向服务端确认一次；仅当明确 401（token 失效）才清掉登录态
    if (state.token) {
      axios
        .get('/api/auth/me', {
          headers: { Authorization: `Bearer ${state.token}` }
        })
        .then((res) => {
          if (!(res.data && res.data.code === 'success')) clearSession()
        })
        .catch((err) => {
          const status = err && err.response && err.response.status
          if (status === 401) clearSession()
        })
    }
  }
}
