<template>
  <div class="category-page">
    <div class="container">
      <header class="page-head">
        <nuxt-link class="page-head-back" to="/categories">← 全部分类</nuxt-link>
        <div class="eyebrow">Category · {{ meta.en }}</div>
        <h1>{{ meta.label }}</h1>
        <p class="lede">{{ meta.desc }}</p>
        <div class="meta-row cat-meta">
          <i class="cat-dot" :class="tone"></i>
          <span>共 {{ total }} 篇文章</span>
        </div>
      </header>
    </div>

    <div class="container page-body">
      <ol class="post-list" :class="{ 'is-loading': loading }">
        <PostRow v-for="article in articles" :key="article.id" :post="article" />
      </ol>

      <div v-if="!loading && !articles.length" class="empty">
        <div class="big">∅</div>
        <p>这个分类下还没有文章。</p>
        <nuxt-link class="btn btn--line btn--sm" to="/articles">看看全部文章</nuxt-link>
      </div>

      <nav v-if="totalPages > 1" class="pager" aria-label="分页">
        <button
          type="button"
          :disabled="currentPage <= 1"
          aria-label="上一页"
          @click="goPage(currentPage - 1)"
        >
          ←
        </button>
        <button
          v-for="p in totalPages"
          :key="p"
          type="button"
          :class="{ 'is-current': p === currentPage }"
          :aria-current="p === currentPage ? 'page' : null"
          @click="goPage(p)"
        >
          {{ p }}
        </button>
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
import { getCategoryMeta, categoryTone } from '@/utils/category'

export default {
  name: 'CategoryArticles',
  components: { PostRow },
  async asyncData({ params, error }) {
    const categoryId = params.categoryId
    try {
      const response = await articleApi.getArticlesByCategory(categoryId, {
        page: 1,
        pageSize: 10,
      })
      if (response.data.code !== 'success') {
        throw new Error('获取分类文章失败')
      }
      const payload = response.data.data || {}
      return {
        categoryId,
        articles: Array.isArray(payload.articles) ? payload.articles : [],
        total: payload.total || 0,
        categoryName: payload.categoryName || '',
      }
    } catch (err) {
      error({ statusCode: 404, message: '分类不存在或加载失败' })
      return {
        categoryId,
        articles: [],
        total: 0,
        categoryName: '',
      }
    }
  },
  data() {
    return {
      categoryId: '',
      articles: [],
      total: 0,
      categoryName: '',
      loading: false,
      currentPage: 1,
      pageSize: 10,
    }
  },
  computed: {
    meta() {
      return getCategoryMeta(this.categoryName || this.categoryId)
    },
    tone() {
      return categoryTone(this.categoryName || this.categoryId)
    },
    totalPages() {
      return Math.max(1, Math.ceil(this.total / this.pageSize))
    },
  },
  watch: {
    // 在不同分类之间跳转时组件实例会被复用，这里重新按新分类拉取
    '$route.params.categoryId'(val) {
      if (val && val !== this.categoryId) {
        this.categoryId = val
        this.currentPage = 1
        this.total = 0
        this.articles = []
        this.fetchArticles(1)
      }
    },
  },
  methods: {
    async fetchArticles(page) {
      const nextPage = page || this.currentPage
      this.currentPage = nextPage
      this.loading = true
      try {
        const response = await articleApi.getArticlesByCategory(this.categoryId, {
          page: nextPage,
          pageSize: this.pageSize,
        })
        if (response.data.code === 'success') {
          const payload = response.data.data || {}
          this.articles = Array.isArray(payload.articles) ? payload.articles : []
          this.total = payload.total || 0
          this.categoryName = payload.categoryName || this.categoryName
        } else {
          this.articles = []
          this.total = 0
        }
      } catch (err) {
        this.$message.error('获取文章列表失败')
      } finally {
        this.loading = false
      }
    },
    goPage(page) {
      if (page < 1 || page > this.totalPages || page === this.currentPage) return
      this.fetchArticles(page)
      if (process.client) window.scrollTo({ top: 0, behavior: 'smooth' })
    },
  },
  head() {
    const meta = this.meta
    return {
      title: `${meta.label} · 分类`,
      meta: [
        {
          hid: 'description',
          name: 'description',
          content: `${meta.label}分类下的全部文章。${meta.desc}`,
        },
      ],
    }
  },
}
</script>

<style lang="scss" scoped>
.cat-meta {
  margin-top: 18px;
}
</style>