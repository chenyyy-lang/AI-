const { config, logger, validateConfig } = require('./config');
const MailReceiver = require('./mail/receiver');
const MailHandler = require('./processor/handler');

// 全局实例
let receiver = null;
let handler = null;

// 主函数
async function main() {
  logger.info('========================================');
  logger.info('codemail - 邮件驱动AI自动化系统启动');
  logger.info('========================================');

  // 验证配置
  try {
    validateConfig();
    logger.info('配置验证通过');
  } catch (error) {
    logger.error(`配置验证失败: ${error.message}`);
    process.exit(1);
  }

  // 显示当前配置信息
  logger.info(`IMAP服务器: ${config.imap.host}:${config.imap.port}`);
  logger.info(`SMTP服务器: ${config.smtp.host}:${config.smtp.port}`);
  logger.info(`AI提供商: ${config.ai.provider}`);
  logger.info(`监听文件夹: ${config.imap.folder}`);
  logger.info(`初始处理未读数: ${config.imap.initialUnread}`);

  // 创建邮件处理器
  handler = new MailHandler(config);

  // 初始化处理器
  try {
    await handler.init();
  } catch (error) {
    logger.error(`处理器初始化失败: ${error.message}`);
    process.exit(1);
  }

  // 创建邮件接收器
  receiver = new MailReceiver(config.imap);

  // 设置邮件处理回调
  receiver.setMessageHandler(async (emailData) => {
    await handler.handle(emailData);
  });

  // 连接IMAP
  try {
    await receiver.connect();
  } catch (error) {
    logger.error(`IMAP连接失败: ${error.message}`);
    process.exit(1);
  }

  // 处理初始未读邮件
  await receiver.processInitialUnreads();

  // 开始监听新邮件
  try {
    await receiver.startListening();
    logger.info('系统已就绪，等待新邮件...');
  } catch (error) {
    logger.error(`监听启动失败: ${error.message}`);
    process.exit(1);
  }
}

// 优雅关闭
async function shutdown(signal) {
  logger.info(`收到 ${signal} 信号，开始优雅关闭...`);

  try {
    // 关闭邮件接收器
    if (receiver) {
      await receiver.stop();
    }

    // 关闭处理器
    if (handler) {
      await handler.close();
    }

    logger.info('系统已安全关闭');
    process.exit(0);
  } catch (error) {
    logger.error(`关闭失败: ${error.message}`);
    process.exit(1);
  }
}

// 注册信号处理
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

// 处理未捕获异常
process.on('uncaughtException', (error) => {
  logger.error(`未捕获异常: ${error.message}`);
  logger.error(error.stack);
  shutdown('uncaughtException');
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error(`未处理的Promise拒绝: ${reason}`);
  shutdown('unhandledRejection');
});

// 启动主函数
main().catch((error) => {
  logger.error(`启动失败: ${error.message}`);
  process.exit(1);
});