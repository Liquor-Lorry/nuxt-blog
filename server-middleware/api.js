const express = require("express");
const fs = require("fs");
const path = require("path");
const multer = require("multer");
const {
  hashPassword,
  verifyPassword,
  signToken,
  requireAuth,
  getUserFromRequest,
} = require("./auth");
const app = express();
const router = express.Router();
// 配置文件上传
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadDir = path.join(__dirname, "../static/uploads");
    // 确保目录存在
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const filename = Date.now() + ext;
    cb(null, filename);
  },
});

const upload = multer({ storage: storage });

// 创建数据目录和文件
const dataDir = path.resolve(__dirname, "../data");
const dbPath = path.resolve(dataDir, "db.json");

// 本地日期 YYYY-MM-DD（避免 toLocaleDateString 在不同 locale 下产出 2026/12/18 斜杠格式）
function formatLocalDate(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
function getDb() {
  const dbPath = require.resolve("../data/db.json");
  delete require.cache[dbPath];
  return require(dbPath);
}
// const db = getDb(); // 移除缓存数据引用

// 确保数据目录存在
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true, mode: 0o755 });
}

// 初始化默认数据
const defaultData = {
  articles: [
    {
      id: "1",
      title: "Nuxt.js博客系统搭建",
      content:
        "# 欢迎使用Nuxt.js博客系统\n\n这是一篇示例文章，使用Markdown格式编写。",
      date: "2023-11-01",
      views: 123,
      category: "技术",
      tags: ["Nuxt.js", "Vue"],
      prevId: null,
      nextId: "2",
    },
    {
      id: "2",
      title: "JSON文件数据库使用指南",
      content:
        "# JSON文件数据库\n\n直接使用JSON文件存储数据，适合小型项目和演示环境。",
      date: "2023-11-02",
      views: 98,
      category: "技术",
      tags: ["数据库", "JavaScript"],
      prevId: "1",
      nextId: null,
    },
  ],
  comments: [
    {
      id: "1",
      articleId: "1",
      author: "访客",
      avatar: "/images/avatar.jpg",
      content: "这篇文章很有帮助！",
      date: "2023-11-01 14:30",
      likes: 5,
      replies: [],
    },
  ],
  categories: [
    {
      id: "1",
      name: "技术",
      description: "技术相关文章",
    },
    {
      id: "2",
      name: "生活",
      description: "生活随笔",
    },
  ],
  tags: [
    {
      id: "1",
      name: "Nuxt.js",
      count: 1,
    },
    {
      id: "2",
      name: "Vue",
      count: 1,
    },
    {
      id: "3",
      name: "数据库",
      count: 1,
    },
    {
      id: "4",
      name: "JavaScript",
      count: 1,
    },
  ],
};

// 读取数据库
function readDB() {
  if (!fs.existsSync(dbPath)) {
    try {
      fs.writeFileSync(dbPath, JSON.stringify(defaultData, null, 2), "utf8");
      return defaultData;
    } catch (writeError) {
      // 返回内存中的默认数据，即使无法写入文件
      return defaultData;
    }
  }
  try {
    const data = fs.readFileSync(dbPath, "utf8");
    const parsedData = JSON.parse(data);
    // 深度验证数据库结构
    if (!parsedData || typeof parsedData !== "object") {
      throw new Error("数据库结构无效，不是有效的JSON对象");
    }
    // 确保所有必要数组存在且为数组类型
    parsedData.articles = Array.isArray(parsedData.articles)
      ? parsedData.articles
      : [];
    parsedData.comments = Array.isArray(parsedData.comments)
      ? parsedData.comments
      : [];
    parsedData.categories = Array.isArray(parsedData.categories)
      ? parsedData.categories
      : [];
    parsedData.tags = Array.isArray(parsedData.tags) ? parsedData.tags : [];

    return parsedData;
  } catch (error) {
    // 尝试删除损坏的数据库文件
    try {
      if (fs.existsSync(dbPath)) {
        fs.unlinkSync(dbPath);
      }
    } catch (deleteError) {
      // 删除失败，继续处理
    }
    // 创建全新的默认数据库
    try {
      fs.writeFileSync(dbPath, JSON.stringify(defaultData, null, 2), "utf8");
      return defaultData;
    } catch (writeError) {
      // 返回内存中的默认数据作为最后的 fallback
      return JSON.parse(JSON.stringify(defaultData)); // 深拷贝默认数据
    }
  }
}

// 写入数据库
function writeDB(data) {
  try {
    fs.writeFileSync(dbPath, JSON.stringify(data, null, 2), "utf8");
  } catch (error) {
    throw error; // 重新抛出以在路由处理中捕获
  }
}

// 确保存在管理员账号（首次启动时写入 db.users，密码以 scrypt 哈希存储）
// 支持通过环境变量 ADMIN_USERNAME/ADMIN_PASSWORD 指定或重置管理员密码
function ensureAdminUser() {
  const db = readDB();
  if (!Array.isArray(db.users)) db.users = [];
  const envUsername = process.env.ADMIN_USERNAME || "admin";
  const envPassword = process.env.ADMIN_PASSWORD;

  if (envPassword) {
    // 显式指定了环境变量密码：不存在则创建，存在但密码不匹配则重置（改密后重启即生效）
    const existing = db.users.find((u) => u.username === envUsername);
    if (!existing) {
      const { salt, hash } = hashPassword(envPassword);
      db.users.push({
        id: String(Date.now()),
        username: envUsername,
        salt,
        passwordHash: hash,
        createdAt: new Date().toISOString(),
      });
      writeDB(db);
      console.log(`[auth] 已按环境变量创建管理员账号: ${envUsername}`);
    } else if (!verifyPassword(envPassword, existing.salt, existing.passwordHash)) {
      const { salt, hash } = hashPassword(envPassword);
      existing.salt = salt;
      existing.passwordHash = hash;
      writeDB(db);
      console.log(`[auth] 已按环境变量重置管理员密码: ${envUsername}`);
    }
    return db.users;
  }

  if (db.users.length === 0) {
    const password = "admin123456";
    const { salt, hash } = hashPassword(password);
    db.users.push({
      id: String(Date.now()),
      username: envUsername,
      salt,
      passwordHash: hash,
      createdAt: new Date().toISOString(),
    });
    writeDB(db);
    console.log(
      `[auth] 已创建默认管理员账号: ${envUsername}（默认密码 admin123456，请尽快修改）`
    );
  }
  return db.users;
}

// 启动时确保有管理员账号
ensureAdminUser();

// 解析JSON请求体
app.use(express.json());

// 保存草稿API
router.post("/articles/draft", requireAuth, (req, res) => {
  try {
    const db = readDB();
    const articleData = req.body;

    // 生成或更新草稿
    if (articleData.id) {
      const index = db.articles.findIndex((a) => a.id === articleData.id);
      if (index !== -1) {
        db.articles[index] = {
          ...db.articles[index],
          ...articleData,
          status: "draft",
        };
      } else {
        return res.status(404).json({ code: "error", message: "文章不存在" });
      }
    } else {
      const newId = Date.now().toString();
      articleData.id = newId;
      articleData.date = formatLocalDate();
      articleData.status = "draft";
      articleData.category = "未分类";
      articleData.views = 0;
      db.articles.push(articleData);
    }

    fs.writeFile(dbPath, JSON.stringify(db, null, 2), "utf8", (err) => {
      if (err) {
        console.error("Error writing to database:", err);
        return res
          .status(500)
          .json({ code: "error", message: "Failed to save article" });
      }
      res
        .status(200)
        .json({ code: "success", message: "Article saved successfully" });
    });
  } catch (error) {
    console.error("保存草稿失败:", error);
    res.status(500).json({ code: "error", message: "保存草稿失败" });
  }
});

// 更新文章状态API - 用于发布功能
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
router.use(express.json());

// ==================== 鉴权接口 ====================
// 登录：校验用户名密码，签发 Bearer Token
router.post("/auth/login", (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) {
      return res.status(400).json({
        code: "error",
        message: "请输入用户名和密码",
      });
    }
    const users = ensureAdminUser();
    const user = users.find((u) => u.username === String(username).trim());
    if (!user || !verifyPassword(password, user.salt, user.passwordHash)) {
      return res.status(401).json({
        code: "error",
        message: "用户名或密码错误",
      });
    }
    const token = signToken({
      sub: user.id,
      username: user.username,
    });
    res.json({
      code: "success",
      message: "登录成功",
      data: {
        token,
        username: user.username,
        expiresIn: 7 * 24 * 60 * 60 * 1000,
      },
    });
  } catch (error) {
    res.status(500).json({
      code: "error",
      message: "登录失败: " + error.message,
    });
  }
});

// 当前登录用户信息（校验 token 是否有效）
router.get("/auth/me", requireAuth, (req, res) => {
  res.json({
    code: "success",
    data: {
      id: req.user.sub,
      username: req.user.username,
    },
  });
});

// 获取所有分类
router.get("/api/categories", (req, res) => {
  try {
    const db = getDb();
    const categoriesMap = {};

    // 统计每个分类的文章数量
    db.articles.forEach((article) => {
      const categoryName = article.category || "未分类";
      if (!categoriesMap[categoryName]) {
        categoriesMap[categoryName] = {
          categoriesName: categoryName,
          count: 0,
          type: "", // 可以根据需要添加默认类型
        };
      }
      categoriesMap[categoryName].count++;
    });

    // 转换为数组并返回
    const categories = Object.values(categoriesMap);
    res.json({
      code: "success",
      data: categories,
    });
  } catch (error) {
    res.status(500).json({
      code: "error",
      message: "获取分类失败",
    });
  }
});

// 获取文章列表
router.get("/articles", (req, res) => {
  try {
    const db = readDB();
    const articles = db.articles || [];
    const query = req.query || {
      search: "",
      category: "",
      sort: "newest",
    };
    const page = Math.max(1, parseInt(query.page) || 1);
    const pageSize = Math.max(1, parseInt(query.pageSize) || 10);
    try {
      const searchQuery = query.search || "";
      const category = query.category || "";
      const sortBy = query.sort || "newest";
      let total = 0; // 初始化total变量为0，避免未定义错误
      // 深拷贝原始数据避免污染
      let filtered = [...articles];

      // 搜索过滤
      if (searchQuery) {
        const lowerSearchQuery = searchQuery.toLowerCase();
        filtered = filtered.filter(
          (article) =>
            (article.title?.toLowerCase() || "").includes(lowerSearchQuery) ||
            (article.summary?.toLowerCase() || "").includes(lowerSearchQuery)
        );
      }

      // 分类过滤
      if (category) {
        filtered = filtered.filter((article) => article.category === category);
      }

      // 精选（推荐）过滤：前端首页传 featured=true
      if (query.featured === "true" || query.featured === true) {
        filtered = filtered.filter((article) => article.featured === true);
      }

      // 排序逻辑（views 作为 popular 的别名，兼容首页热门文章调用）
      if (sortBy === "newest") {
        filtered.sort((a, b) => new Date(b.date) - new Date(a.date));
      } else if (sortBy === "popular" || sortBy === "views") {
        filtered.sort((a, b) => (b.views || 0) - (a.views || 0));
      }

      // 分页处理
      total = filtered.length;
      const startIndex = (page - 1) * pageSize;
      const paginatedArticles = filtered.slice(
        startIndex,
        startIndex + pageSize
      );

      res.setHeader(
        "Cache-Control",
        "no-store, no-cache, must-revalidate, private"
      );
      res.json({
        code: "success",
        message: "获取成功",
        data: {
          articles: paginatedArticles.map((item) => ({
            id: item.id,
            title: item.title,
            summary: item.summary,
            date: item.date,
            views: item.views || 0,
            category: item.category,
            categoryName: item.categoryName,
            tags: item.tags || [],
            cover: item.cover,
          })),
          total,
          page,
          pageSize,
        },
      });
    } catch (processingError) {
      // 发生错误时使用原始文章列表
      total = articles.length;
      const startIndex = (page - 1) * pageSize;
      const paginatedArticles = articles.slice(
        startIndex,
        startIndex + pageSize
      );

      res.json({
        code: "error",
        message: "获取文章列表失败",
        data: {
          articles: paginatedArticles,
          total,
          page,
          pageSize,
        },
      });
    }
  } catch (error) {
    res.statusCode = 500;
    res.json({
      code: "error",
      message: "获取文章列表失败",
      error: error.message,
    });
  }
});

// 创建文章
router.post("/articles", requireAuth, (req, res) => {
  req.body.status = "published";
  const data = readDB();
  const category = data.categories.find(
    (cat) => cat.value === req.body.category
  );
  const categoryName = category ? category.label : "未分类";
  
  // 获取所有已发布的文章，按日期排序
  const publishedArticles = data.articles
    .filter(article => article.status !== "draft")
    .sort((a, b) => {
      // 尝试将日期转换为时间戳进行比较
      const dateA = new Date(a.date).getTime();
      const dateB = new Date(b.date).getTime();
      // 如果日期无效，则使用ID比较（ID通常是时间戳）
      return isNaN(dateA) || isNaN(dateB) 
        ? String(b.id).localeCompare(String(a.id))
        : dateB - dateA; // 降序排列，最新的文章在前
    });
  
  // 获取最新的文章作为新文章的前一篇
  const latestArticle = publishedArticles.length > 0 ? publishedArticles[0] : null;
  
  const newArticle = {
    id: Date.now().toString(),
    title: req.body.title,
    content: req.body.content,
    date: formatLocalDate(),
    views: 0,
    category: req.body.category,
    categoryName: categoryName,
    tags: req.body.tags || [],
    summary: req.body.summary || "",
    cover: req.body.cover || "",
    prevId: latestArticle ? latestArticle.id : null,
    nextId: null
  };
  
  // 如果有最新文章，更新它的nextId指向新文章
  if (latestArticle) {
    const latestArticleIndex = data.articles.findIndex(a => a.id === latestArticle.id);
    if (latestArticleIndex !== -1) {
      data.articles[latestArticleIndex].nextId = newArticle.id;
    }
  }
  
  data.articles.push(newArticle);
  writeDB(data);
  res.json({
    code: "success",
    message: "文章创建成功",
    data: newArticle,
  });
});

// 更新文章
router.put("/articles/:id", requireAuth, (req, res) => {
  const data = readDB();
  const articleIndex = data.articles.findIndex((a) => a.id === req.params.id);
  if (articleIndex === -1) {
    res.statusCode = 404;
    return res.json({
      code: "error",
      message: "文章不存在",
    });
  }
  
  // 获取原文章数据，确保保留prevId和nextId
  const originalArticle = data.articles[articleIndex];
  const category = data.categories.find(
    (cat) => cat.value === req.body.category
  );
  const categoryName = category ? category.label : "未分类";
  
  // 更新文章，保留原有的ID、阅读量、日期、prevId和nextId
  data.articles[articleIndex] = {
    ...originalArticle,
    title: req.body.title,
    content: req.body.content,
    category: req.body.category,
    categoryName: categoryName,
    tags: req.body.tags || [],
    summary: req.body.summary || "",
    cover: req.body.cover || "",
    // 确保保留这些字段
    id: originalArticle.id,
    date: originalArticle.date,
    views: originalArticle.views,
    prevId: originalArticle.prevId,
    nextId: originalArticle.nextId
  };
  
  writeDB(data);
  res.json({
    code: "success",
    message: "文章更新成功",
    data: data.articles[articleIndex]
  });
});

// 删除文章
router.delete("/articles/:id", requireAuth, (req, res) => {
  const data = readDB();
  const articleId = req.params.id;
  const articleIndex = data.articles.findIndex((a) => a.id === articleId);
  
  if (articleIndex === -1) {
    res.statusCode = 404;
    return res.json({
      code: "error",
      message: "文章不存在",
    });
  }
  
  // 获取要删除的文章
  const articleToDelete = data.articles[articleIndex];
  
  // 查找并更新前后文章的链接
  const prevArticleId = articleToDelete.prevId;
  const nextArticleId = articleToDelete.nextId;
  
  // 如果有前一篇文章，更新它的nextId指向下一篇
  if (prevArticleId) {
    const prevArticleIndex = data.articles.findIndex(a => a.id === prevArticleId);
    if (prevArticleIndex !== -1) {
      data.articles[prevArticleIndex].nextId = nextArticleId;
    }
  }
  
  // 如果有下一篇文章，更新它的prevId指向上一篇
  if (nextArticleId) {
    const nextArticleIndex = data.articles.findIndex(a => a.id === nextArticleId);
    if (nextArticleIndex !== -1) {
      data.articles[nextArticleIndex].prevId = prevArticleId;
    }
  }
  
  // 删除文章
  data.articles.splice(articleIndex, 1);
  
  // 同时删除该文章的所有评论
  data.comments = data.comments.filter((c) => c.articleId !== articleId);
  
  writeDB(data);
  res.json({
    code: "success",
    message: "文章删除成功",
  });
});

// 获取文章详情（并增加阅读量）
router.get("/articles/detail/:id", async (req, res) => {
  try {
    const db = readDB();
    const articleId = req.params.id;
    // 修复ID类型不匹配问题，将ID统一转换为字符串比较
    // 安全访问articles数组，防止undefined错误
    const articles = Array.isArray(db.articles) ? db.articles : [];
    const article = articles.find((a) => String(a.id) === String(articleId));

    if (!article) {
      res.statusCode = 404;
      return res.json({
        code: "error",
        message: "文章不存在",
        data: null,
      });
    }

    // 增加阅读量
    article.views = (article.views || 0) + 1;
    try {
      writeDB(db);
    } catch (writeError) {
      // 阅读量更新失败，继续返回文章详情
    }

    // 显式构建安全的响应对象，仅包含必要字段
    let safeArticle;
    try {
      // 获取前后文章的完整信息
      const prevArticle = article.prevId ? articles.find(a => String(a.id) === String(article.prevId)) : null;
      const nextArticle = article.nextId ? articles.find(a => String(a.id) === String(article.nextId)) : null;
      
      safeArticle = {
        id: article.id,
        title: article.title,
        content: article.content,
        date: article.date,
        views: article.views,
        category: article.category,
        categoryName: article.categoryName,
        tags: article.tags,
        summary: article.summary || "",
        cover: article.cover || "",
        prev: prevArticle ? {
          id: prevArticle.id,
          title: prevArticle.title
        } : null,
        next: nextArticle ? {
          id: nextArticle.id,
          title: nextArticle.title
        } : null,
      };
    } catch (constructionError) {
        throw new Error(`构建文章响应对象时出错: ${constructionError.message}`);
      }

    try {
      res.json({
        code: "success",
        message: "获取文章详情成功",
        data: safeArticle,
      });
    } catch (jsonError) {
      res.statusCode = 500;
      res.json({
        code: "error",
        message: "文章数据序列化失败",
        error: jsonError.message,
        data: null,
      });
    }
  } catch (error) {
    res.statusCode = 500;
    res.json({
      code: "error",
      message: "服务器错误，获取文章详情失败",
      error: error.message,
      data: null,
    });
  }
});

// 按分类获取文章列表（前端 article/category/index.vue 使用）
router.get("/articles/category/:categoryId", (req, res) => {
  try {
    const db = readDB();
    const categoryId = req.params.categoryId;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const pageSize = Math.max(1, parseInt(req.query.pageSize) || 10);
    const articles = Array.isArray(db.articles) ? db.articles : [];

    // 兼容 value(frontend) 与中文分类名两种匹配方式；按日期倒序（最新在前）
    const matched = articles
      .filter(
        (a) =>
          String(a.category) === String(categoryId) ||
          String(a.categoryName) === String(categoryId)
      )
      .sort((a, b) => {
        const ta = a.date ? new Date(String(a.date).replace(/[-/.]/g, "/")).getTime() || 0 : 0;
        const tb = b.date ? new Date(String(b.date).replace(/[-/.]/g, "/")).getTime() || 0 : 0;
        return tb - ta;
      });

    // 找出分类展示名
    const catDef = (db.categories || []).find((c) => c.value === categoryId);
    const categoryName =
      (matched.length && matched[0].categoryName) ||
      (catDef && catDef.label) ||
      categoryId;

    const total = matched.length;
    const startIndex = (page - 1) * pageSize;
    const paginated = matched.slice(startIndex, startIndex + pageSize);

    res.json({
      code: "success",
      message: "获取分类文章成功",
      data: {
        articles: paginated.map((item) => ({
          id: item.id,
          title: item.title,
          summary: item.summary || "",
          date: item.date,
          views: item.views || 0,
          category: item.category,
          categoryName: item.categoryName,
          tags: item.tags || [],
          cover: item.cover,
        })),
        total,
        page,
        pageSize,
        categoryName,
      },
    });
  } catch (error) {
    res.statusCode = 500;
    res.json({ code: "error", message: "获取分类文章失败", error: error.message });
  }
});

// 获取文章评论
router.get("/comments/article/:articleId", (req, res) => {
  try {
    const data = readDB();
    const comments = data.comments.filter(
      (comment) => comment.articleId === req.params.articleId
    );
    res.json({
      code: "success",
      message: "获取评论列表成功",
      data: comments,
    });
  } catch (error) {
    res.statusCode = 500;
    res.json({
      code: "error",
      message: "获取评论列表失败",
      error: error.message,
    });
  }
});

// 回复评论（全项目唯一注册点）
router.post("/comments/reply", (req, res) => {
  try {
    const db = readDB();
    const { targetId, parentReplyId, content, author, avatar } = req.body;

    if (!content || !String(content).trim()) {
      return res.status(400).json({ code: "error", message: "回复内容不能为空" });
    }

    // 递归查找目标评论并挂载回复，命中时返回新建的 reply 对象
    const searchId = parentReplyId || targetId;
    const findCommentAndAddReply = (comments) => {
      for (const comment of comments) {
        if (String(comment.id) === String(searchId)) {
          const newReply = {
            id: Date.now().toString(),
            author: author || "访客",
            avatar:
              avatar ||
              "https://cube.elemecdn.com/0/88/03b0d39583f48206768a7534e55bcpng.png",
            content,
            date: new Date().toLocaleString(),
            likes: 0,
            replies: [],
          };
          comment.replies = comment.replies || [];
          comment.replies.push(newReply);
          return newReply;
        }
        if (comment.replies && comment.replies.length > 0) {
          const found = findCommentAndAddReply(comment.replies);
          if (found) return found;
        }
      }
      return null;
    };

    const newReply = findCommentAndAddReply(db.comments || []);
    if (!newReply) {
      return res.status(404).json({
        code: "error",
        message: "未找到目标评论",
      });
    }

    writeDB(db);
    res.json({
      code: "success",
      message: "回复成功",
      data: { reply: newReply },
    });
  } catch (error) {
    res.status(500).json({
      code: "error",
      message: "回复失败: " + error.message,
    });
  }
});

// 创建评论
router.post("/comments", (req, res) => {
  try {
    const data = readDB();
    const newComment = {
      id: Date.now().toString(),
      articleId: req.body.articleId,
      author: req.body.author || "访客",
      avatar:
        req.body.avatar ||
        "https://cube.elemecdn.com/0/88/03b0d39583f48206768a7534e55bcpng.png",
      content: req.body.content,
      date: new Date().toLocaleString(),
      likes: 0,
      replies: [],
    };
    data.comments.push(newComment);
    writeDB(data);
    res.json({
      code: "success",
      message: "评论创建成功",
      data: newComment,
    });
  } catch (error) {
    res.statusCode = 500;
    res.json({
      code: "error",
      message: "添加评论失败",
      error: error.message,
    });
  }
});

// 获取所有标签
router.get("/tags", (req, res) => {
  const data = readDB();
  const tags = data.tags || [];
  res.json({
    code: "success",
    data: tags,
  });
});

// 创建标签
router.post("/tags", requireAuth, (req, res) => {
  const data = readDB();
  const newTag = {
    id: Date.now().toString(),
    name: req.body.name,
    count: 0,
  };
  data.tags.push(newTag);
  writeDB(data);
  res.json({
    code: "success",
    message: "标签创建成功",
    data: newTag,
  });
});

// 更新标签
router.put("/tags/:id", requireAuth, (req, res) => {
  const data = readDB();
  const tagIndex = data.tags.findIndex((t) => t.id === req.params.id);
  if (tagIndex === -1) {
    res.statusCode = 404;
    return res.json({
      code: "error",
      message: "标签不存在",
    });
  }
  data.tags[tagIndex].name = req.body.name;
  writeDB(data);
  res.json({
    code: "success",
    message: "标签更新成功",
  });
});

// 删除标签
router.delete("/tags/:id", requireAuth, (req, res) => {
  const data = readDB();
  const tagIndex = data.tags.findIndex((t) => t.id === req.params.id);
  if (tagIndex === -1) {
    res.statusCode = 404;
    return res.json({
      code: "error",
      message: "标签不存在",
    });
  }
  // 从所有文章中移除该标签
  data.articles.forEach((article) => {
    article.tags = article.tags.filter(
      (tagName) => tagName !== data.tags[tagIndex].name
    );
  });
  data.tags.splice(tagIndex, 1);
  writeDB(data);
  res.json({
    code: "success",
    message: "标签删除成功",
  });
});

// 获取分类列表（带文章数量统计）
router.get("/categories", (req, res) => {
  try {
    const data = readDB();
    const articles = data.articles || [];
    const categories = data.categories || [];

    // 分类名称映射表
    const categoryMap = {
      frontend: {
        id: "1",
        value: "frontend",
        label: "前端开发",
        type: "success",
      },
      backend: { id: "2", value: "backend", label: "后端技术", type: "danger" },
      life: { id: "3", value: "life", label: "生活随笔", type: "primary" },
      tools: { id: "4", value: "tools", label: "工具使用", type: "warning" },
      experience: {
        id: "5",
        value: "experience",
        label: "心得体会",
        type: "primary",
      },
      others: { id: "6", value: "others", label: "其他", type: "info" },
    };

    // 统计每个分类的文章数量
    const categoryCounts = {};
    articles.forEach((article) => {
      const category = article.category || "";
      categoryCounts[category] = (categoryCounts[category] || 0) + 1;
    });

    // 转换分类格式并添加数量
    const formattedCategories = categories.map((category) => {
      const mappedCategory = categoryMap[category.value] || {
        value: category.value.toLowerCase().replace(/\s+/g, "-"),
        label: category.label,
        type: category.type,
      };
      return {
        ...mappedCategory,
        count: categoryCounts[category.value] || 0,
      };
    });

    res.json({
      code: "success",
      data: formattedCategories,
    });
  } catch (error) {
    res.status(500).json({
      code: "error",
      message: "获取分类列表失败",
    });
  }
});

// 创建分类
router.post("/categories", requireAuth, (req, res) => {
  const data = readDB();
  const newCategory = {
    id: Date.now().toString(),
    name: req.body.name,
    description: req.body.description || "",
  };
  if (!data.categories) data.categories = [];
  data.categories.push(newCategory);
  writeDB(data);
  res.json({
    code: "success",
    message: "分类创建成功",
    data: newCategory,
  });
});

// 更新分类
router.put("/categories/:id", requireAuth, (req, res) => {
  const data = readDB();
  const categoryIndex = data.categories.findIndex(
    (c) => c.id === req.params.id
  );
  if (categoryIndex === -1) {
    res.statusCode = 404;
    return res.json({
      code: "error",
      message: "分类不存在",
    });
  }
  data.categories[categoryIndex] = {
    ...data.categories[categoryIndex],
    name: req.body.name,
    description: req.body.description,
  };
  writeDB(data);
  res.json({
    code: "success",
    message: "分类更新成功",
  });
});

// 删除分类
router.delete("/categories/:id", requireAuth, (req, res) => {
  const data = readDB();
  const categoryIndex = data.categories.findIndex(
    (c) => c.id === req.params.id
  );
  if (categoryIndex === -1) {
    res.statusCode = 404;
    return res.json({
      code: "error",
      message: "分类不存在",
    });
  }
  data.categories.splice(categoryIndex, 1);
  writeDB(data);
  res.json({
    code: "success",
    message: "分类删除成功",
  });
});

// 文件上传
router.post("/upload", requireAuth, upload.single("file"), (req, res) => {
  const fullUrl = `${req.protocol}://${req.get("host")}/uploads/${
    req.file.filename
  }`;
  res.json({
    code: "success",
    data: {
      url: fullUrl,
    },
  });
});

// 评论点赞
const findComment = (comments, targetId) => {
  for (const comment of comments) {
    if (comment.id === targetId) return comment;
    if (comment.replies?.length) {
      const found = findComment(comment.replies, targetId);
      if (found) return found;
    }
  }
};

router.post("/comments/:id/like", (req, res) => {
  try {
    const db = readDB();
    const target = findComment(db.comments, req.params.id);

    if (!target) {
      return res.status(404).json({ code: "error", message: "评论/回复不存在" });
    }

    target.likes = (target.likes || 0) + 1;
    writeDB(db);
    res.json({ code: "success", message: "点赞成功", data: { likes: target.likes } });
  } catch (error) {
    res.status(500).json({ code: "error", message: "点赞失败", error: error.message });
  }
});

// 错误处理中间件
router.use((err, req, res, next) => {
  // 已移除遗留的 debugger 断点
  console.error(
    "API Error:",
    new Date().toISOString(),
    "URL:",
    req.url,
    "Error:",
    err
  );
  res.statusCode = err.statusCode || 500;
  res.json({
    code: "error",
    message: err.message || "服务器内部错误",
    stack: process.env.NODE_ENV === "development" ? err.stack : undefined,
    timestamp: new Date().toISOString(),
    path: req.path,
  });
});
app.use(router);
module.exports = app;
