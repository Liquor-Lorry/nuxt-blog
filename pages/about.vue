<template>
  <div class="about-page">
    <div class="container about-layout">
      <!-- 左侧身份卡 -->
      <aside class="about-aside">
        <img class="avatar" :src="avatarImg" alt="Lorry 的头像" />
        <h1>Lorry</h1>
        <p class="role">前端开发工程师</p>
        <p class="loc">中国 · 长沙</p>

        <div class="about-links">
          <a :href="contact.github" target="_blank" rel="noopener">
            GitHub <svg class="icon"><use href="#i-ne" /></svg>
          </a>
          <a :href="contact.email">
            lorry9475@gmail.com <svg class="icon"><use href="#i-ne" /></svg>
          </a>
          <nuxt-link to="/articles">
            文章列表 <svg class="icon"><use href="#i-arrow" /></svg>
          </nuxt-link>
        </div>
      </aside>

      <!-- 右侧内容 -->
      <div class="about-main">
        <section class="about-section">
          <div class="num">01 / ABOUT</div>
          <h2>关于我</h2>
          <p class="lead">你好，我是 Lorry，一名前端开发工程师。</p>
          <p>
            日常主要用 Vue 2 / Vue 3 和 Element UI
            写业务系统，做过流程引擎、表单组件、电子签章这类偏重交互与状态的东西。喜欢把复杂的逻辑拆清楚，也喜欢研究一点让界面更舒服的细节。
          </p>
          <p>
            这个博客是我的私人笔记：把做过的项目、踩过的坑、想明白的事写下来，方便以后回头看，也希望能帮到偶尔路过的你。
          </p>
        </section>

        <section class="about-section">
          <div class="num">02 / SKILLS</div>
          <h2>技能栈</h2>
          <div class="skill-groups">
            <div
              v-for="group in skillGroups"
              :key="group.title"
              class="skill-group"
            >
              <h4>{{ group.title }}</h4>
              <div class="skill-tags">
                <span v-for="item in group.items" :key="item">{{ item }}</span>
              </div>
            </div>
          </div>
        </section>

        <section class="about-section">
          <div class="num">03 / THIS BLOG</div>
          <h2>这个博客</h2>
          <p>
            基于 Nuxt.js 2 构建，服务端渲染保证打开够快；文章数据存在本地 JSON
            文件里，简单、可迁移；后台可以写文章、存草稿、传图片，评论区支持楼中楼回复与点赞。
          </p>
          <p>
            这里没有算法推荐，也没有信息流，只有按时间排好的文章和几个分类。
          </p>
        </section>

        <section class="about-section">
          <div class="num">04 / CONTACT</div>
          <h2>联系我</h2>
          <p>技术交流、工作机会，或者只是想说一声你好，都可以通过下面的方式找到我。</p>
          <div class="about-contact">
            <a :href="contact.email">
              <svg class="icon"><use href="#i-mail" /></svg>lorry9475@gmail.com
            </a>
            <a :href="contact.github" target="_blank" rel="noopener">
              <svg class="icon"><use href="#i-ne" /></svg>github.com/Liquor-Lorry
            </a>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<script>
export default {
  name: 'About',
  data() {
    return {
      avatarImg: require('@/assets/images/avatar.jpg'),
      contact: {
        github: 'https://github.com/Liquor-Lorry',
        email: 'mailto:lorry9475@gmail.com',
      },
      skillGroups: [
        {
          title: '核心 / CORE',
          items: ['Vue 2 / Vue 3', 'JavaScript', 'ES6+', 'HTML5', 'CSS3 / SCSS'],
        },
        {
          title: '工程 / TOOLING',
          items: ['Element UI', 'Webpack', 'Vite', 'Git', 'Nginx'],
        },
        {
          title: '在学 / LEARNING',
          items: ['TypeScript', 'Node.js', 'Nuxt.js', 'Cursor / Trae'],
        },
      ],
    }
  },
  head() {
    return {
      title: '关于我',
      meta: [
        {
          hid: 'description',
          name: 'description',
          content: 'Lorry，前端开发工程师，这里是关于我和这个博客的介绍。',
        },
      ],
    }
  },
}
</script>