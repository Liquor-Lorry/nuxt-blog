<template>
  <div class="article-detail-page">
    <!-- 阅读进度条 -->
    <div
      class="read-progress"
      :style="{ width: readProgress + '%' }"
      aria-hidden="true"
    ></div>

    <div class="container">
      <header class="article-head">
        <nav class="breadcrumb" aria-label="面包屑">
          <nuxt-link to="/">首页</nuxt-link>
          <span>/</span>
          <nuxt-link :to="`/article/category/${article.category || 'others'}`">
            {{ label }}
          </nuxt-link>
          <span>/</span>
          <span class="now">{{ article.title }}</span>
        </nav>

        <h1>{{ article.title }}</h1>

        <div class="article-meta">
          <span class="cat"><i class="cat-dot" :class="tone"></i>{{ label }}</span>
          <span class="sep">·</span>
          <time>{{ dateText }}</time>
          <span class="sep">·</span>
          <span>约 {{ readingMinutes }} 分钟读完</span>
          <span class="sep">·</span>
          <span>{{ article.views || 0 }} 次阅读</span>
          <nuxt-link
            v-if="isLoggedIn"
            class="article-meta-edit"
            :to="`/editor/${article.id}`"
          >
            编辑文章
          </nuxt-link>
        </div>
      </header>

      <div
        class="article-layout"
        :class="{ 'article-layout--single': !rendered.toc.length }"
      >
        <div class="article-col">
          <!-- 正文（Markdown 渲染结果） -->
          <article ref="prose" class="prose" v-html="rendered.html"></article>

          <footer class="article-foot">
            <div class="ornament" aria-hidden="true">· · ·</div>

            <template v-if="article.tags && article.tags.length">
              <p class="foot-label">标签</p>
              <div class="tag-line">
                <nuxt-link
                  v-for="tag in article.tags"
                  :key="tag"
                  :to="{ path: '/articles', query: { tag } }"
                >
                  # {{ tag }}
                </nuxt-link>
              </div>
            </template>

            <nav
              v-if="article.prev || article.next"
              class="post-nav"
              aria-label="相邻文章"
            >
              <nuxt-link
                v-if="article.prev"
                class="prev"
                :to="`/article/detail/${article.prev.id}`"
              >
                <span class="lab">上一篇</span>
                <span class="t">{{ article.prev.title }}</span>
              </nuxt-link>
              <nuxt-link
                v-if="article.next"
                class="next"
                :to="`/article/detail/${article.next.id}`"
              >
                <span class="lab">下一篇</span>
                <span class="t">{{ article.next.title }}</span>
              </nuxt-link>
            </nav>
          </footer>

          <!-- 评论区：评论输入在上，列表在下 -->
          <section id="comments" class="comments">
            <div class="comments__head">
              <h3>评论</h3>
              <span v-if="commentCount !== null" class="count">
                {{ commentCount }} 条
              </span>
            </div>

            <CommentForm
              :key="`form-${article.id}`"
              :article-id="article.id"
              @comment-added="refreshComments"
            />
            <CommentList
              :key="`list-${article.id}`"
              ref="commentList"
              :article-id="article.id"
              @count-change="commentCount = $event"
            />
          </section>
        </div>

        <!-- 文章目录（h2 / h3） -->
        <aside v-if="rendered.toc.length" class="toc" aria-label="目录">
          <div class="toc__title">目录 CONTENTS</div>
          <ol>
            <li
              v-for="item in rendered.toc"
              :key="item.id"
              :class="{ sub: item.level === 3 }"
            >
              <a
                :href="`#${item.id}`"
                :class="{ 'is-active': activeId === item.id }"
                @click.prevent="scrollToHeading(item.id)"
              >
                {{ item.text }}
              </a>
            </li>
          </ol>
        </aside>
      </div>
    </div>
  </div>
</template>

<script>
import articleApi from '@/api/article'
import CommentList from '@/components/CommentList.vue'
import CommentForm from '@/components/CommentForm.vue'
import {
  categoryLabel,
  categoryTone,
  fullDate,
} from '@/utils/category'
import { renderMarkdown, estimateReadingMinutes } from '@/utils/markdown'

export default {
  name: 'ArticleDetail',
  components: {
    CommentList,
    CommentForm,
  },
  async asyncData({ params, error, req }) {
    // 计算站点根地址，用于 canonical / OG URL
    let baseUrl = process.env.SITE_URL
    if (!baseUrl) {
      if (process.client) {
        baseUrl = window.location.origin
      } else if (req && req.headers && req.headers.host) {
        const protocol = req.headers['x-forwarded-proto'] || 'http'
        baseUrl = `${protocol}://${req.headers.host}`
      } else {
        baseUrl = ''
      }
    }
    try {
      if (!params.id) {
        error({ statusCode: 400, message: '文章ID参数缺失' })
        return { article: {}, baseUrl }
      }
      const response = await articleApi.getArticleDetail(params.id)
      if (response.data.code !== 'success') {
        throw new Error((response.data && response.data.message) || '获取文章详情失败')
      }
      const articleData = response.data.data || {}
      const normalizedData = Array.isArray(articleData)
        ? articleData[0] || {}
        : articleData
      // 确保所有必要字段都有默认值
      normalizedData.title = normalizedData.title || '未命名文章'
      normalizedData.content = normalizedData.content || ''
      normalizedData.date = normalizedData.date || ''
      normalizedData.views = normalizedData.views || 0
      normalizedData.category = normalizedData.category || ''
      normalizedData.categoryName = normalizedData.categoryName || ''
      normalizedData.tags = Array.isArray(normalizedData.tags)
        ? normalizedData.tags
        : []
      return { article: normalizedData, baseUrl }
    } catch (err) {
      error({ statusCode: 404, message: '文章不存在或已删除' })
      return { article: {}, baseUrl }
    }
  },
  data() {
    return {
      article: {},
      baseUrl: '',
      readProgress: 0,
      activeId: '',
      commentCount: null,
    }
  },
  computed: {
    isLoggedIn() {
      return !!(this.$auth && this.$auth.isLoggedIn)
    },
    label() {
      return categoryLabel(this.article.category, this.article.categoryName)
    },
    tone() {
      return categoryTone(this.article.category)
    },
    dateText() {
      return fullDate(this.article.date)
    },
    rendered() {
      return renderMarkdown(this.article.content)
    },
    readingMinutes() {
      return estimateReadingMinutes(this.article.content)
    },
  },
  watch: {
    // 上一篇 / 下一篇切换时，正文与评论都需要重置
    '$route.params.id'() {
      this.readProgress = 0
      this.activeId = ''
      this.commentCount = null
      this.$nextTick(() => {
        this.cacheHeadings()
        this.onScroll()
      })
    },
  },
  mounted() {
    this.headingEls = []
    this.$nextTick(() => {
      this.cacheHeadings()
      this.onScroll()
    })
    window.addEventListener('scroll', this.onScroll, { passive: true })
    window.addEventListener('resize', this.cacheHeadings)
    const prose = this.$refs.prose
    if (prose) {
      prose.addEventListener('click', this.onProseClick)
    }
  },
  beforeDestroy() {
    window.removeEventListener('scroll', this.onScroll)
    window.removeEventListener('resize', this.cacheHeadings)
    const prose = this.$refs.prose
    if (prose) {
      prose.removeEventListener('click', this.onProseClick)
    }
    if (this.copyTimer) clearTimeout(this.copyTimer)
  },
  head() {
    const article = this.article || {}
    const title = article.title || '文章详情'
    const description =
      (article.summary || '').replace(/<[^>]+>/g, '').slice(0, 160) ||
      'Lorry 的私人博客文章'
    const canonical = `${this.baseUrl}/article/detail/${article.id || ''}`
    const cover =
      article.cover && /^https?:\/\//.test(article.cover) ? article.cover : null
    return {
      title,
      meta: [
        { hid: 'description', name: 'description', content: description },
        { hid: 'og:type', property: 'og:type', content: 'article' },
        { hid: 'og:title', property: 'og:title', content: title },
        { hid: 'og:description', property: 'og:description', content: description },
        { hid: 'og:url', property: 'og:url', content: canonical },
        ...(cover
          ? [{ hid: 'og:image', property: 'og:image', content: cover }]
          : []),
        {
          hid: 'article:published_time',
          property: 'article:published_time',
          content: article.date || '',
        },
      ],
      link: [{ rel: 'canonical', href: canonical }],
    }
  },
  methods: {
    refreshComments() {
      if (this.$refs.commentList) this.$refs.commentList.fetchComments()
    },
    cacheHeadings() {
      if (!this.$refs.prose) {
        this.headingEls = []
        return
      }
      this.headingEls = Array.prototype.slice.call(
        this.$refs.prose.querySelectorAll('h2[id], h3[id]')
      )
    },
    onScroll() {
      const doc = document.documentElement
      const top = window.scrollY || window.pageYOffset || 0
      const max = Math.max(1, doc.scrollHeight - window.innerHeight)
      this.readProgress = Math.min(100, Math.max(0, (top / max) * 100))

      // 目录高亮：取最后一个已经滚到视口上方的标题
      const headings = this.headingEls || []
      let current = ''
      for (let i = 0; i < headings.length; i++) {
        const rect = headings[i].getBoundingClientRect()
        if (rect.top <= 120) current = headings[i].id
        else break
      }
      if (!current && headings.length) {
        // 还没滚到第一个标题时，不高亮；滚到底部时高亮最后一个
        const atBottom = top + window.innerHeight >= doc.scrollHeight - 8
        if (atBottom) current = headings[headings.length - 1].id
      }
      if (current !== this.activeId) this.activeId = current
    },
    scrollToHeading(id) {
      const el = document.getElementById(id)
      if (!el) return
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      this.activeId = id
    },
    copyText(text) {
      // 降级方案：隐藏 textarea + execCommand（非 HTTPS 或剪贴板权限被拒时使用）
      const fallback = () =>
        new Promise((resolve, reject) => {
          try {
            const ta = document.createElement('textarea')
            ta.value = text
            ta.setAttribute('readonly', '')
            ta.style.position = 'fixed'
            ta.style.left = '-9999px'
            ta.style.top = '0'
            document.body.appendChild(ta)
            ta.focus()
            ta.select()
            const ok = document.execCommand('copy')
            document.body.removeChild(ta)
            ok ? resolve() : reject(new Error('copy failed'))
          } catch (e) {
            reject(e)
          }
        })
      if (
        typeof navigator !== 'undefined' &&
        navigator.clipboard &&
        window.isSecureContext
      ) {
        // writeText 可能因权限/焦点问题被拒绝，失败时自动退回 execCommand
        return navigator.clipboard.writeText(text).catch(() => fallback())
      }
      return fallback()
    },
    onProseClick(e) {
      const target = e.target
      const btn = target && target.closest ? target.closest('[data-copy]') : null
      if (!btn || !this.$refs.prose || !this.$refs.prose.contains(btn)) return
      const pre = btn.closest('pre')
      const code = pre ? pre.querySelector('code') : null
      const text = code ? code.textContent || '' : ''
      this.copyText(text)
        .then(() => {
          if (btn.textContent === '已复制') return
          const original = btn.textContent
          btn.textContent = '已复制'
          if (this.copyTimer) clearTimeout(this.copyTimer)
          this.copyTimer = setTimeout(() => {
            btn.textContent = original === '已复制' ? '复制' : original
          }, 1600)
        })
        .catch(() => {
          this.$message && this.$message.warning('复制失败，请手动选择代码复制')
        })
    },
  },
}
</script>