require('dotenv').config();
const winston = require('winston');

// 创建日志器
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.printf(({ level, message, timestamp }) => {
      return `${timestamp} [${level.toUpperCase()}]: ${message}`;
    })
  ),
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({
      filename: 'logs/error.log',
      level: 'error'
    }),
    new winston.transports.File({
      filename: 'logs/combined.log'
    })
  ]
});

// 配置验证
function validateConfig() {
  const required = [
    'IMAP_HOST', 'IMAP_USER', 'IMAP_PASS',
    'SMTP_HOST', 'SMTP_USER', 'SMTP_PASS',
    'AI_PROVIDER'
  ];

  const missing = required.filter(key => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(`缺少必需配置项: ${missing.join(', ')}`);
  }

  const provider = process.env.AI_PROVIDER;
  if (provider === 'openai' && !process.env.OPENAI_API_KEY) {
    throw new Error('使用OpenAI时必须配置 OPENAI_API_KEY');
  }
  if (provider === 'anthropic' && !process.env.ANTHROPIC_API_KEY) {
    throw new Error('使用Anthropic时必须配置 ANTHROPIC_API_KEY');
  }
}

// 解析白名单配置
function parseWhitelist(allowedSenders) {
  if (!allowedSenders || allowedSenders === '*') {
    return null; // 允许全部
  }
  return allowedSenders.split(',').map(s => s.trim().toLowerCase());
}

// 配置对象
const config = {
  imap: {
    host: process.env.IMAP_HOST,
    port: parseInt(process.env.IMAP_PORT || '993', 10),
    user: process.env.IMAP_USER,
    password: process.env.IMAP_PASS,
    folder: process.env.IMAP_FOLDER || 'INBOX',
    initialUnread: parseInt(process.env.IMAP_INITIAL_UNREAD || '5', 10),
    tls: true
  },
  smtp: {
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    user: process.env.SMTP_USER,
    password: process.env.SMTP_PASS,
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    secure: process.env.SMTP_PORT === '465'
  },
  ai: {
    provider: process.env.AI_PROVIDER,
    openai: {
      apiKey: process.env.OPENAI_API_KEY,
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      baseUrl: process.env.OPENAI_BASE_URL
    },
    anthropic: {
      apiKey: process.env.ANTHROPIC_API_KEY,
      model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6-20250514'
    },
    ollama: {
      host: process.env.OLLAMA_HOST || 'http://localhost:11434',
      model: process.env.OLLAMA_MODEL || 'llama3'
    },
    timeout: parseInt(process.env.AI_TIMEOUT || '60000', 10)
  },
  security: {
    allowedSenders: parseWhitelist(process.env.ALLOWED_SENDERS),
    rateLimitPerMinute: parseInt(process.env.RATE_LIMIT_PER_MINUTE || '5', 10)
  },
  session: {
    expireHours: parseInt(process.env.SESSION_EXPIRE_HOURS || '24', 10)
  },
  system: {
    logLevel: process.env.LOG_LEVEL || 'info',
    systemPrompt: process.env.SYSTEM_PROMPT || '你是一个有用的AI助手。请根据用户邮件内容提供帮助。'
  }
};

module.exports = {
  config,
  logger,
  validateConfig
};