const { logger } = require('../config');

class WhitelistValidator {
  constructor(allowedSenders) {
    this.allowedSenders = allowedSenders;
    logger.info(`白名单初始化: ${allowedSenders ? allowedSenders.join(', ') : '允许全部'}`);
  }

  // 验证发件人是否在白名单中
  validate(sender) {
    // 如果未配置白名单或配置为*，允许全部
    if (!this.allowedSenders) {
      return { valid: true, reason: '未配置白名单，允许全部发件人' };
    }

    const senderLower = sender.toLowerCase();

    for (const allowed of this.allowedSenders) {
      // 支持完整邮箱匹配
      if (allowed === senderLower) {
        return { valid: true, reason: `邮箱匹配: ${allowed}` };
      }

      // 支持域名匹配（如 @example.com）
      if (allowed.startsWith('@') && senderLower.endsWith(allowed)) {
        return { valid: true, reason: `域名匹配: ${allowed}` };
      }

      // 支持域名匹配（如 example.com）
      if (!allowed.includes('@') && senderLower.includes('@')) {
        const domain = senderLower.split('@')[1];
        if (domain === allowed) {
          return { valid: true, reason: `域名匹配: ${allowed}` };
        }
      }
    }

    return { valid: false, reason: `发件人不在白名单中: ${sender}` };
  }

  // 添加白名单条目
  add(entry) {
    if (!this.allowedSenders) {
      this.allowedSenders = [];
    }
    this.allowedSenders.push(entry.toLowerCase());
    logger.info(`添加白名单: ${entry}`);
  }

  // 移除白名单条目
  remove(entry) {
    if (!this.allowedSenders) return false;

    const index = this.allowedSenders.indexOf(entry.toLowerCase());
    if (index > -1) {
      this.allowedSenders.splice(index, 1);
      logger.info(`移除白名单: ${entry}`);
      return true;
    }
    return false;
  }

  // 获取白名单列表
  getList() {
    return this.allowedSenders || ['*（全部允许）'];
  }
}

module.exports = WhitelistValidator;