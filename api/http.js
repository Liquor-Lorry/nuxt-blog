import axios from 'axios'
import { getClientToken, clearTokenCookie } from '~/utils/auth'

// SSR 兼容：服务端 axios 无法解析相对路径（如 /api/articles），
// 需补全为绝对地址；浏览器端继续使用相对路径，由当前域名解析。
const isServer = typeof window === 'undefined'

// 端口与 nuxt.config / package.json 的 dev 脚本保持一致，可通过环境变量覆盖
const serverPort = process.env.API_PORT || process.env.PORT || '3500'
const baseURL = isServer ? `http://127.0.0.1:${serverPort}` : ''

const http = axios.create({
  baseURL,
  timeout: 10000
})

// 客户端请求自动携带登录 token（SSR 阶段只做公开 GET，无需鉴权头）
http.interceptors.request.use((config) => {
  if (!isServer) {
    const token = getClientToken()
    if (token) {
      config.headers = config.headers || {}
      config.headers.Authorization = `Bearer ${token}`
    }
  }
  return config
})

// 登录过期（401）：清除本地登录态并回到登录页
http.interceptors.response.use(
  (res) => res,
  (error) => {
    const status = error && error.response && error.response.status
    const url = (error && error.config && error.config.url) || ''
    const isLoginRequest = url.indexOf('/auth/login') !== -1
    if (status === 401 && !isLoginRequest && typeof window !== 'undefined') {
      clearTokenCookie()
      const current = window.location.pathname + window.location.search
      if (!current.startsWith('/login')) {
        window.location.href = `/login?redirect=${encodeURIComponent(current)}`
      }
    }
    return Promise.reject(error)
  }
)

export default http
