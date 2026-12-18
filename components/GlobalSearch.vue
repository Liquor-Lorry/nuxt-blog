<template>
  <div class="global-search">
    <button
      class="search-pill"
      type="button"
      aria-label="搜索文章（Ctrl + K）"
      @click="showDialog"
    >
      <svg class="icon"><use href="#i-search" /></svg>
      <span>搜索文章</span>
      <kbd>Ctrl K</kbd>
    </button>

    <el-dialog
      :visible.sync="dialogVisible"
      :append-to-body="true"
      :lock-scroll="true"
      :close-on-click-modal="true"
      :close-on-press-escape="true"
      :show-close="false"
      width="640px"
      custom-class="search-dialog"
      @closed="handleDialogClosed"
    >
      <div class="search-panel" role="dialog" aria-modal="true" aria-label="搜索文章">
        <div class="search-input-row">
          <svg class="icon"><use href="#i-search" /></svg>
          <input
            ref="searchInput"
            v-model="searchQuery"
            type="text"
            placeholder="搜索文章标题或摘要…"
            autocomplete="off"
            spellcheck="false"
            aria-label="搜索关键词"
            @input="handleSearch"
            @keydown.esc.prevent="closeDialog"
            @keydown.enter.prevent="handleEnter"
            @keydown.down.prevent="navigateResults(1)"
            @keydown.up.prevent="navigateResults(-1)"
          />
          <kbd>ESC</kbd>
        </div>

        <div class="search-results">
          <!-- 搜索中 / 加载最近文章 -->
          <div v-if="loading || (defaultLoading && !searchQuery)" class="search-loading">
            {{ loading ? '搜索中…' : '加载中…' }}
          </div>

          <!-- 有结果 -->
          <template v-else-if="displayResults.length">
            <div class="search-results__label">
              {{ searchQuery ? '搜索结果' : '最近更新' }}
            </div>
            <div ref="resultsList">
              <div
                v-for="(item, index) in displayResults"
                :key="item.id"
                class="sr-item"
                :class="{ 'is-active': currentIndex === index }"
                @click="handleResultClick(item)"
                @mouseenter="currentIndex = index"
              >
                <div class="sr-item__main">
                  <p class="sr-item__t" v-html="titleHtml(item)"></p>
                  <p
                    v-if="item.summary"
                    class="sr-item__s"
                    v-html="summaryHtml(item)"
                  ></p>
                </div>
                <span class="sr-item__m">{{ metaText(item) }}</span>
              </div>
            </div>
          </template>

          <!-- 无结果 / 初始提示 -->
          <div v-else-if="searchQuery" class="search-empty">
            没有找到相关文章，换个关键词试试。
          </div>
          <div v-else class="search-empty">输入关键词，搜索文章标题或摘要。</div>
        </div>

        <div class="search-foot">
          <span><b>↑↓</b> 选择</span>
          <span><b>Enter</b> 打开</span>
          <span><b>Esc</b> 关闭</span>
          <span class="search-foot__hint">支持按标题 / 摘要搜索</span>
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<script>
import debounce from 'lodash/debounce'
import articleApi from '@/api/article'
import { categoryLabel, categoryTone } from '@/utils/category'

export default {
  name: 'GlobalSearch',
  data() {
    return {
      dialogVisible: false,
      searchQuery: '',
      searchResults: [],
      defaultResults: [],
      loading: false,
      defaultLoading: false,
      currentIndex: -1,
    }
  },
  computed: {
    displayResults() {
      return this.searchQuery ? this.searchResults : this.defaultResults
    },
  },
  methods: {
    // 打开面板时顺手拉一次最近文章（懒加载，不占用首屏）
    async fetchDefault() {
      this.defaultLoading = true
      try {
        const res = await articleApi.getArticles({ sort: 'newest', pageSize: 5 })
        if (res.data && res.data.code === 'success') {
          this.defaultResults = (res.data.data && res.data.data.articles) || []
        }
      } catch (error) {
        this.defaultResults = []
      } finally {
        this.defaultLoading = false
      }
    },
    handleKeydown(e) {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault()
        if (this.dialogVisible) this.closeDialog()
        else this.showDialog()
      }
    },
    showDialog() {
      this.dialogVisible = true
      this.$nextTick(() => {
        if (this.$refs.searchInput) this.$refs.searchInput.focus()
      })
      if (!this.defaultResults.length && !this.defaultLoading) {
        this.fetchDefault()
      }
    },
    closeDialog() {
      this.dialogVisible = false
    },
    handleSearch: debounce(async function () {
      const query = this.searchQuery.trim()
      this.currentIndex = -1
      if (!query) {
        this.searchResults = []
        this.loading = false
        return
      }
      this.loading = true
      try {
        const res = await articleApi.getArticles({ search: query })
        // 只接受与当前输入匹配的结果，避免慢请求覆盖新输入
        if (query !== this.searchQuery.trim()) return
        if (res.data.code === 'success') {
          this.searchResults = res.data.data.articles || []
        } else {
          this.searchResults = []
        }
      } catch (error) {
        this.searchResults = []
      } finally {
        if (query === this.searchQuery.trim()) {
          this.loading = false
        }
      }
    }, 300),
    handleResultClick(result) {
      this.closeDialog()
      this.$router.push(`/article/detail/${result.id}`)
    },
    handleEnter(e) {
      // 中文输入法组合输入时的回车不触发跳转
      if (e && e.isComposing) return
      if (this.currentIndex >= 0 && this.displayResults[this.currentIndex]) {
        this.handleResultClick(this.displayResults[this.currentIndex])
      }
    },
    escapeHtml(str) {
      return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
    },
    highlightText(text) {
      const source = String(text == null ? '' : text)
      const query = String(this.searchQuery || '').trim()
      // 先转义原文，避免 v-html 执行文章里的 HTML（XSS）
      const safe = this.escapeHtml(source)
      if (!query) return safe
      // 再转义正则元字符，避免用户输入如 '[' 导致语法错误
      const escapedQuery = this.escapeHtml(query).replace(
        /[.*+?^${}()|[\]\\]/g,
        '\\$&'
      )
      const reg = new RegExp(escapedQuery, 'gi')
      return safe.replace(reg, (match) => `<span class="highlight">${match}</span>`)
    },
    titleHtml(item) {
      return this.searchQuery
        ? this.highlightText(item.title)
        : this.escapeHtml(item.title)
    },
    summaryHtml(item) {
      return this.searchQuery
        ? this.highlightText(item.summary)
        : this.escapeHtml(item.summary)
    },
    metaText(item) {
      const label = categoryLabel(item.category, item.categoryName)
      return [label, item.date].filter(Boolean).join(' · ')
    },
    // 模板里用于给每个结果带上分类色点（保留给后续扩展）
    toneOf(item) {
      return categoryTone(item.category)
    },
    navigateResults(direction) {
      const list = this.displayResults
      const maxIndex = list.length - 1
      if (maxIndex < 0) return

      if (this.currentIndex === -1) {
        this.currentIndex = direction > 0 ? 0 : maxIndex
      } else {
        this.currentIndex = (this.currentIndex + direction + list.length) % list.length
      }

      this.$nextTick(() => {
        const wrap = this.$refs.resultsList
        if (!wrap) return
        const activeItem = wrap.children[this.currentIndex]
        if (activeItem && activeItem.scrollIntoView) {
          activeItem.scrollIntoView({ block: 'nearest' })
        }
      })
    },
    handleDialogClosed() {
      this.searchQuery = ''
      this.searchResults = []
      this.currentIndex = -1
      this.loading = false
    },
  },
  mounted() {
    // 使用具名方法引用，卸载时可正确移除
    document.addEventListener('keydown', this.handleKeydown)
  },
  beforeDestroy() {
    document.removeEventListener('keydown', this.handleKeydown)
  },
}
</script>