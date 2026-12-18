<template>
  <li class="post-row" :class="{ 'post-row--admin': admin }">
    <div class="post-row__date">
      <span class="d">{{ date.monthDay }}</span>
      <span class="y">{{ date.year }}</span>
    </div>

    <div class="post-row__main">
      <h3 class="post-row__title">
        <nuxt-link :to="`/article/detail/${post.id}`">{{ post.title }}</nuxt-link>
      </h3>

      <p v-if="post.summary" class="post-row__excerpt">{{ post.summary }}</p>

      <div class="post-row__foot">
        <nuxt-link
          v-if="showCategory"
          class="cat"
          :to="`/article/category/${post.category || 'others'}`"
        >
          <i class="cat-dot" :class="tone"></i>{{ label }}
        </nuxt-link>
        <nuxt-link
          v-for="tag in post.tags"
          :key="tag"
          class="tag"
          :to="{ path: '/articles', query: { tag } }"
        ># {{ tag }}</nuxt-link>
        <span class="post-row__views-inline">{{ post.views || 0 }} 次阅读</span>
      </div>
    </div>

    <!-- 右列：阅读量与管理员操作共用同一条右对齐基线 -->
    <div class="post-row__side">
      <span class="post-row__views">{{ post.views || 0 }} 次阅读</span>
      <div v-if="admin" class="post-row__admin">
        <slot name="actions"></slot>
      </div>
    </div>
  </li>
</template>

<script>
import {
  categoryLabel,
  categoryTone,
  dateParts,
} from '@/utils/category'

export default {
  name: 'PostRow',
  props: {
    post: {
      type: Object,
      required: true,
    },
    showCategory: {
      type: Boolean,
      default: true,
    },
    // 登录态传入 true：右列显示「编辑 / 删除」操作（移动端隐藏阅读量、保留操作）
    admin: {
      type: Boolean,
      default: false,
    },
  },
  computed: {
    date() {
      return dateParts(this.post.date)
    },
    label() {
      return categoryLabel(this.post.category, this.post.categoryName)
    },
    tone() {
      return categoryTone(this.post.category)
    },
  },
}
</script>

<style lang="scss" scoped>
.post-row__views-inline {
  display: none;
  color: var(--ink-4);
}

@media (max-width: 760px) {
  .post-row__views-inline {
    display: inline;
  }
}
</style>