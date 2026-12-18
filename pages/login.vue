<template>
  <div class="login-container">
    <el-card class="login-card" shadow="always">
      <div class="login-header">
        <h2>管理员登录</h2>
        <p>登录后可发布、编辑和管理文章</p>
      </div>

      <el-form
        ref="loginForm"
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
        <el-form-item>
          <el-button
            type="primary"
            class="login-btn"
            :loading="loading"
            native-type="submit"
          >
            {{ loading ? '登录中...' : '登录' }}
          </el-button>
        </el-form-item>
      </el-form>

      <div class="login-footer">
        <nuxt-link to="/">← 返回首页</nuxt-link>
      </div>
    </el-card>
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
        password: ''
      },
      rules: {
        username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
        password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
      },
      loading: false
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
            password: this.form.password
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
    }
  }
}
</script>

<style lang="scss" scoped>
.login-container {
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding: 60px 20px;

  .login-card {
    width: 100%;
    max-width: 420px;
    border-radius: 8px;

    .login-header {
      text-align: center;
      margin-bottom: 10px;

      h2 {
        margin: 0 0 8px;
        font-size: 22px;
        color: #303133;
      }

      p {
        margin: 0;
        color: #909399;
        font-size: 13px;
      }
    }

    .login-btn {
      width: 100%;
      border-radius: 20px;
    }

    .login-footer {
      text-align: center;
      margin-top: 6px;

      a {
        color: #909399;
        font-size: 13px;
        text-decoration: none;

        &:hover {
          color: #409EFF;
        }
      }
    }
  }
}
</style>
