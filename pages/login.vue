<template>
  <div class="login-page">
    <div class="login-card">
      <div class="eyebrow">Admin · 仅管理员</div>
      <h1>管理员登录</h1>
      <p class="login-sub">登录后可以写文章、编辑与删除内容。</p>

      <el-form
        ref="loginForm"
        class="login-form"
        :model="form"
        :rules="rules"
        label-position="top"
        @submit.native.prevent="handleLogin"
      >
        <el-form-item label="用户名" prop="username">
          <el-input
            v-model="form.username"
            prefix-icon="el-icon-user"
            placeholder="请输入用户名"
            clearable
            autocomplete="username"
            @keyup.enter.native="handleLogin"
          />
        </el-form-item>
        <el-form-item label="密码" prop="password">
          <el-input
            v-model="form.password"
            type="password"
            prefix-icon="el-icon-lock"
            placeholder="请输入密码"
            show-password
            autocomplete="current-password"
            @keyup.enter.native="handleLogin"
          />
        </el-form-item>
        <button
          type="submit"
          class="btn btn--accent login-submit"
          :disabled="loading"
        >
          {{ loading ? '登录中…' : '登录' }}
        </button>
      </el-form>

      <nuxt-link class="login-back" to="/">← 返回首页</nuxt-link>
    </div>
  </div>
</template>

<script>
import http from '@/api/http'

export default {
  name: 'LoginPage',
  head() {
    return { title: '管理员登录' }
  },
  data() {
    return {
      form: {
        username: '',
        password: '',
      },
      rules: {
        username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
        password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
      },
      loading: false,
    }
  },
  mounted() {
    // 已登录时直接回到目标页
    if (this.$auth && this.$auth.isLoggedIn) {
      this.$router.replace(this.getRedirect())
    }
  },
  methods: {
    getRedirect() {
      const r = this.$route.query.redirect
      if (
        typeof r === 'string' &&
        r.startsWith('/') &&
        !r.startsWith('//') &&
        !r.startsWith('/login')
      ) {
        return r
      }
      return '/'
    },
    handleLogin() {
      this.$refs.loginForm.validate(async (valid) => {
        if (!valid) return
        this.loading = true
        try {
          const res = await http.post('/api/auth/login', {
            username: this.form.username.trim(),
            password: this.form.password,
          })
          const data = res.data
          if (data && data.code === 'success' && data.data && data.data.token) {
            this.$auth.setSession(data.data.token, data.data.username)
            this.$message.success('登录成功')
            this.$router.replace(this.getRedirect())
          } else {
            this.$message.error((data && data.message) || '登录失败')
          }
        } catch (err) {
          const msg =
            (err.response &&
              err.response.data &&
              err.response.data.message) ||
            '登录失败，请检查用户名和密码'
          this.$message.error(msg)
        } finally {
          this.loading = false
        }
      })
    },
  },
}
</script>

<style lang="scss" scoped>
.login-page {
  display: flex;
  justify-content: center;
  padding: 72px 20px 110px;
}

.login-card {
  width: 100%;
  max-width: 420px;
  padding: 40px 36px 32px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-top: 3px solid var(--ink);
  border-radius: var(--radius-l);
  box-shadow: var(--shadow-1);

  h1 {
    margin: 18px 0 10px;
    font: 700 30px/1.3 var(--font-serif);
    color: var(--ink);
  }

  .login-sub {
    margin: 0 0 28px;
    font-size: 14px;
    color: var(--ink-3);
  }
}

.login-form {
  ::v-deep .el-form-item {
    margin-bottom: 20px;
  }

  ::v-deep .el-input__inner {
    height: 44px;
    line-height: 44px;
  }
}

.login-submit {
  width: 100%;
  height: 44px;
  margin-top: 4px;
  font-size: 15px;
}

.login-back {
  display: inline-block;
  margin-top: 22px;
  font: 500 12.5px/1 var(--font-mono);
  color: var(--ink-3);
  transition: color 0.18s;

  &:hover {
    color: var(--accent);
  }
}

@media (max-width: 760px) {
  .login-page {
    padding: 44px 16px 80px;
  }

  .login-card {
    padding: 30px 24px 26px;
  }
}
</style>