<template>
  <div class="home-page">
    <!-- Hero -->
    <section class="hero">
      <div class="eyebrow">Personal Blog · 记录与思考</div>
      <h1 class="hero-title">把写过的东西，<br /><em>留在这里。</em></h1>
      <p class="hero-sub">
        前端开发工程师 Lorry 的私人博客。写 Vue 与工程化实践，写组件与动画的小技巧，也记一些生活里的小事。
      </p>
      <div class="hero-foot">
        <img class="avatar" :src="avatarImg" alt="Lorry 的头像" />
        <span class="who"><b>Lorry</b> · 前端开发工程师 · 长沙</span>
        <div class="hero-links">
          <a :href="contact.github" target="_blank" rel="noopener">
            GitHub <svg class="icon"><use href="#i-ne" /></svg>
          </a>
          <a :href="contact.email">
            Email <svg class="icon"><use href="#i-ne" /></svg>
          </a>
          <nuxt-link to="/about">
            关于 <svg class="icon"><use href="#i-ne" /></svg>
          </nuxt-link>
        </div>
      </div>
    </section>

    <div class="container home-grid">
      <div class="home-main">
        <!-- 置顶精选 -->
        <article v-if="featured" class="featured">
          <div class="featured__idx">
            <span class="num">01</span>
            <span class="lab">置顶 / FEATURED</span>
          </div>
          <div class="featured__body">
            <div class="meta-row">
              <i class="cat-dot" :class="featuredTone"></i>{{ featuredLabel }}
              <span class="sep">/</span>{{ featuredDate }}
              <span class="sep">/</span>{{ featured.views || 0 }} 次阅读
            </div>
            <h2 class="featured__title">
              <nuxt-link :to="`/article/detail/${featured.id}`">
                {{ featured.title }}
              </nuxt-link>
            </h2>
            <p v-if="featured.summary" class="featured__summary">
              {{ featured.summary }}
            </p>
            <div v-if="featured.tags && featured.tags.length" class="tag-row">
              <nuxt-link
                v-for="tag in featured.tags"
                :key="tag"
                :to="{ path: '/articles', query: { tag } }"
              >
                # {{ tag }}
              </nuxt-link>
            </div>
            <nuxt-link class="read-link" :to="`/article/detail/${featured.id}`">
              阅读全文 <svg class="icon"><use href="#i-arrow" /></svg>
            </nuxt-link>
          </div>
        </article>

        <!-- 最新文章 -->
        <div class="section-head">
          <h2>最新文章</h2>
          <span class="count">共 {{ stats.articles }} 篇</span>
          <nuxt-link class="more" to="/articles">
            全部文章 <svg class="icon"><use href="#i-arrow" /></svg>
          </nuxt-link>
        </div>

        <ol v-if="latest.length" class="post-list">
          <PostRow v-for="post in latest" :key="post.id" :post="post" />
        </ol>
        <p v-else class="home-empty">还没有更多文章，去写一篇吧。</p>
      </div>

      <!-- 侧栏 -->
      <aside class="home-aside">
        <div class="author-card">
          <img class="avatar" :src="avatarImg" alt="Lorry" />
          <h3>Lorry</h3>
          <p class="role">前端开发工程师 · 长沙</p>
          <p class="bio">
            用 Vue 写界面，也写一点文字。相信把东西写下来，才算真的想明白。
          </p>
          <div class="author-stats">
            <div><b>{{ stats.articles }}</b><span>文章</span></div>
            <div><b>{{ stats.categories }}</b><span>分类</span></div>
            <div><b>{{ stats.tags }}</b><span>标签</span></div>
          </div>
          <div class="author-social">
            <a :href="contact.github" target="_blank" rel="noopener">GitHub</a>
            <a :href="contact.email">Email</a>
            <nuxt-link to="/about">关于</nuxt-link>
          </div>
        </div>

        <div class="aside-block">
          <div class="aside-title">
            <span>分类</span>
            <nuxt-link to="/categories">全部 →</nuxt-link>
          </div>
          <ul class="cat-list">
            <li v-for="cat in categoryList" :key="cat.value">
              <nuxt-link :to="`/article/category/${cat.value}`">
                <i class="cat-dot" :class="cat.tone"></i>{{ cat.label }}
                <span class="n">{{ cat.count }}</span>
              </nuxt-link>
            </li>
          </ul>
        </div>

        <div v-if="popular.length" class="aside-block">
          <div class="aside-title"><span>最多阅读</span></div>
          <ol class="rank-list">
            <li v-for="(post, idx) in popular" :key="post.id">
              <span class="n">{{ pad(idx + 1) }}</span>
              <nuxt-link :to="`/article/detail/${post.id}`">{{ post.title }}</nuxt-link>
              <span class="v">{{ post.views || 0 }}</span>
            </li>
          </ol>
        </div>
      </aside>
    </div>
  </div>
</template>

<script>
import articleApi from '@/api/article'
import PostRow from '@/components/PostRow.vue'
import {
  categoryLabel,
  categoryTone,
  fullDate,
} from '@/utils/category'

export default {
  name: 'HomePage',
  components: { PostRow },
  async asyncData() {
    const empty = {
      allArticles: [],
      categories: [],
      featuredArticle: null,
    }
    try {
      // 三件事并行：全部文章（统计/列表/热门）、分类、置顶精选
      const [catRes, allRes, featuredRes] = await Promise.all([
        articleApi.getCategories(),
        articleApi.getArticles({ sort: 'newest', pageSize: 1000 }),
        articleApi
          .getArticles({ featured: true, pageSize: 1 })
          .catch(() => null),
      ])
      const all = (allRes && allRes.data && allRes.data.data && allRes.data.data.articles) || []
      const cats = (catRes && catRes.data && catRes.data.data) || []
      const featuredList =
        (featuredRes && featuredRes.data && featuredRes.data.data && featuredRes.data.data.articles) || []

      return {
        allArticles: Array.isArray(all) ? all : [],
        categories: Array.isArray(cats) ? cats : [],
        // 没有显式置顶时，兜底取最新一篇作为精选
        featuredArticle: featuredList[0] || all[0] || null,
      }
    } catch (error) {
      console.error('获取首页数据失败:', error)
      return empty
    }
  },
  data() {
    return {
      allArticles: [],
      categories: [],
      featuredArticle: null,
      avatarImg: require('@/assets/images/avatar.jpg'),
      contact: {
        github: 'https://github.com/Liquor-Lorry',
        email: 'mailto:lorry9475@gmail.com',
      },
    }
  },
  computed: {
    featured() {
      return this.featuredArticle
    },
    featuredLabel() {
      return this.featured
        ? categoryLabel(this.featured.category, this.featured.categoryName)
        : ''
    },
    featuredTone() {
      return this.featured ? categoryTone(this.featured.category) : 'cat-dot--others'
    },
    featuredDate() {
      return this.featured ? fullDate(this.featured.date) : ''
    },
    // 最新文章：排除已置顶的那一篇
    latest() {
      const featuredId = this.featured ? String(this.featured.id) : ''
      return this.allArticles
        .filter((item) => String(item.id) !== featuredId)
        .slice(0, 6)
    },
    popular() {
      return [...this.allArticles]
        .sort((a, b) => (b.views || 0) - (a.views || 0))
        .slice(0, 3)
    },
    tagCount() {
      const set = new Set()
      this.allArticles.forEach((article) => {
        ;(article.tags || []).forEach((tag) => set.add(tag))
      })
      return set.size
    },
    stats() {
      return {
        articles: this.allArticles.length,
        categories: this.categories.length,
        tags: this.tagCount,
      }
    },
    categoryList() {
      return this.categories.map((cat) => ({
        value: cat.value,
        label: categoryLabel(cat.value, cat.label),
        count: typeof cat.count === 'number' ? cat.count : 0,
        tone: categoryTone(cat.value),
      }))
    },
  },
  methods: {
    pad(n) {
      return n < 10 ? `0${n}` : `${n}`
    },
  },
}
</script>