const { config, logger } = require('../config');

class SessionManager {
  constructor() {
    this.sessions = new Map();
    this.expireHours = config.session.expireHours;
    this.cleanupInterval = null;
    this.startCleanupTimer();
  }

  // 获取会话ID（使用原始邮件的Message-ID作为key）
  getSessionId(emailHeaders) {
    // 如果有References，尝试找到线程的根Message-ID
    if (emailHeaders.references) {
      const refs = emailHeaders.references.split(' ').filter(Boolean);
      if (refs.length > 0) {
        // 使用第一个Reference作为线程ID
        return refs[0];
      }
    }
    // 否则使用当前邮件的Message-ID
    return emailHeaders.messageId;
  }

  // 创建或获取会话
  getOrCreate(sessionId) {
    if (!this.sessions.has(sessionId)) {
      this.sessions.set(sessionId, {
        id: sessionId,
        messages: [],
        createdAt: new Date(),
        lastActivity: new Date()
      });
      logger.info(`创建新会话: ${sessionId}`);
    }

    const session = this.sessions.get(sessionId);
    session.lastActivity = new Date();
    return session;
  }

  // 添加消息到会话
  addMessage(sessionId, role, content) {
    const session = this.getOrCreate(sessionId);
    session.messages.push({
      role: role,
      content: content,
      timestamp: new Date()
    });
    session.lastActivity = new Date();

    logger.info(`会话 ${sessionId} 添加消息: ${role}`);
    return session;
  }

  // 获取会话历史
  getHistory(sessionId) {
    const session = this.sessions.get(sessionId);
    if (!session) return [];

    // 只返回role和content，不返回timestamp
    return session.messages.map(m => ({
      role: m.role,
      content: m.content
    }));
  }

  // 检查会话是否存在
  has(sessionId) {
    return this.sessions.has(sessionId);
  }

  // 删除会话
  delete(sessionId) {
    if (this.sessions.has(sessionId)) {
      this.sessions.delete(sessionId);
      logger.info(`删除会话: ${sessionId}`);
      return true;
    }
    return false;
  }

  // 清理过期会话
  cleanupExpired() {
    const now = new Date();
    const expireMs = this.expireHours * 60 * 60 * 1000;
    let cleaned = 0;

    for (const [id, session] of this.sessions) {
      const elapsed = now - session.lastActivity;
      if (elapsed > expireMs) {
        this.sessions.delete(id);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      logger.info(`清理了 ${cleaned} 个过期会话`);
    }
  }

  // 启动清理定时器
  startCleanupTimer() {
    // 每小时清理一次
    this.cleanupInterval = setInterval(() => {
      this.cleanupExpired();
    }, 60 * 60 * 1000);
    logger.info(`会话清理定时器启动，有效期: ${this.expireHours}小时`);
  }

  // 停止清理定时器
  stopCleanupTimer() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
      logger.info('会话清理定时器已停止');
    }
  }

  // 获取会话统计
  getStats() {
    return {
      total: this.sessions.size,
      expireHours: this.expireHours
    };
  }

  // 清空所有会话
  clearAll() {
    const count = this.sessions.size;
    this.sessions.clear();
    logger.info(`清空所有会话，共 ${count} 个`);
  }
}

module.exports = SessionManager;