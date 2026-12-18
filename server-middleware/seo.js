const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const dbPath = path.resolve(__dirname, "../data/db.json");

function readDB() {
  try {
    return JSON.parse(fs.readFileSync(dbPath, "utf8"));
  } catch (e) {
    return { articles: [], categories: [] };
  }
}

// 根据请求推导站点根地址；生产环境可用 SITE_URL 显式指定
function getBaseUrl(req) {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  const host = req.get("host") || "localhost:3500";
  const protocol = req.get("x-forwarded-proto") || "http";
  return `${protocol}://${host}`;
}

function xmlEscape(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function urlEntry(loc, lastmod, changefreq, priority) {
  return [
    "  <url>",
    `    <loc>${xmlEscape(loc)}</loc>`,
    lastmod ? `    <lastmod>${lastmod}</lastmod>` : "",
    `    <changefreq>${changefreq}</changefreq>`,
    `    <priority>${priority}</priority>`,
    "  </url>",
  ]
    .filter(Boolean)
    .join("\n");
}

app.get("/sitemap.xml", (req, res) => {
  const base = getBaseUrl(req);
  const db = readDB();
  const now = new Date().toISOString().slice(0, 10);

  // 静态页面
  const entries = [
    urlEntry(`${base}/`, now, "daily", "1.0"),
    urlEntry(`${base}/articles`, now, "daily", "0.9"),
    urlEntry(`${base}/categories`, now, "weekly", "0.8"),
    urlEntry(`${base}/archives`, now, "weekly", "0.7"),
    urlEntry(`${base}/about`, "", "monthly", "0.5"),
  ];

  // 文章详情页
  (db.articles || []).forEach((article) => {
    const date = article.date
      ? new Date(article.date).toISOString().slice(0, 10)
      : now;
    entries.push(urlEntry(`${base}/article/detail/${article.id}`, date, "weekly", "0.8"));
  });

  // 分类页
  (db.categories || []).forEach((cat) => {
    const value = cat.value || cat.id;
    if (value) {
      entries.push(urlEntry(`${base}/article/category/${value}`, now, "weekly", "0.6"));
    }
  });

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join("\n")}
</urlset>`;

  res.type("application/xml");
  res.send(xml);
});

app.get("/robots.txt", (req, res) => {
  const base = getBaseUrl(req);
  const body = `User-agent: *
Allow: /

Sitemap: ${base}/sitemap.xml
`;
  res.type("text/plain");
  res.send(body);
});

module.exports = app;
