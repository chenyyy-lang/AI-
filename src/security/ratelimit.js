const { logger } = require('../config');

class RateLimiter {
  constructor(limitPerMinute) {
    this.limitPerMinute = limitPerMinute;
    this.requests = new Map(); // sender -> { count, resetTime }
    logger.info(`速率限制器初始化: 每分钟 ${limitPerMinute} 次`);
  }

  // 检查是否可以处理请求
  check(sender) {
    const now = Date.now();
    const minuteMs = 60 * 1000;

    if (!this.requests.has(sender)) {
      this.requests.set(sender, {
        count: 0,
        resetTime: now + minuteMs
      });
    }

    const record = this.requests.get(sender);

    // 如果超过一分钟，重置计数
    if (now > record.resetTime) {
      record.count = 0;
      record.resetTime = now + minuteMs;
    }

    // 检查是否超过限制
    if (record.count >= this.limitPerMinute) {
      const remainingMs = record.resetTime - now;
      const remainingSeconds = Math.ceil(remainingMs / 1000);
      return {
        allowed: false,
        reason: `超过速率限制，请等待 ${remainingSeconds} 秒`,
        remainingSeconds
      };
    }

    // 允许请求，增加计数
    record.count++;
    return {
      allowed: true,
      reason: `允许请求，本分钟已使用 ${record.count}/${this.limitPerMinute}`,
      count: record.count
    };
  }

  // 获取发件人的剩余配额
  getRemainingQuota(sender) {
    const now = Date.now();
    const record = this.requests.get(sender);

    if (!record || now > record.resetTime) {
      return this.limitPerMinute;
    }

    return this.limitPerMinute - record.count;
  }

  // 清理过期记录
  cleanup() {
    const now = Date.now();
    let cleaned = 0;

    for (const [sender, record] of this.requests) {
      if (now > record.resetTime) {
        this.requests.delete(sender);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      logger.info(`清理了 ${cleaned} 个过期速率记录`);
    }
  }

  // 获取统计信息
  getStats() {
    const stats = [];
    for (const [sender, record] of this.requests) {
      stats.push({
        sender,
        count: record.count,
        resetTime: new Date(record.resetTime)
      });
    }
    return stats;
  }

  // 重置特定发件人的限制
  reset(sender) {
    if (this.requests.has(sender)) {
      this.requests.delete(sender);
      logger.info(`重置速率限制: ${sender}`);
    }
  }

  // 重置所有限制
  resetAll() {
    const count = this.requests.size;
    this.requests.clear();
    logger.info(`重置所有速率限制，共 ${count} 个`);
  }
}

module.exports = RateLimiter;