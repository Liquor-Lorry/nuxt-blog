<template>
  <div class="articles-page">
    <div class="container">
      <header class="page-head">
        <div class="eyebrow">All Articles</div>
        <h1>文章</h1>
        <p class="lede">
          写过的组件、踩过的坑、想明白的事，都在这里。可以按分类筛选，也可以直接搜索标题或摘要。
        </p>
      </header>
    </div>

    <div class="container page-body">
      <!-- 筛选工具栏 -->
      <div class="toolbar">
        <div class="chips" role="group" aria-label="按分类筛选">
          <button
            type="button"
            class="chip"
            :class="{ 'is-active': !selectedCategory }"
            @click="selectCategory('')"
          >
            全部 <span class="n">{{ totalAllCount }}</span>
          </button>
          <button
            v-for="cat in categories"
            :key="cat.value"
            type="button"
            class="chip"
            :class="{ 'is-active': selectedCategory === cat.value }"
            @click="selectCategory(cat.value)"
          >
            <i class="cat-dot" :class="categoryTone(cat.value)"></i>
            {{ categoryLabel(cat.value, cat.label) }}
            <span class="n">{{ cat.count || 0 }}</span>
          </button>
        </div>
      </div>

      <!-- 结果摘要 + 搜索 / 排序 -->
      <div class="list-bar">
        <div class="list-summary">
          <span>
            显示 {{ articles.length }} 篇 / 共 {{ total }} 篇 ·
            {{ sortBy === 'newest' ? '按时间倒序' : '按阅读量排序' }}
          </span>
          <button
            v-if="tagFilter"
            type="button"
            class="active-tag"
            title="点击移除标签筛选"
            @click="clearTag"
          >
            标签 #{{ tagFilter }} ×
          </button>
        </div>

        <div class="toolbar-right">
          <label class="search-field">
            <svg class="icon"><use href="#i-search" /></svg>
            <input
              v-model="searchQuery"
              type="search"
              placeholder="搜索标题或摘要…"
              aria-label="搜索文章"
              @input="handleSearch"
            />
          </label>
          <div class="seg" role="group" aria-label="排序方式">
            <button
              type="button"
              :class="{ 'is-active': sortBy === 'newest' }"
              @click="changeSort('newest')"
            >
              最新
            </button>
            <button
              type="button"
              :class="{ 'is-active': sortBy === 'popular' }"
              @click="changeSort('popular')"
            >
              最热
            </button>
          </div>
        </div>
      </div>

      <!-- 文章列表 -->
      <ol class="post-list" :class="{ 'is-loading': loading, 'has-items': articles.length > 0 }">
        <PostRow
          v-for="article in articles"
          :key="article.id"
          :post="article"
          :admin="isLoggedIn"
        >
          <template #actions>
            <button type="button" class="link-btn" @click="handleEdit(article)">
              编辑
            </button>
            <button
              type="button"
              class="link-btn link-btn--danger"
              @click="handleDelete(article)"
            >
              删除
            </button>
          </template>
        </PostRow>
      </ol>

      <!-- 无数据 -->
      <div v-if="!loading && !articles.length" class="empty">
        <div class="big">∅</div>
        <p>没有找到相关文章，换个关键词或分类试试。</p>
        <button
          v-if="hasActiveFilter"
          type="button"
          class="btn btn--line btn--sm"
          @click="resetFilters"
        >
          清空筛选条件
        </button>
      </div>

      <!-- 分页 -->
      <nav v-if="totalPages > 1" class="pager" aria-label="分页">
        <button
          type="button"
          :disabled="currentPage <= 1"
          aria-label="上一页"
          @click="goPage(currentPage - 1)"
        >
          ←
        </button>
        <template v-for="(item, idx) in pageItems">
          <span v-if="item === '...'" :key="`gap-${idx}`" class="is-gap">…</span>
          <button
            v-else
            :key="`p-${item}`"
            type="button"
            :class="{ 'is-current': item === currentPage }"
            :aria-current="item === currentPage ? 'page' : null"
            @click="goPage(item)"
          >
            {{ item }}
          </button>
        </template>
        <button
          type="button"
          :disabled="currentPage >= totalPages"
          aria-label="下一页"
          @click="goPage(currentPage + 1)"
        >
          下一页 →
        </button>
      </nav>
    </div>
  </div>
</template>

<script>
import articleApi from '@/api/article'
import PostRow from '@/components/PostRow.vue'
import debounce from 'lodash/debounce'
import { categoryLabel, categoryTone } from '@/utils/category'

export default {
  name: 'Articles',
  components: { PostRow },
  data() {
    return {
      loading: false,
      articles: [],
      categories: [],
      searchQuery: '',
      selectedCategory: '',
      sortBy: 'newest',
      currentPage: 1,
      pageSize: 10,
      total: 0,
      tagFilter: '',
      // 请求序号：丢弃过期响应，避免慢请求覆盖新筛选结果
      requestSeq: 0,
      // 上一次已请求的 query 签名（避免路由 query 变化时重复拉取）
      lastQueryKey: '',
    }
  },
  computed: {
    isLoggedIn() {
      return !!(this.$auth && this.$auth.isLoggedIn)
    },
    totalPages() {
      return Math.max(1, Math.ceil(this.total / this.pageSize))
    },
    totalAllCount() {
      return this.categories.reduce((sum, cat) => sum + (cat.count || 0), 0)
    },
    hasActiveFilter() {
      return !!(this.searchQuery || this.selectedCategory || this.tagFilter)
    },
    pageItems() {
      const total = this.totalPages
      const cur = this.currentPage
      if (total <= 7) {
        return Array.from({ length: total }, (_, i) => i + 1)
      }
      const items = [1]
      const start = Math.max(2, cur - 1)
      const end = Math.min(total - 1, cur + 1)
      if (start > 2) items.push('...')
      for (let i = start; i <= end; i++) items.push(i)
      if (end < total - 1) items.push('...')
      items.push(total)
      return items
    },
  },
  watch: {
    '$route.query.tag'(val) {
      const next = typeof val === 'string' ? val : ''
      if (next !== this.tagFilter) {
        this.tagFilter = next
        this.currentPage = 1
        this.lastQueryKey = this.queryKeyFrom(this.$route.query)
        this.fetchArticles()
      }
    },
    '$route.query.category'(val) {
      const next = typeof val === 'string' ? val : ''
      if (next !== this.selectedCategory) {
        this.selectedCategory = next
        this.currentPage = 1
        this.lastQueryKey = this.queryKeyFrom(this.$route.query)
        this.fetchArticles()
      }
    },
  },
  methods: {
    categoryLabel,
    categoryTone,
    async fetchArticles() {
      const seq = ++this.requestSeq
      this.loading = true
      try {
        if (this.tagFilter) {
          // 接口不支持按标签过滤：拉取当前条件下的全部文章，前端过滤后再分页
          const res = await articleApi.getArticles({
            page: 1,
            pageSize: 1000,
            category: this.selectedCategory,
            search: this.searchQuery.trim(),
            sort: this.sortBy,
          })
          if (seq !== this.requestSeq) return
          const all =
            (res.data && res.data.code === 'success' && res.data.data && res.data.data.articles) || []
          const keyword = this.tagFilter.toLowerCase()
          const filtered = all.filter((article) =>
            (article.tags || []).some((t) => String(t).toLowerCase() === keyword)
          )
          this.total = filtered.length
          const pages = Math.max(1, Math.ceil(this.total / this.pageSize))
          if (this.currentPage > pages) this.currentPage = pages
          const start = (this.currentPage - 1) * this.pageSize
          this.articles = filtered.slice(start, start + this.pageSize)
        } else {
          const params = {
            page: this.currentPage,
            pageSize: this.pageSize,
            category: this.selectedCategory,
            search: this.searchQuery.trim(),
            sort: this.sortBy,
          }
          const res = await articleApi.getArticles(params)
          if (seq !== this.requestSeq) return
          if (res.data.code === 'success') {
            const payload = res.data.data || {}
            this.articles = Array.isArray(payload.articles) ? payload.articles : []
            this.total = payload.total || 0
          } else {
            this.articles = []
            this.total = 0
          }
        }
      } catch (error) {
        if (seq === this.requestSeq) {
          this.articles = []
          this.total = 0
          if (process.client) this.$message.error('获取文章列表失败')
        }
      } finally {
        if (seq === this.requestSeq) this.loading = false
      }
    },
    async fetchCategories() {
      try {
        const res = await articleApi.getCategories()
        const list = (res.data && res.data.data) || []
        this.categories = Array.isArray(list) ? list : []
      } catch (error) {
        if (process.client) this.$message.error('获取分类失败')
      }
    },
    // 把筛选状态同步到地址栏，刷新 / 分享时可还原（history.replace，不产生多余记录）
    syncQuery() {
      const query = {}
      if (this.selectedCategory) query.category = this.selectedCategory
      if (this.tagFilter) query.tag = this.tagFilter
      if (this.sortBy && this.sortBy !== 'newest') query.sort = this.sortBy
      if (this.currentPage > 1) query.page = String(this.currentPage)
      // 记录本次查询签名，避免 fetch 钩子在 query 变化时重复请求
      this.lastQueryKey = this.queryKeyFrom(query)
      const current = this.$route.query || {}
      const keys = ['category', 'tag', 'sort', 'page']
      const same = keys.every((k) => String(current[k] || '') === String(query[k] || ''))
      if (same) return
      this.$router.replace({ path: '/articles', query }).catch(() => {})
    },
    queryKeyFrom(q) {
      return JSON.stringify([
        q.category || '',
        q.tag || '',
        q.sort === 'popular' ? 'popular' : 'newest',
        String(parseInt(q.page, 10) > 0 ? parseInt(q.page, 10) : 1),
      ])
    },
    selectCategory(value) {
      this.selectedCategory = value
      this.tagFilter = ''
      this.currentPage = 1
      this.syncQuery()
      this.fetchArticles()
    },
    clearTag() {
      this.tagFilter = ''
      this.currentPage = 1
      this.syncQuery()
      this.fetchArticles()
    },
    changeSort(sort) {
      if (this.sortBy === sort) return
      this.sortBy = sort
      this.currentPage = 1
      this.syncQuery()
      this.fetchArticles()
    },
    handleSearch: debounce(function () {
      this.currentPage = 1
      this.syncQuery()
      this.fetchArticles()
    }, 300),
    goPage(page) {
      const next = Math.min(this.totalPages, Math.max(1, page))
      if (next === this.currentPage) return
      this.currentPage = next
      this.syncQuery()
      this.fetchArticles()
      if (process.client) window.scrollTo({ top: 0, behavior: 'smooth' })
    },
    resetFilters() {
      this.searchQuery = ''
      this.selectedCategory = ''
      this.tagFilter = ''
      this.sortBy = 'newest'
      this.currentPage = 1
      this.syncQuery()
      this.fetchArticles()
    },
    handleEdit(article) {
      this.$router.push(`/editor/${article.id}`)
    },
    async handleDelete(article) {
      try {
        await this.$confirm('确认删除该文章吗？', '提示', {
          confirmButtonText: '确定',
          cancelButtonText: '取消',
          type: 'warning',
        })
        const res = await articleApi.deleteArticle(article.id)
        if (res.data.code === 'success') {
          this.$message.success('删除成功')
          this.fetchCategories()
          this.fetchArticles()
        }
      } catch (error) {
        if (error !== 'cancel') {
          this.$message.error('删除文章失败')
        }
      }
    },
  },
  async fetch() {
    // fetch 钩子会等 Promise 结束再输出 HTML，SSR 首屏直接带数据
    const q = this.$route.query || {}
    const key = this.queryKeyFrom(q)
    // 组件内筛选变更（syncQuery）已经主动请求过，这里不重复请求
    if (this.lastQueryKey === key) return
    this.lastQueryKey = key
    this.tagFilter = typeof q.tag === 'string' ? q.tag : ''
    this.selectedCategory = typeof q.category === 'string' ? q.category : ''
    this.sortBy = q.sort === 'popular' ? 'popular' : 'newest'
    const page = parseInt(q.page, 10)
    this.currentPage = page > 0 ? page : 1
    await Promise.all([this.fetchArticles(), this.fetchCategories()])
  },
  head() {
    return {
      title: '文章',
      meta: [
        {
          hid: 'description',
          name: 'description',
          content: 'Lorry 的全部文章：前端开发、组件实践、工具使用与生活随笔。',
        },
      ],
    }
  },
}
</script>