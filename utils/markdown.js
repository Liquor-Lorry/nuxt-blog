// Markdown 渲染：markdown-it + highlight.js
// 输出带代码块头部（语言 + 复制按钮）与标题目录（toc）的 HTML
import MarkdownIt from 'markdown-it'
import hljs from 'highlight.js/lib/common'

const md = new MarkdownIt({
  html: true, // 允许文章内嵌原生 HTML
  linkify: true,
  breaks: false,
  typographer: false,
})

function highlightCode(code, lang) {
  const language = (lang || '').trim().toLowerCase().split(/\s+/)[0]
  try {
    if (language) {
      if (hljs.getLanguage(language)) {
        return hljs.highlight(code, { language, ignoreIllegals: true }).value
      }
      // 未识别的语言：原样转义，不猜语言，避免把普通文本染花
      return md.utils.escapeHtml(code)
    }
    return hljs.highlightAuto(code).value
  } catch (e) {
    return md.utils.escapeHtml(code)
  }
}

// 代码块：外包 pre.code-block，顶部加语言标签与复制按钮
md.renderer.rules.fence = function (tokens, idx) {
  const token = tokens[idx]
  const info = token.info ? md.utils.unescapeAll(token.info).trim() : ''
  const lang = info ? info.split(/\s+/g)[0] : ''
  const label = md.utils.escapeHtml(lang || 'text')
  const highlighted = highlightCode(token.content, lang)
  const langClass = lang ? ` language-${md.utils.escapeHtml(lang)}` : ''
  return (
    `<pre class="code-block"><div class="code-head"><span>${label}</span>` +
    `<button type="button" class="code-copy" data-copy>复制</button></div>` +
    `<code class="hljs${langClass}">${highlighted}</code></pre>\n`
  )
}

const defaultHeadingOpen =
  md.renderer.rules.heading_open ||
  function (tokens, idx, options, env, self) {
    return self.renderToken(tokens, idx, options)
  }

// 标题：为 h2 / h3 生成稳定 id，并写入 env.toc
md.renderer.rules.heading_open = function (tokens, idx, options, env, self) {
  const token = tokens[idx]
  const level = Number(String(token.tag || '').slice(1))
  if (level === 2 || level === 3) {
    const inline = tokens[idx + 1]
    const rawText = inline && inline.type === 'inline' ? inline.content : ''
    const text = rawText
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/[`*_~]/g, '')
      .trim()
    env.headingIndex = (env.headingIndex || 0) + 1
    const id = `sec-${env.headingIndex}`
    token.attrSet('id', id)
    if (Array.isArray(env.toc)) {
      env.toc.push({ id, text: text || `第 ${env.headingIndex} 节`, level })
    }
  }
  return defaultHeadingOpen(tokens, idx, options, env, self)
}

const defaultLinkOpen =
  md.renderer.rules.link_open ||
  function (tokens, idx, options, env, self) {
    return self.renderToken(tokens, idx, options)
  }

// 外链新窗口打开
md.renderer.rules.link_open = function (tokens, idx, options, env, self) {
  const href = tokens[idx].attrGet('href') || ''
  if (/^https?:\/\//i.test(href)) {
    tokens[idx].attrSet('target', '_blank')
    tokens[idx].attrSet('rel', 'noopener noreferrer')
  }
  return defaultLinkOpen(tokens, idx, options, env, self)
}

export function renderMarkdown(source) {
  const env = { toc: [] }
  const html = md.render(String(source || ''), env)
  return { html, toc: env.toc }
}

// 粗略估算阅读时长（分钟）：中文 400 字/分钟，英文 220 词/分钟
export function estimateReadingMinutes(source) {
  const text = String(source || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#>*_`~\-[\]()!]/g, ' ')
  const cjk = (text.match(/[\u4e00-\u9fa5]/g) || []).length
  const words = (text.replace(/[\u4e00-\u9fa5]/g, ' ').match(/[A-Za-z0-9]+/g) || [])
    .length
  return Math.max(1, Math.round(cjk / 400 + words / 220))
}