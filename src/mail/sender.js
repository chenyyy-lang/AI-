const nodemailer = require('nodemailer');
const { marked } = require('marked');
const { logger } = require('../config');

class MailSender {
  constructor(config) {
    this.config = config;
    this.transporter = null;
  }

  // 创建SMTP传输器
  async init() {
    this.transporter = nodemailer.createTransport({
      host: this.config.host,
      port: this.config.port,
      secure: this.config.secure,
      auth: {
        user: this.config.user,
        pass: this.config.password
      }
    });

    try {
      await this.transporter.verify();
      logger.info(`SMTP连接成功: ${this.config.user}`);
    } catch (error) {
      logger.error(`SMTP连接失败: ${error.message}`);
      throw error;
    }
  }

  // 将Markdown转换为HTML
  markdownToHtml(markdown) {
    try {
      const html = marked.parse(markdown);
      return `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; max-width: 600px; padding: 20px;">
          ${html}
        </div>
      `;
    } catch (error) {
      logger.error(`Markdown转换失败: ${error.message}`);
      return markdown;
    }
  }

  // 构建回复邮件主题
  buildReplySubject(originalSubject) {
    if (!originalSubject) return 'Re: AI回复';
    if (originalSubject.toLowerCase().startsWith('re:')) {
      return originalSubject;
    }
    return `Re: ${originalSubject}`;
  }

  // 发送回复邮件
  async sendReply(originalEmail, replyContent) {
    if (!this.transporter) {
      await this.init();
    }

    const subject = this.buildReplySubject(originalEmail.subject);

    // 构建邮件选项
    const mailOptions = {
      from: this.config.from,
      to: originalEmail.from,
      subject: subject,
      text: replyContent,
      html: this.markdownToHtml(replyContent),
      headers: {
        // 保持邮件线程
        'In-Reply-To': originalEmail.headers.messageId,
        'References': [
          originalEmail.headers.references || '',
          originalEmail.headers.messageId
        ].filter(Boolean).join(' ')
      }
    };

    try {
      const info = await this.transporter.sendMail(mailOptions);
      logger.info(`邮件发送成功: ${info.messageId} -> ${originalEmail.from}`);
      return info;
    } catch (error) {
      logger.error(`邮件发送失败: ${error.message}`);
      throw error;
    }
  }

  // 发送错误通知邮件
  async sendErrorReply(originalEmail, errorMessage) {
    const errorContent = `抱歉，处理您的邮件时发生错误。\n\n错误信息: ${errorMessage}\n\n请稍后重试或联系管理员。`;
    return this.sendReply(originalEmail, errorContent);
  }

  // 关闭传输器
  async close() {
    if (this.transporter) {
      this.transporter.close();
      logger.info('SMTP传输器已关闭');
    }
  }
}

module.exports = MailSender;