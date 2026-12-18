<template>
  <form class="comment-form" @submit.prevent="submitComment">
    <img class="avatar" :src="avatarImg" alt="Lorry 的头像" />
    <div class="comment-box">
      <textarea
        v-model="content"
        placeholder="说点什么吧，友善的讨论让文章更有价值…"
        aria-label="评论内容"
        maxlength="1000"
      ></textarea>
      <div class="comment-box__foot">
        <span class="hint">
          至少 5 个字符{{ lengthText }}
        </span>
        <button
          class="btn btn--accent btn--sm"
          type="submit"
          :disabled="loading"
        >
          {{ loading ? '提交中…' : '发表评论' }}
        </button>
      </div>
    </div>
  </form>
</template>

<script>
import commentApi from '@/api/comment'

export default {
  name: 'CommentForm',
  props: {
    articleId: {
      type: [String, Number],
      required: true,
    },
  },
  data() {
    return {
      content: '',
      loading: false,
      avatarImg: require('@/assets/images/avatar.jpg'),
    }
  },
  computed: {
    lengthText() {
      const len = this.content.trim().length
      return len ? ` · 已输入 ${len} 字` : ''
    },
  },
  methods: {
    async submitComment() {
      const text = this.content.trim()
      // 与原 el-form 校验规则等价：必填 + 至少 5 个字符
      if (!text) {
        this.$message.warning('请输入评论内容')
        return
      }
      if (text.length < 5) {
        this.$message.warning('评论内容至少 5 个字符')
        return
      }
      if (this.loading) return
      this.loading = true
      try {
        await commentApi.createComment({
          articleId: this.articleId,
          content: text,
        })
        this.$message.success('评论成功')
        this.content = ''
        this.$emit('comment-added')
      } catch (error) {
        this.$message.error('评论失败，请重试')
      } finally {
        this.loading = false
      }
    },
  },
}
</script>