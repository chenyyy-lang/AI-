const { ImapFlow } = require('imapflow');
const { simpleParser } = require('mailparser');
const { logger } = require('../config');

class MailReceiver {
  constructor(config) {
    this.config = config;
    this.client = null;
    this.messageHandler = null;
    this.isConnected = false;
  }

  // 连接IMAP服务器
  async connect() {
    this.client = new ImapFlow({
      host: this.config.host,
      port: this.config.port,
      secure: this.config.tls,
      auth: {
        user: this.config.user,
        pass: this.config.password
      },
      logger: false
    });

    try {
      await this.client.connect();
      this.isConnected = true;
      logger.info(`IMAP连接成功: ${this.config.user}`);
    } catch (error) {
      logger.error(`IMAP连接失败: ${error.message}`);
      throw error;
    }
  }

  // 设置消息处理器
  setMessageHandler(handler) {
    this.messageHandler = handler;
  }

  // 处理单封邮件
  async processMessage(message) {
    try {
      const parsed = await simpleParser(message.content);

      // 提取邮件正文
      let body = parsed.text || '';
      if (!body && parsed.html) {
        // 如果没有纯文本，从HTML提取
        body = this.extractTextFromHtml(parsed.html);
      }

      const emailData = {
        id: parsed.messageId,
        from: parsed.from?.value?.[0]?.address || '',
        fromName: parsed.from?.value?.[0]?.name || '',
        to: parsed.to?.value?.[0]?.address || '',
        subject: parsed.subject || '',
        body: body.trim(),
        date: parsed.date,
        headers: {
          messageId: parsed.messageId,
          inReplyTo: parsed.inReplyTo,
          references: parsed.references
        }
      };

      if (this.messageHandler) {
        await this.messageHandler(emailData);
      }

      return emailData;
    } catch (error) {
      logger.error(`解析邮件失败: ${error.message}`);
      throw error;
    }
  }

  // 从HTML提取纯文本
  extractTextFromHtml(html) {
    return html
      .replace(/<style[^>]*>.*?<\/style>/gi, '')
      .replace(/<script[^>]*>.*?<\/script>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // 处理初始未读邮件
  async processInitialUnreads() {
    if (this.config.initialUnread <= 0) return;

    try {
      await this.client.mailboxOpen(this.config.folder);

      // 搜索未读邮件
      const unread = await this.client.search({ seen: false });
      const toProcess = unread.slice(-this.config.initialUnread);

      logger.info(`发现 ${unread.length} 封未读邮件，处理最近 ${toProcess.length} 封`);

      for (const seq of toProcess) {
        try {
          const message = await this.client.fetchOne(seq, { source: true });
          if (message) {
            await this.processMessage(message);

            // 标记为已读
            await this.client.messageFlagsAdd(seq, ['\\Seen']);
          }
        } catch (error) {
          logger.error(`处理邮件 #${seq} 失败: ${error.message}`);
        }
      }
    } catch (error) {
      logger.error(`处理初始未读邮件失败: ${error.message}`);
    }
  }

  // 开始监听新邮件
  async startListening() {
    if (!this.isConnected) {
      await this.connect();
    }

    try {
      await this.client.mailboxOpen(this.config.folder);
      logger.info(`开始监听邮箱: ${this.config.folder}`);

      // IDLE模式监听新邮件
      this.client.on('exists', async (info) => {
        if (info.count > info.prevCount) {
          // 有新邮件
          const newCount = info.count - info.prevCount;
          logger.info(`收到 ${newCount} 封新邮件`);

          try {
            const messages = await this.client.fetch(
              `${info.prevCount + 1}:${info.count}`,
              { source: true },
              { uid: true }
            );

            for await (const message of messages) {
              await this.processMessage(message);

              // 标记为已读
              await this.client.messageFlagsAdd(message.uid, ['\\Seen']);
            }
          } catch (error) {
            logger.error(`处理新邮件失败: ${error.message}`);
          }
        }
      });

      // 进入IDLE状态
      await this.client.idle();
    } catch (error) {
      logger.error(`监听失败: ${error.message}`);
      throw error;
    }
  }

  // 停止监听并断开连接
  async stop() {
    if (this.client) {
      try {
        await this.client.logout();
        logger.info('IMAP连接已断开');
      } catch (error) {
        logger.error(`断开IMAP连接失败: ${error.message}`);
      }
    }
    this.isConnected = false;
  }
}

module.exports = MailReceiver;