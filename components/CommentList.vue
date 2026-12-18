<template>
  <div class="comment-list">
    <!-- 顶层加载态 / 空状态 -->
    <template v-if="depth === 0">
      <div v-if="loading && !localComments.length" class="comments-loading">
        加载评论中…
      </div>
      <div v-else-if="!loading && !localComments.length" class="no-comments">
        还没有评论，来说点什么吧。
      </div>
    </template>

    <div
      v-for="comment in localComments"
      :key="`${comment.id}-${depth}`"
      class="comment"
    >
      <img
        class="avatar"
        :src="avatarOf(comment)"
        alt="访客头像"
        @error="handleAvatarError"
      />

      <div class="comment__main">
        <div class="comment__head">
          <b>{{ comment.author || '访客' }}</b>
          <time>{{ formatDateTime(comment.date) }}</time>
        </div>

        <p class="comment__body">{{ comment.content }}</p>

        <div class="comment__actions">
          <button type="button" @click="toReply(comment)">
            <svg class="icon"><use href="#i-reply" /></svg>回复
          </button>
          <button
            type="button"
            :class="{ 'is-liked': !!likedIds[comment.id] }"
            :title="likedIds[comment.id] ? '已赞' : '点赞'"
            @click="like(comment)"
          >
            <svg class="icon"><use href="#i-heart" /></svg>{{ comment.likes || 0 }}
          </button>
        </div>

        <!-- 回复表单（每个组件实例同时只展开一个） -->
        <form
          v-if="replyTo && String(replyTo.id) === String(comment.id)"
          class="reply-form"
          @submit.prevent="submitReply"
        >
          <textarea
            ref="replyInput"
            v-model="replyContent"
            rows="3"
            :placeholder="`回复 @${replyTo.author}…`"
            aria-label="回复内容"
            maxlength="1000"
          ></textarea>
          <div class="reply-form__actions">
            <button type="button" class="reply-cancel" @click="cancelReply">
              取消
            </button>
            <button
              type="submit"
              class="btn btn--accent btn--sm"
              :disabled="submittingReply"
            >
              {{ submittingReply ? '提交中…' : '回复' }}
            </button>
          </div>
        </form>

        <!-- 递归渲染子回复 -->
        <div
          v-if="comment.replies && comment.replies.length"
          class="replies"
        >
          <comment-list
            :comments="comment.replies"
            :depth="depth + 1"
            :article-id="articleId"
            :root-id="depth === 0 ? comment.id : rootId"
            @refresh="requestRefresh"
            @count-change="$emit('count-change', $event)"
          ></comment-list>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import commentApi from '@/api/comment'
import { formatDateTime } from '@/utils/category'

export default {
  name: 'CommentList',
  props: {
    // 0 = 顶层列表；>0 = 递归渲染子回复
    depth: {
      type: Number,
      default: 0,
    },
    articleId: {
      type: [String, Number],
      required: true,
    },
    comments: {
      type: Array,
      default: () => [],
    },
    // 递归层级中保存的顶层评论 id（回复接口的 targetId）
    rootId: {
      type: [String, Number],
      default: null,
    },
  },
  data() {
    return {
      localComments: [],
      loading: false,
      replyTo: null, // { id, author, rootId, isTopLevel }
      replyContent: '',
      submittingReply: false,
      likedIds: {},
      defaultAvatar: require('@/assets/images/avatar.jpg'),
    }
  },
  watch: {
    comments: {
      immediate: true,
      deep: true,
      handler(newVal) {
        // 只有递归子组件跟随 comments prop 更新
        if (this.depth > 0) {
          this.localComments = Array.isArray(newVal) ? [...newVal] : []
        }
      },
    },
  },
  mounted() {
    // 仅顶层实例负责拉取数据，避免递归组件重复请求
    if (this.depth === 0) {
      this.fetchComments()
    }
  },
  methods: {
    formatDateTime,
    avatarOf(comment) {
      const url = comment && comment.avatar
      // 仅使用有效的远程头像地址；历史数据里的本地占位路径直接回退默认头像，避免 404
      if (typeof url === 'string' && /^https?:\/\//i.test(url)) return url
      return this.defaultAvatar
    },
    handleAvatarError(e) {
      // 头像地址失效时回退到默认头像，避免出现破图
      if (e && e.target && e.target.src !== this.defaultAvatar) {
        e.target.src = this.defaultAvatar
      }
    },
    normalizeList(raw) {
      return (Array.isArray(raw) ? raw : []).map((comment) => ({
        ...comment,
        replies: Array.isArray(comment.replies) ? comment.replies : [],
      }))
    },
    countTree(list) {
      return (list || []).reduce(
        (sum, item) => sum + 1 + this.countTree(item.replies),
        0
      )
    },
    async fetchComments() {
      this.loading = true
      try {
        const { data } = await commentApi.getCommentsByArticle(this.articleId)
        const payload = data && data.data
        // 兼容两种返回：data 直接是评论数组，或 { comments: [...] }
        const raw = Array.isArray(payload)
          ? payload
          : (payload && payload.comments) || []
        this.localComments = this.normalizeList(raw)
        this.$emit('count-change', this.countTree(this.localComments))
      } catch (error) {
        this.$message.error('加载评论失败，请重试')
      } finally {
        this.loading = false
      }
    },
    // 子层级提交回复后，把刷新请求逐级冒泡到顶层组件
    requestRefresh() {
      if (this.depth === 0) {
        this.fetchComments()
      } else {
        this.$emit('refresh')
      }
    },
    toReply(comment) {
      this.replyTo = {
        id: comment.id,
        author: comment.author || '访客',
        rootId: this.depth === 0 ? comment.id : (this.rootId || comment.id),
        isTopLevel: this.depth === 0,
      }
      this.replyContent = ''
      this.$nextTick(() => {
        const input = this.$refs.replyInput
        if (input && input.focus) input.focus()
      })
    },
    cancelReply() {
      this.replyTo = null
      this.replyContent = ''
    },
    async submitReply() {
      if (!this.replyTo) return
      const text = this.replyContent.trim()
      if (!text) {
        this.$message.warning('回复内容不能为空')
        return
      }
      if (this.submittingReply) return
      this.submittingReply = true
      try {
        // 回复顶层评论：targetId = 顶层评论 id，parentReplyId = null
        // 回复楼中楼：targetId = 顶层评论 id，parentReplyId = 目标回复 id
        const payload = {
          parentReplyId: this.replyTo.isTopLevel ? null : this.replyTo.id,
          targetId: this.replyTo.rootId,
          content: text,
          articleId: this.articleId,
        }
        await commentApi.replyToComment(payload)
        this.cancelReply()
        this.$message.success('回复成功')
        this.requestRefresh()
      } catch (error) {
        this.$message.error('回复失败，请重试')
      } finally {
        this.submittingReply = false
      }
    },
    async like(comment) {
      try {
        const res = await commentApi.likeComment(comment.id)
        const likes =
          res && res.data && res.data.data && res.data.data.likes
        this.$set(
          comment,
          'likes',
          typeof likes === 'number' ? likes : (comment.likes || 0) + 1
        )
        this.$set(this.likedIds, comment.id, true)
      } catch (error) {
        this.$message.error('点赞失败，请重试')
      }
    },
  },
}
</script>