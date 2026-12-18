<template>
  <div class="layout-container">
    <SiteIcons />

    <!-- 顶部导航（sticky + 毛玻璃） -->
    <header
      class="site-header"
      :class="{ 'is-scrolled': scrolled, 'nav-open': navOpen }"
    >
      <div class="container header-inner">
        <nuxt-link class="wordmark" to="/" aria-label="Lorry 首页">
          Lorry<span class="dot">.</span>
        </nuxt-link>

        <nav class="site-nav" aria-label="主导航">
          <nuxt-link
            v-for="item in navLinks"
            :key="item.key"
            :to="item.to"
            :class="{ 'is-active': activeNav === item.key }"
          >
            {{ item.label }}
          </nuxt-link>
        </nav>

        <div class="header-actions">
          <GlobalSearch ref="search" />

          <template v-if="isLoggedIn">
            <nuxt-link class="btn btn--primary btn--sm header-write" to="/editor">
              写文章
            </nuxt-link>
            <button class="header-text-btn" type="button" @click="handleLogout">
              退出
            </button>
          </template>
          <nuxt-link v-else class="btn btn--line btn--sm header-login" to="/login">
            登录
          </nuxt-link>

          <button
            class="icon-btn"
            type="button"
            :aria-label="theme === 'dark' ? '切换到亮色模式' : '切换到暗色模式'"
            :title="theme === 'dark' ? '切换到亮色模式' : '切换到暗色模式'"
            @click="toggleTheme"
          >
            <svg class="icon">
              <use :href="theme === 'dark' ? '#i-sun' : '#i-moon'" />
            </svg>
          </button>

          <button
            class="icon-btn menu-btn"
            type="button"
            :aria-label="navOpen ? '关闭菜单' : '打开菜单'"
            :aria-expanded="navOpen ? 'true' : 'false'"
            @click="navOpen = !navOpen"
          >
            <svg class="icon">
              <use :href="navOpen ? '#i-close' : '#i-menu'" />
            </svg>
          </button>
        </div>
      </div>

      <!-- 移动端展开菜单 -->
      <nav v-if="navOpen" class="mobile-nav" aria-label="移动端导航">
        <a href="javascript:void(0)" @click.prevent="openSearch">
          搜索文章 <span>SEARCH</span>
        </a>
        <nuxt-link
          v-for="item in navLinks"
          :key="item.key"
          :to="item.to"
          :class="{ 'is-active': activeNav === item.key }"
          @click.native="navOpen = false"
        >
          {{ item.label }} <span>{{ item.en }}</span>
        </nuxt-link>
        <template v-if="isLoggedIn">
          <nuxt-link to="/editor" @click.native="navOpen = false">
            写文章 <span>EDITOR</span>
          </nuxt-link>
          <a href="javascript:void(0)" @click.prevent="logoutFromNav">
            退出登录 <span>LOGOUT</span>
          </a>
        </template>
        <nuxt-link v-else to="/login" @click.native="navOpen = false">
          管理员登录 <span>LOGIN</span>
        </nuxt-link>
      </nav>
    </header>

    <!-- 内容区：使用 window 原生滚动 -->
    <main class="site-main">
      <Nuxt />
    </main>

    <!-- 页脚 -->
    <footer class="site-footer">
      <div class="container footer-top">
        <div class="footer-brand">
          <span class="wordmark">Lorry<span class="dot">.</span></span>
          <p>写代码，也写字。记录前端开发里的实践与思考，偶尔写点生活。</p>
        </div>

        <div class="footer-col">
          <h4>导航</h4>
          <div class="col-list">
            <nuxt-link v-for="item in navLinks" :key="item.key" :to="item.to">
              {{ item.label }}
            </nuxt-link>
          </div>
        </div>

        <div class="footer-col">
          <h4>联系</h4>
          <div class="col-list">
            <a :href="contact.github" target="_blank" rel="noopener">GitHub</a>
            <a :href="contact.twitter" target="_blank" rel="noopener">Twitter</a>
            <a :href="contact.qq" target="_blank" rel="noopener">QQ</a>
            <a :href="contact.email">Email</a>
          </div>
        </div>
      </div>

      <div class="container footer-bottom">
        <span>© 2023 — {{ year }} Lorry. 保留所有权利。</span>
        <span>Built with Nuxt.js · 墨纸 Ink &amp; Paper</span>
      </div>
    </footer>
  </div>
</template>

<script>
import GlobalSearch from '~/components/GlobalSearch.vue'
import SiteIcons from '~/components/SiteIcons.vue'

export default {
  name: 'DefaultLayout',
  components: {
    GlobalSearch,
    SiteIcons,
  },
  data() {
    return {
      scrolled: false,
      navOpen: false,
      theme: 'light',
      navLinks: [
        { key: 'home', label: '首页', en: 'HOME', to: '/' },
        { key: 'articles', label: '文章', en: 'ARTICLES', to: '/articles' },
        { key: 'categories', label: '分类', en: 'CATEGORIES', to: '/categories' },
        { key: 'archives', label: '归档', en: 'ARCHIVES', to: '/archives' },
        { key: 'about', label: '关于我', en: 'ABOUT', to: '/about' },
      ],
      contact: {
        github: 'https://github.com/Liquor-Lorry',
        twitter: 'https://twitter.com',
        qq: 'https://im.qq.com/index',
        email: 'mailto:lorry9475@gmail.com',
      },
    }
  },
  computed: {
    isLoggedIn() {
      return !!(this.$auth && this.$auth.isLoggedIn)
    },
    year() {
      return new Date().getFullYear()
    },
    activeNav() {
      const p = this.$route.path
      if (p === '/') return 'home'
      if (p.startsWith('/articles')) return 'articles'
      if (p.startsWith('/categories')) return 'categories'
      if (p.startsWith('/archives')) return 'archives'
      if (p.startsWith('/about')) return 'about'
      if (p.startsWith('/article/category')) return 'categories'
      if (p.startsWith('/article/')) return 'articles'
      return ''
    },
  },
  watch: {
    $route() {
      this.navOpen = false
    },
  },
  mounted() {
    // 主题：app.html 的首屏脚本已提前写入 data-theme，这里同步组件状态
    this.theme =
      document.documentElement.getAttribute('data-theme') === 'dark'
        ? 'dark'
        : 'light'
    this.onScroll()
    window.addEventListener('scroll', this.onScroll, { passive: true })
  },
  beforeDestroy() {
    window.removeEventListener('scroll', this.onScroll)
  },
  methods: {
    onScroll() {
      this.scrolled = (window.scrollY || window.pageYOffset || 0) > 8
    },
    toggleTheme() {
      const next = this.theme === 'dark' ? 'light' : 'dark'
      this.theme = next
      if (next === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark')
      } else {
        document.documentElement.removeAttribute('data-theme')
      }
      try {
        window.localStorage.setItem('lorry-theme', next)
      } catch (e) {
        // 隐身模式等场景下 localStorage 不可用，忽略即可
      }
    },
    openSearch() {
      this.navOpen = false
      if (this.$refs.search && this.$refs.search.showDialog) {
        this.$refs.search.showDialog()
      }
    },
    handleLogout() {
      this.$auth.clearSession()
      if (this.$message) this.$message.success('已退出登录')
      const p = this.$route.path
      if (p.startsWith('/editor') || p.startsWith('/create-editor')) {
        this.$router.push('/')
      }
    },
    logoutFromNav() {
      this.navOpen = false
      this.handleLogout()
    },
  },
}
</script>