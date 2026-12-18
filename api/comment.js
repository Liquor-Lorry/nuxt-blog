import http from './http'

export default {
  // 获取文章评论
  getCommentsByArticle(articleId) {
    return http.get(`/api/comments/article/${articleId}`)
  },

  // 创建评论
  createComment(data) {
    return http.post('/api/comments', data)
  },

  // 评论点赞
  likeComment(commentId) {
    return http.post(`/api/comments/${commentId}/like`)
  },

  // 回复评论
  replyToComment(data) {
    return http.post('/api/comments/reply', data)
  }
}