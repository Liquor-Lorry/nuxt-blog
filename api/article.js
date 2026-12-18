import http from './http'

export default {
  // 获取分类列表
  getCategories() {
    return http.get('/api/categories');
  },
  // 获取文章列表
  getArticles(params = {}) {
    return http.get('/api/articles', { params });
  },

  // 获取分类文章
  getArticlesByCategory(categoryId, params) {
    return http.get(`/api/articles/category/${categoryId}`, { params })
  },

  // 获取单篇文章详情
  getArticleDetail(id) {
    return http.get(`/api/articles/detail/${id}`)
  },

  // 获取单篇文章
  getArticle(id) {
    return http.get(`/api/articles/${id}`)
  },

  // 发布文章
  createArticle(data) {
    return http.post('/api/articles', data)
  },

  // 上传图片
  uploadImage(file) {
    const formData = new FormData()
    formData.append('file', file)
    return http.post('/api/upload', formData)
  },

  // 更新文章
  updateArticle(id, data) {
    return http.put(`/api/articles/${id}`, data)
  },

  // 删除文章
  deleteArticle(id) {
    return http.delete(`/api/articles/${id}`)
  },

  // 保存草稿
  saveDraft(articleData) {
    return http.post('/api/articles/draft', articleData)
  }
}