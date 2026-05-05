const { logger } = require('../config');
const WhitelistValidator = require('../security/whitelist');
const RateLimiter = require('../security/ratelimit');
const Sanitizer = require('../security/sanitize');
const SessionManager = require('../session/manager');
const PromptManager = require('../ai/prompt');
const AIClient = require('../ai/client');
const MailSender = require('../mail/sender');

class MailHandler {
  constructor(config) {
    this.config = config;

    // 初始化所有模块
    this.whitelist = new WhitelistValidator(config.security.allowedSenders);
    this.rateLimiter = new RateLimiter(config.security.rateLimitPerMinute);
    this.sanitizer = new Sanitizer();
    this.sessionManager = new SessionManager();
    this.promptManager = new PromptManager();
    this.aiClient = new AIClient(config.ai);
    this.mailSender = new MailSender(config.smtp);
  }

  // 初始化
  async init() {
    await this.mailSender.init();
    logger.info('邮件处理器初始化完成');
  }

  // 处理邮件主流程
  async handle(emailData) {
    logger.info(`开始处理邮件: ${emailData.subject} (来自: ${emailData.from})`);

    try {
      // 1. 白名单验证
      const whitelistResult = this.whitelist.validate(emailData.from);
      if (!whitelistResult.valid) {
        logger.warn(`拒绝处理: ${whitelistResult.reason}`);
        return { success: false, reason: whitelistResult.reason };
      }

      // 2. 速率限制检查
      const rateResult = this.rateLimiter.check(emailData.from);
      if (!rateResult.allowed) {
        logger.warn(`速率限制: ${rateResult.reason}`);
        return { success: false, reason: rateResult.reason };
      }

      // 3. 检查输入内容安全性
      const inputCheck = this.sanitizer.check(emailData.body);
      if (inputCheck.warnings.length > 0) {
        logger.warn(`输入内容警告: ${inputCheck.warnings.join('; ')}`);
      }

      // 4. 获取会话ID和历史
      const sessionId = this.sessionManager.getSessionId(emailData.headers);
      const history = this.sessionManager.getHistory(sessionId);

      // 5. 构建消息
      const userMessage = this.promptManager.buildUserMessage(emailData);
      const messages = [...history, { role: 'user', content: userMessage }];

      // 6. 调用AI
      const systemPrompt = this.promptManager.getSystemPrompt();
      const aiResponse = await this.aiClient.chat(messages, systemPrompt);

      // 7. 检查回复安全性
      const replyCheck = this.sanitizer.validateReply(aiResponse);
      let finalResponse = aiResponse;

      if (replyCheck.warnings.length > 0) {
        // 添加安全警告到回复
        finalResponse = aiResponse + '\n\n---\n⚠️ 注意：此回复包含敏感信息，请谨慎处理。';
      }

      // 8. 发送回复邮件
      await this.mailSender.sendReply(emailData, finalResponse);

      // 9. 更新会话历史
      this.sessionManager.addMessage(sessionId, 'user', userMessage);
      this.sessionManager.addMessage(sessionId, 'assistant', aiResponse);

      logger.info(`邮件处理完成: ${emailData.subject}`);
      return { success: true, response: aiResponse };

    } catch (error) {
      logger.error(`处理邮件失败: ${error.message}`);

      // 尝试发送错误通知
      try {
        await this.mailSender.sendErrorReply(emailData, error.message);
      } catch (sendError) {
        logger.error(`发送错误通知失败: ${sendError.message}`);
      }

      return { success: false, reason: error.message };
    }
  }

  // 批量处理邮件
  async handleBatch(emails) {
    const results = [];
    for (const email of emails) {
      const result = await this.handle(email);
      results.push({
        email: email.subject,
        from: email.from,
        ...result
      });
    }
    return results;
  }

  // 获取统计信息
  getStats() {
    return {
      sessions: this.sessionManager.getStats(),
      rateLimits: this.rateLimiter.getStats(),
      whitelist: this.whitelist.getList()
    };
  }

  // 关闭处理器
  async close() {
    this.sessionManager.stopCleanupTimer();
    await this.mailSender.close();
    logger.info('邮件处理器已关闭');
  }
}

module.exports = MailHandler;