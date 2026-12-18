<template>
  <div class="categories-page">
    <div class="container">
      <header class="page-head">
        <div class="eyebrow">Categories · {{ categories.length }} 个分类</div>
        <h1>分类</h1>
        <p class="lede">按主题把文章分成了几摞。挑一个感兴趣的方向，直接翻过去。</p>
      </header>
    </div>

    <div class="container page-body">
      <div class="cat-grid">
        <div
          v-for="cat in cards"
          :key="cat.value"
          class="cat-card"
          :style="{ '--c': `var(--c-${cat.value})` }"
        >
          <nuxt-link class="cat-card__main" :to="`/article/category/${cat.value}`">
            <div class="cat-card__top">
              <i class="cat-dot" :class="cat.tone"></i>
              <span class="name">{{ cat.label }}</span>
              <span class="n">{{ cat.count }} 篇</span>
            </div>
            <div class="cat-card__en">{{ cat.en }}</div>
            <p class="cat-card__desc">{{ cat.desc }}</p>
          </nuxt-link>

          <ul v-if="cat.latest.length">
            <li v-for="article in cat.latest" :key="article.id">
              <nuxt-link :to="`/article/detail/${article.id}`">
                <span class="d">{{ shortDate(article.date) }}</span>
                <span>{{ article.title }}</span>
              </nuxt-link>
            </li>
          </ul>
          <ul v-else>
            <li class="empty-li">还没有文章，等第一篇文章出现。</li>
          </ul>

          <nuxt-link
            class="cat-card__more"
            :to="`/article/category/${cat.value}`"
          >
            浏览全部 {{ cat.count }} 篇 <svg class="icon"><use href="#i-arrow" /></svg>
          </nuxt-link>
        </div>
      </div>

      <div v-if="!cards.length" class="empty">
        <div class="big">∅</div>
        <p>暂时还没有分类。</p>
      </div>
    </div>
  </div>
</template>

<script>
import articleApi from '@/api/article'
import {
  getCategoryMeta,
  categoryTone,
  shortDate,
} from '@/utils/category'

export default {
  name: 'Categories',
  async asyncData() {
    try {
      const [catRes, articlesRes] = await Promise.all([
        articleApi.getCategories(),
        articleApi.getArticles({ sort: 'newest', pageSize: 1000 }),
      ])
      const categories =
        (catRes.data && catRes.data.code === 'success' && catRes.data.data) || []
      const articles =
        (articlesRes.data &&
          articlesRes.data.code === 'success' &&
          articlesRes.data.data &&
          articlesRes.data.data.articles) ||
        []
      return {
        categories: Array.isArray(categories) ? categories : [],
        articles: Array.isArray(articles) ? articles : [],
      }
    } catch (err) {
      return { categories: [], articles: [] }
    }
  },
  data() {
    return {
      categories: [],
      articles: [],
    }
  },
  computed: {
    // 直接跳转的分类卡片：标题 + 描述 + 该分类下最新 3 篇，按文章数从多到少排
    cards() {
      return this.categories
        .map((cat) => {
          const meta = getCategoryMeta(cat.value)
          const list = this.articles.filter((a) => a.category === cat.value)
          return {
            value: cat.value,
            label: meta.label || cat.label,
            en: meta.en,
            desc: meta.desc,
            count: typeof cat.count === 'number' ? cat.count : list.length,
            tone: categoryTone(cat.value),
            latest: list.slice(0, 3),
          }
        })
        .sort((a, b) => b.count - a.count)
    },
  },
  methods: {
    shortDate,
  },
  head() {
    return {
      title: '分类',
      meta: [
        {
          hid: 'description',
          name: 'description',
          content: '按主题浏览 Lorry 博客的全部文章分类。',
        },
      ],
    }
  },
}
</script>