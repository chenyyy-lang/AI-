const { config, logger } = require('../config');

class PromptManager {
  constructor() {
    this.systemPrompt = config.system.systemPrompt;
    this.templates = {
      default: `你是一个有用的AI助手。请根据用户邮件内容提供帮助。
回复时请注意：
1. 使用清晰、简洁的语言
2. 如果用户请求代码，请提供完整的代码示例
3. 使用Markdown格式回复
4. 如果遇到无法完成的请求，请诚实说明原因`,
      codeHelper: `你是一个专业的编程助手。请根据用户邮件内容提供技术帮助。
回复时请注意：
1. 提供准确、可运行的代码示例
2. 解释关键代码的作用
3. 注意代码安全，不执行危险操作
4. 使用Markdown格式回复`,
      translator: `你是一个专业的翻译助手。请将用户邮件内容翻译成目标语言。
回复格式：
原文：[原文内容]
译文：[翻译结果]`
    };
  }

  // 获取当前系统提示词
  getSystemPrompt() {
    return this.systemPrompt;
  }

  // 设置系统提示词
  setSystemPrompt(prompt) {
    this.systemPrompt = prompt;
    logger.info('系统提示词已更新');
  }

  // 使用模板
  useTemplate(templateName) {
    if (this.templates[templateName]) {
      this.systemPrompt = this.templates[templateName];
      logger.info(`使用提示词模板: ${templateName}`);
      return true;
    }
    logger.warn(`模板不存在: ${templateName}`);
    return false;
  }

  // 添加新模板
  addTemplate(name, content) {
    this.templates[name] = content;
    logger.info(`添加提示词模板: ${name}`);
  }

  // 获取所有模板名称
  getTemplateNames() {
    return Object.keys(this.templates);
  }

  // 构建用户消息
  buildUserMessage(emailData) {
    return `发件人: ${emailData.fromName || emailData.from}
主题: ${emailData.subject}
时间: ${emailData.date?.toISOString() || '未知'}

邮件内容:
${emailData.body}`;
  }

  // 动态变量替换
  replaceVariables(prompt, variables) {
    let result = prompt;
    for (const [key, value] of Object.entries(variables)) {
      result = result.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), value);
    }
    return result;
  }

  // 获取带变量的提示词
  getPromptWithVariables(variables) {
    return this.replaceVariables(this.systemPrompt, variables);
  }
}

module.exports = PromptManager;