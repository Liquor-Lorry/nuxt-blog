<template>
  <div class="archives-page">
    <div class="container">
      <header class="page-head">
        <div class="eyebrow">Archive · {{ yearRange }}</div>
        <h1>归档</h1>
        <p class="lede">按年份整理的全部文章，慢慢翻，像翻一本旧杂志。</p>
        <div class="archive-summary">
          <span><b>{{ articles.length }}</b> 篇文章</span>
          <span><b>{{ groups.length }}</b> 个年份</span>
          <span v-if="latestDate">最近更新 <b>{{ latestDate }}</b></span>
        </div>
      </header>
    </div>

    <div class="container page-body">
      <div v-if="!articles.length" class="empty">
        <div class="big">∅</div>
        <p>还没有文章。</p>
      </div>

      <section v-for="group in groups" :key="group.year" class="year-group">
        <div class="year-meta">
          <span class="year-num">{{ group.year }}</span>
          <span class="year-count">{{ group.articles.length }} ARTICLES</span>
        </div>

        <ol class="year-list">
          <li v-for="article in group.articles" :key="article.id">
            <time>{{ shortDate(article.date) }}</time>
            <nuxt-link class="t" :to="`/article/detail/${article.id}`">
              {{ article.title }}
            </nuxt-link>
            <nuxt-link
              class="c"
              :to="`/article/category/${article.category || 'others'}`"
            >
              <i class="cat-dot" :class="toneOf(article)"></i>
              {{ labelOf(article) }}
            </nuxt-link>
          </li>
        </ol>
      </section>
    </div>
  </div>
</template>

<script>
import articleApi from '@/api/article'
import {
  categoryLabel,
  categoryTone,
  shortDate,
  fullDate,
  parseDate,
} from '@/utils/category'

export default {
  name: 'Archives',
  async asyncData() {
    try {
      const res = await articleApi.getArticles({
        sort: 'newest',
        pageSize: 1000,
      })
      const articles =
        (res.data && res.data.code === 'success' && res.data.data && res.data.data.articles) || []
      return { articles: Array.isArray(articles) ? articles : [] }
    } catch (err) {
      return { articles: [] }
    }
  },
  data() {
    return {
      articles: [],
    }
  },
  computed: {
    groups() {
      const map = {}
      this.articles.forEach((article) => {
        const d = parseDate(article.date)
        const year = d ? String(d.getFullYear()) : '更早'
        if (!map[year]) map[year] = []
        map[year].push(article)
      })
      return Object.keys(map)
        .sort((a, b) => {
          const na = parseInt(a, 10)
          const nb = parseInt(b, 10)
          if (isNaN(na)) return 1
          if (isNaN(nb)) return -1
          return nb - na
        })
        .map((year) => ({
          year,
          articles: map[year].slice().sort((a, b) => {
            const da = parseDate(a.date)
            const db = parseDate(b.date)
            return (db ? db.getTime() : 0) - (da ? da.getTime() : 0)
          }),
        }))
    },
    numericYears() {
      return this.groups
        .map((g) => parseInt(g.year, 10))
        .filter((y) => !isNaN(y))
        .sort((a, b) => a - b)
    },
    yearRange() {
      if (!this.numericYears.length) return '全部'
      const min = this.numericYears[0]
      const max = this.numericYears[this.numericYears.length - 1]
      return min === max ? String(min) : `${min} — ${max}`
    },
    latestDate() {
      let latest = null
      this.articles.forEach((article) => {
        const d = parseDate(article.date)
        if (d && (!latest || d.getTime() > latest.getTime())) latest = d
      })
      return latest ? fullDate(latest) : ''
    },
  },
  methods: {
    shortDate,
    labelOf(article) {
      return categoryLabel(article.category, article.categoryName)
    },
    toneOf(article) {
      return categoryTone(article.category)
    },
  },
  head() {
    return {
      title: '归档',
      meta: [
        {
          hid: 'description',
          name: 'description',
          content: 'Lorry 博客的全部文章归档，按年份整理。',
        },
      ],
    }
  },
}
</script>