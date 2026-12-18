// 分类展示元信息与日期小工具（纯函数，SSR / 客户端通用）

export const CATEGORY_META = {
  frontend: {
    label: '前端开发',
    en: 'Frontend',
    desc: 'Vue、组件、CSS 动画与日常开发里的小技巧。',
  },
  backend: {
    label: '后端技术',
    en: 'Backend',
    desc: 'Node、数据库与服务端相关，等有了内容再慢慢填上。',
  },
  life: {
    label: '生活随笔',
    en: 'Life',
    desc: '工作之外的一些记录，慢一点，也真一点。',
  },
  tools: {
    label: '工具使用',
    en: 'Tools',
    desc: '编辑器、效率工具与配置备份。',
  },
  experience: {
    label: '心得体会',
    en: 'Experience',
    desc: '踩坑之后的复盘，和一些不那么技术的思考。',
  },
  others: {
    label: '其他',
    en: 'Others',
    desc: '还没来得及归类的碎碎念和试验。',
  },
}

// 把 value（frontend）或中文名（前端开发）统一解析成内置 key
export function resolveCategoryKey(value) {
  if (!value) return ''
  if (CATEGORY_META[value]) return value
  return (
    Object.keys(CATEGORY_META).find(
      (key) => CATEGORY_META[key].label === value
    ) || ''
  )
}

export function getCategoryMeta(value) {
  const key = resolveCategoryKey(value)
  if (key) return CATEGORY_META[key]
  return {
    label: value || '未分类',
    en: 'Others',
    desc: '还没来得及归类的碎碎念和试验。',
  }
}

// 分类色点修饰类：<i class="cat-dot" :class="categoryTone(value)"></i>
export function categoryTone(value) {
  const key = resolveCategoryKey(value)
  return key ? `cat-dot--${key}` : 'cat-dot--others'
}

// 分类中文名：优先使用内置映射，其次回退到文章自带的 categoryName
export function categoryLabel(value, fallback) {
  const key = resolveCategoryKey(value)
  if (key) return CATEGORY_META[key].label
  return fallback || value || '未分类'
}

// 兼容解析多种日期格式（YYYY-MM-DD、YYYY/M/D、YYYY.M.D 及带时间）
export function parseDate(value) {
  if (!value) return null
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value
  const m = String(value).match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/)
  if (!m) return null
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return isNaN(d.getTime()) ? null : d
}

const pad = (n) => (n < 10 ? `0${n}` : `${n}`)

// 拆成 { year, monthDay }：用于列表行的日期列
export function dateParts(value) {
  const d = parseDate(value)
  if (!d) {
    const raw = String(value || '')
    return { year: '', monthDay: raw.slice(0, 10) || '—' }
  }
  return {
    year: String(d.getFullYear()),
    monthDay: `${pad(d.getMonth() + 1)}.${pad(d.getDate())}`,
  }
}

// MM-DD：用于归档 / 分类卡片里的紧凑日期
export function shortDate(value) {
  const d = parseDate(value)
  if (!d) return String(value || '')
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function fullDate(value) {
  const d = parseDate(value)
  if (!d) return String(value || '')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// 统一日期时间显示为 YYYY-MM-DD HH:mm
// 兼容历史数据里的多种写法：2023-11-01 14:30、2025/7/24 上午9:46:02、ISO 字符串等
export function formatDateTime(value) {
  if (!value) return ''
  const str = String(value).trim()
  const dm = str.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/)
  if (!dm) return str
  const datePart = `${dm[1]}-${pad(Number(dm[2]))}-${pad(Number(dm[3]))}`
  const tm = str.match(/(上午|下午|中午|晚上|凌晨|早上)?\s*(\d{1,2}):(\d{2})/)
  if (!tm) return datePart
  let h = Number(tm[2])
  const min = Number(tm[3])
  const ap = tm[1]
  if ((ap === '下午' || ap === '晚上') && h < 12) h += 12
  if (ap === '中午' && h < 11) h += 12
  if ((ap === '上午' || ap === '凌晨' || ap === '早上') && h === 12) h = 0
  return `${datePart} ${pad(h)}:${pad(min)}`
}