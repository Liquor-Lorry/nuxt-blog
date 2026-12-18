<template>
  <div class="logout-container">
    <p>正在退出登录…</p>
  </div>
</template>

<script>
export default {
  name: 'LogoutPage',
  head() {
    return {
      title: '退出登录',
      meta: [{ hid: 'robots', name: 'robots', content: 'noindex,nofollow' }],
    }
  },
  mounted() {
    // 直接访问 /logout 可强制清除本机登录态（处理界面与实际 cookie 不一致的情况）
    if (this.$auth) this.$auth.clearSession()
    this.$router.replace('/')
  },
}
</script>

<style scoped>
.logout-container {
  padding: 90px 20px;
  text-align: center;
  color: var(--ink-3);
  font: 500 13px/1.6 var(--font-mono);
  letter-spacing: 0.04em;
}
</style>