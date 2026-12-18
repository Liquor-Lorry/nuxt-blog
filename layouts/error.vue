<template>
  <div class="error-page-wrap">
    <div class="error-inner">
      <div class="error-code">{{ error.statusCode === 404 ? '404' : (error.statusCode || '500') }}</div>

      <template v-if="error.statusCode === 404">
        <div class="eyebrow">Page Not Found</div>
        <h1>这一页走丢了</h1>
        <p>{{ message }}</p>
      </template>
      <template v-else>
        <div class="eyebrow">Server Error</div>
        <h1>服务器开了个小差</h1>
        <p>{{ error.message || '页面加载出错了，请稍后再试。' }}</p>
      </template>

      <div class="error-actions">
        <nuxt-link class="btn btn--primary" to="/">返回首页</nuxt-link>
        <nuxt-link class="btn btn--line" to="/articles">看看文章</nuxt-link>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  name: 'ErrorPage',
  layout: 'default',
  props: ['error'],
  data() {
    return {
      message: '你访问的页面不存在，或者已经被移动到了别处。',
    }
  },
  head() {
    return {
      title: this.error && this.error.statusCode === 404 ? '页面不存在' : '出错了',
    }
  },
}
</script>

<style lang="scss" scoped>
.error-page-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: calc(100vh - var(--header-h) - 320px);
  padding: 80px 20px 100px;
}

.error-inner {
  max-width: 520px;
  text-align: center;

  .eyebrow {
    justify-content: center;

    &::after {
      content: "";
      width: 28px;
      height: 1px;
      background: var(--accent);
    }
  }

  .error-code {
    font: 400 clamp(110px, 18vw, 190px)/1 var(--font-serif);
    color: var(--ink);
    letter-spacing: -0.03em;
    margin-bottom: 10px;
  }

  h1 {
    margin: 20px 0 12px;
    font: 600 clamp(24px, 3vw, 32px)/1.3 var(--font-serif);
    color: var(--ink);
  }

  p {
    margin: 0;
    font-size: 15px;
    line-height: 1.8;
    color: var(--ink-3);
  }
}

.error-actions {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 32px;
}
</style>