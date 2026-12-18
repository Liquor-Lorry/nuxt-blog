<template>
  <div class="editor-page">
    <!-- 顶部操作栏 -->
    <div class="editor-topbar">
      <div class="container editor-topbar-inner">
        <nuxt-link class="editor-back" to="/articles">← 返回文章</nuxt-link>
        <input
          v-model="article.title"
          class="title-input"
          type="text"
          maxlength="100"
          placeholder="文章标题…"
          aria-label="文章标题"
        />
        <div class="editor-actions">
          <button
            type="button"
            class="btn btn--line btn--sm"
            :disabled="loading"
            @click="saveDraft"
          >
            {{ loading ? '保存中…' : '保存草稿' }}
          </button>
          <button
            type="button"
            class="btn btn--accent btn--sm"
            :disabled="publishing"
            @click="publishArticle"
          >
            {{ publishing ? '提交中…' : id ? '更新文章' : '发布文章' }}
          </button>
        </div>
      </div>
    </div>

    <!-- 编辑器 + 发布设置侧栏 -->
    <div class="container editor-body">
      <div class="editor-main">
        <!-- 纯客户端渲染：mavon-editor 的 SSR 产物与客户端不一致，会触发 hydration 告警 -->
        <client-only>
          <mavon-editor
            ref="md"
            v-model="article.content"
            :toolbars="editorToolbars"
            :style="{ height: editorHeight }"
            toolbars-background="var(--surface)"
            editor-background="var(--surface)"
            preview-background="var(--paper)"
            placeholder="开始创作…（支持 Markdown）"
            @save="saveDraft"
            @imgAdd="handleImgAdd"
          />
        </client-only>
      </div>

      <aside class="editor-aside">
        <div class="aside-card">
          <h3 class="aside-title">发布设置</h3>

          <div class="field">
            <label class="field-label">分类 <em>*</em></label>
            <el-select
              v-model="article.category"
              placeholder="选择分类"
              class="field-select"
              :loading="loadingCategories"
            >
              <el-option
                v-for="item in categories"
                :key="item.value"
                :label="categoryLabel(item.value, item.label)"
                :value="item.value"
              ></el-option>
            </el-select>
          </div>

          <div class="field">
            <label class="field-label">标签</label>
            <div class="tag-editor">
              <el-tag
                v-for="tag in article.tags"
                :key="tag"
                closable
                :disable-transitions="false"
                @close="handleTagClose(tag)"
              >
                {{ tag }}
              </el-tag>
              <el-input
                v-if="inputTagVisible"
                ref="saveTagInput"
                v-model="inputTagValue"
                size="small"
                class="tag-input"
                placeholder="回车确认"
                @keyup.enter.native="handleInputConfirm"
                @blur="handleInputConfirm"
              ></el-input>
              <button v-else type="button" class="tag-add" @click="showInput">
                + 新标签
              </button>
            </div>
          </div>

          <div class="field">
            <label class="field-label">摘要</label>
            <el-input
              v-model="article.summary"
              type="textarea"
              :rows="4"
              placeholder="一两句话介绍这篇文章，会显示在列表页"
              resize="none"
            ></el-input>
          </div>

          <div class="field">
            <label class="field-label">封面</label>
            <el-upload
              class="cover-uploader"
              action="/api/upload"
              :headers="uploadHeaders"
              :show-file-list="false"
              :on-success="handleCoverSuccess"
              :before-upload="beforeCoverUpload"
            >
              <div v-if="article.cover" class="cover-box">
                <img :src="article.cover" alt="封面预览" class="cover-image" />
                <span class="cover-change">点击更换</span>
              </div>
              <div v-else class="cover-box cover-box--empty">
                <span>+ 上传封面</span>
                <small>建议 16:9，小于 2MB</small>
              </div>
            </el-upload>
          </div>
        </div>
      </aside>
    </div>
  </div>
</template>

<script>
import articleApi from '@/api/article'
import { getClientToken } from '@/utils/auth'
import { categoryLabel } from '@/utils/category'

export default {
  name: 'Editor',
  // 登录后才能访问编辑器（未登录跳转 /login）
  middleware: 'auth',
  data() {
    return {
      article: {
        title: '',
        content: '',
        category: '',
        tags: [],
        summary: '',
        cover: '',
      },
      editorToolbars: {
        bold: true,
        italic: true,
        header: true,
        underline: true,
        strikethrough: true,
        mark: true,
        superscript: true,
        subscript: true,
        quote: true,
        ol: true,
        ul: true,
        link: true,
        imagelink: true,
        code: true,
        table: true,
        fullscreen: true,
        readmodel: true,
        help: true,
        undo: true,
        redo: true,
        navigation: true,
        alignleft: true,
        aligncenter: true,
        alignright: true,
        subfield: true,
        preview: true,
      },
      categories: [],
      loadingCategories: false,
      inputTagVisible: false,
      inputTagValue: '',
      editorHeight: '620px',
      loading: false,
      publishing: false,
      id: '',
    }
  },
  computed: {
    // el-upload 不走 axios 拦截器，需要手动带上登录 token（否则 /api/upload 401）
    uploadHeaders() {
      const token = getClientToken()
      return token ? { Authorization: `Bearer ${token}` } : {}
    },
  },
  async created() {
    // 获取路由参数中的文章 id
    const id = this.$route.params.id
    this.id = id
    if (id) {
      await this.fetchArticle(id)
    }
    this.fetchCategories()
  },
  mounted() {
    this.updateEditorHeight()
    window.addEventListener('resize', this.updateEditorHeight)
  },
  beforeDestroy() {
    window.removeEventListener('resize', this.updateEditorHeight)
  },
  methods: {
    categoryLabel,
    updateEditorHeight() {
      // 可视区域减去顶部导航与编辑器操作栏，避免双滚动条
      const h = Math.max(520, window.innerHeight - 196)
      this.editorHeight = `${h}px`
    },
    async fetchCategories() {
      this.loadingCategories = true
      try {
        const res = await articleApi.getCategories()
        this.categories = res.data.data || []
      } catch (error) {
        console.error('获取分类失败:', error)
        this.$message.error('获取分类失败')
      } finally {
        this.loadingCategories = false
      }
    },
    async fetchArticle(id) {
      try {
        this.loading = true
        const res = await articleApi.getArticleDetail(id)
        if (res.data.code === 'success' && res.data.data) {
          const data = res.data.data
          this.article = {
            ...this.article,
            ...data,
            tags: Array.isArray(data.tags) ? data.tags : [],
          }
        }
      } catch (error) {
        const errorMsg = error.response?.data?.message || '获取文章详情失败'
        console.error('获取文章详情失败:', errorMsg)
        this.$message.error(errorMsg)
      } finally {
        this.loading = false
      }
    },
    async saveDraft() {
      try {
        this.loading = true
        const result = await articleApi.saveDraft(this.article)
        if (result.data.code === 'success') {
          this.article.id = result.data.data.id
          this.$message.success('草稿保存成功')
          this.$router.push('/articles')
        } else {
          this.$message.error(
            '草稿保存失败: ' + (result.data.message || '未知错误')
          )
        }
      } catch (error) {
        console.error('保存草稿失败:', error)
        this.$message.error('草稿保存失败，请重试')
      } finally {
        this.loading = false
      }
    },
    async publishArticle() {
      if (this.publishing) return
      if (!this.article.title || !this.article.title.trim()) {
        this.$message.warning('请先填写文章标题')
        return
      }
      if (!this.article.category) {
        this.$message.warning('请在右侧选择文章分类')
        return
      }
      this.publishing = true
      const id = this.$route.params.id
      try {
        this.article.status = 'published'
        let res

        if (id) {
          // 更新文章
          res = await articleApi.updateArticle(id, this.article)
        } else {
          // 发布新文章
          res = await articleApi.createArticle(this.article)
        }

        if (res.data.code === 'success') {
          this.$message.success(id ? '更新成功' : '发布成功')
          this.$router.push('/articles')
        } else {
          this.$message.error(
            (res.data && res.data.message) || (id ? '更新文章失败' : '发布文章失败')
          )
        }
      } catch (error) {
        console.error(id ? '更新文章失败:' : '发布文章失败:', error)
        this.$message.error(id ? '更新文章失败' : '发布文章失败')
      } finally {
        this.publishing = false
      }
    },
    async handleImgAdd(pos, file) {
      try {
        const res = await articleApi.uploadImage(file)
        // 上传接口返回 { code: 'success', data: { url } }
        if (res.data && res.data.code === 'success' && res.data.data) {
          this.$refs.md.$img2Url(pos, res.data.data.url)
        } else {
          throw new Error(
            res.data && res.data.message ? res.data.message : '上传返回异常'
          )
        }
      } catch (error) {
        console.error('图片上传失败:', error)
        this.$message.error('图片上传失败')
      }
    },
    handleTagClose(tag) {
      this.article.tags.splice(this.article.tags.indexOf(tag), 1)
    },
    showInput() {
      this.inputTagVisible = true
      this.$nextTick(() => {
        if (this.$refs.saveTagInput) {
          this.$refs.saveTagInput.focus()
        }
      })
    },
    handleInputConfirm() {
      const value = (this.inputTagValue || '').trim()
      if (value && !this.article.tags.includes(value)) {
        this.article.tags.push(value)
      }
      this.inputTagVisible = false
      this.inputTagValue = ''
    },
    handleCoverSuccess(res) {
      if (res && res.code === 'success' && res.data && res.data.url) {
        this.article.cover = res.data.url
      } else {
        this.$message.error((res && res.message) || '封面上传失败')
      }
    },
    beforeCoverUpload(file) {
      const isImage = file.type.startsWith('image/')
      const isLt2M = file.size / 1024 / 1024 < 2

      if (!isImage) {
        this.$message.error('上传封面图片只能是图片格式!')
      }
      if (!isLt2M) {
        this.$message.error('上传封面图片大小不能超过 2MB!')
      }
      return isImage && isLt2M
    },
  },
  head() {
    return {
      title: this.id ? '编辑文章' : '写文章',
      meta: [{ hid: 'robots', name: 'robots', content: 'noindex,nofollow' }],
    }
  },
}
</script>

<style lang="scss" scoped>
.editor-page {
  background: var(--paper);
  min-height: calc(100vh - var(--header-h));
}

.editor-topbar {
  border-bottom: 1px solid var(--line);
  background: var(--surface);
}

.editor-topbar-inner {
  // 写文章页放宽容器：默认 1160 时编辑区只有 ~770px，大屏两侧空得可惜
  max-width: 1520px;
  display: flex;
  align-items: center;
  gap: 18px;
  min-height: 64px;
  padding-top: 10px;
  padding-bottom: 10px;
  flex-wrap: wrap;
}

.editor-back {
  font: 500 12.5px/1 var(--font-mono);
  color: var(--ink-3);
  white-space: nowrap;
  transition: color 0.18s;

  &:hover {
    color: var(--accent);
  }
}

.title-input {
  flex: 1;
  min-width: 180px;
  height: 42px;
  padding: 0 4px;
  border: 0;
  border-bottom: 1px solid transparent;
  outline: 0;
  background: transparent;
  font: 600 24px/1.3 var(--font-serif);
  color: var(--ink);
  transition: border-color 0.18s;

  &::placeholder {
    color: var(--ink-4);
    font-weight: 400;
  }

  &:focus {
    border-bottom-color: var(--ink);
  }
}

.editor-actions {
  display: flex;
  gap: 10px;
  flex: none;
}

.editor-body {
  max-width: 1520px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 26px;
  align-items: start;
  padding-top: 24px;
  padding-bottom: 48px;
}

.editor-main {
  min-width: 0;
  min-height: 520px;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid var(--line);
  background: var(--surface);

  ::v-deep .v-note-wrapper {
    border-radius: 0;
    box-shadow: none;
    background: var(--surface);
    border-color: var(--line);
    color: var(--ink-2);
  }

  // 全屏编辑：mavon 默认 height:auto，会被组件上的内联 height 覆盖，导致全屏只占半截、下方露出页面
  ::v-deep .v-note-wrapper.fullscreen {
    top: 0 !important;
    right: 0 !important;
    bottom: 0 !important;
    left: 0 !important;
    width: 100% !important;
    height: auto !important;
    margin: 0 !important;
    border: 0 !important;
    border-radius: 0 !important;
    z-index: 2000;
  }

  // 工具栏与编辑区适配墨纸配色
  ::v-deep .v-note-op {
    background: var(--surface);
    border-bottom: 1px solid var(--line);
  }

  ::v-deep .v-note-wrapper .v-note-op .v-left-item .op-icon,
  ::v-deep .v-note-wrapper .v-note-op .v-right-item .op-icon {
    color: var(--ink-2);
  }

  ::v-deep .v-note-wrapper .v-note-op .v-left-item .op-icon:hover,
  ::v-deep .v-note-wrapper .v-note-op .v-right-item .op-icon:hover,
  ::v-deep .v-note-wrapper .v-note-op .v-left-item .op-icon.selected,
  ::v-deep .v-note-wrapper .v-note-op .v-right-item .op-icon.selected {
    color: var(--ink);
    background: var(--paper-2);
  }

  ::v-deep .v-note-wrapper .v-note-op .op-icon-divider {
    border-left-color: var(--line);
  }

  // 下拉面板（标题 / 图片 / 表格等）
  ::v-deep .popup-dropdown {
    background: var(--surface);
    border: 1px solid var(--line);
    box-shadow: var(--shadow-2);
    color: var(--ink-2);
  }

  ::v-deep .popup-dropdown .dropdown-item:hover {
    background: var(--paper-2);
    color: var(--ink);
  }

  // 编辑区
  ::v-deep .v-note-panel,
  ::v-deep .v-note-edit,
  ::v-deep .content-input-wrapper {
    background: var(--surface);
    color: var(--ink);
  }

  ::v-deep .content-input textarea,
  ::v-deep .v-note-edit .content-div {
    color: var(--ink);
    caret-color: var(--accent);
    font-family: var(--font-sans);

    &::placeholder {
      color: var(--ink-4);
    }
  }

  // v-autoTextarea：textarea + 镜像 pre 两层默认都是白底，需要一起透明化
  ::v-deep .auto-textarea-wrapper,
  ::v-deep .auto-textarea-input,
  ::v-deep .auto-textarea-block {
    background: transparent !important;
    color: var(--ink);
  }

  ::v-deep .auto-textarea-input::placeholder {
    color: var(--ink-4);
  }

  // 预览区
  ::v-deep .v-note-show {
    border-left: 1px solid var(--line);
  }

  ::v-deep .v-show-content,
  ::v-deep .v-show-content-html {
    background: var(--paper);
    color: var(--ink-2);
  }

  // 预览正文：mavon 把 markdown-body 挂在 .v-note-wrapper 根节点上，这里按该层级覆盖默认配色
  ::v-deep .v-note-wrapper.markdown-body .v-show-content {
    color: var(--ink-2);

    h1,
    h2,
    h3,
    h4,
    h5,
    h6 {
      color: var(--ink);
      font-family: var(--font-serif);
      border-bottom-color: var(--line);
    }

    p,
    li,
    td,
    th {
      color: var(--ink-2);
    }

    a {
      color: var(--accent);
    }

    strong {
      color: var(--ink);
    }

    code {
      background: var(--paper-2);
      color: var(--ink);
      border-color: var(--line);
    }

    pre,
    .highlight pre {
      background: var(--paper-2);
      border: 1px solid var(--line);
      color: var(--ink-2);

      code {
        background: transparent;
        border: 0;
        color: inherit;
      }
    }

    blockquote {
      color: var(--ink-3);
      border-left-color: var(--accent);
      background: var(--surface);

      > :first-child {
        margin-top: 0;
      }
    }

    table tr {
      background: var(--surface);
      border-color: var(--line);

      &:nth-child(2n) {
        background: var(--paper-2);
      }
    }

    table th,
    table td {
      border-color: var(--line);
    }

    hr {
      background-color: var(--line);
      border-color: var(--line);
    }

    img {
      border-radius: var(--radius-m);
    }
  }

  // 标题导航侧栏
  ::v-deep .v-note-navigation-wrapper {
    background: var(--surface);
    border-color: var(--line);
  }

  ::v-deep .v-note-navigation-title {
    color: var(--ink);
    border-bottom-color: var(--line);

    .v-note-navigation-close {
      color: var(--ink-3);

      &:hover {
        color: var(--ink);
      }
    }
  }

  ::v-deep .v-note-navigation-content {
    h1,
    h2,
    h3,
    h4,
    h5,
    h6 {
      color: var(--ink-2);

      &:hover {
        color: var(--accent);
      }
    }
  }

  // 阅读模式 / 帮助浮层
  ::v-deep .v-note-read-model {
    background: var(--paper);
    color: var(--ink-2);
  }

  ::v-deep .v-note-help-content {
    background: var(--surface);
    border-color: var(--line);
  }

  ::v-deep .v-note-help-show {
    background: var(--surface);
    color: var(--ink-2);
  }
}

.editor-aside {
  position: sticky;
  top: calc(var(--header-h) + 20px);
}

.aside-card {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius-l);
  padding: 22px 20px 8px;
}

.aside-title {
  margin: 0 0 18px;
  font: 600 18px/1.3 var(--font-serif);
  color: var(--ink);
}

.field {
  margin-bottom: 20px;

  &-label {
    display: block;
    margin-bottom: 8px;
    font: 500 11.5px/1 var(--font-mono);
    letter-spacing: 0.1em;
    color: var(--ink-3);

    em {
      font-style: normal;
      color: var(--accent);
    }
  }

  &-select {
    width: 100%;
  }
}

.tag-editor {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;

  .tag-input {
    width: 104px;
  }

  .tag-add {
    height: 26px;
    padding: 0 11px;
    border: 1px dashed var(--line-2);
    border-radius: 999px;
    background: transparent;
    font-size: 12.5px;
    color: var(--ink-3);
    cursor: pointer;
    transition: all 0.18s;

    &:hover {
      border-color: var(--accent);
      color: var(--accent);
    }
  }
}

.cover-uploader {
  display: block;
  width: 100%;

  ::v-deep .el-upload {
    display: block;
    width: 100%;
  }
}

.cover-box {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid var(--line);
  background: var(--paper);

  &--empty {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    border-style: dashed;
    border-color: var(--line-2);
    color: var(--ink-3);
    font-size: 13.5px;
    cursor: pointer;
    transition: border-color 0.18s, color 0.18s;

    small {
      font-size: 11.5px;
      color: var(--ink-4);
    }

    &:hover {
      border-color: var(--accent);
      color: var(--accent);
    }
  }
}

.cover-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover-change {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 6px 0;
  text-align: center;
  font-size: 12px;
  color: #fff;
  background: rgba(31, 27, 22, 0.62);
  opacity: 0;
  transition: opacity 0.18s;
}

.cover-box:hover .cover-change {
  opacity: 1;
}

@media (max-width: 1040px) {
  .editor-body {
    grid-template-columns: minmax(0, 1fr);
  }

  .editor-aside {
    position: static;
  }
}

@media (max-width: 760px) {
  .editor-topbar-inner {
    gap: 10px;
  }

  .title-input {
    order: 3;
    flex-basis: 100%;
    font-size: 21px;
  }

  .editor-actions {
    margin-left: auto;
  }
}
</style>