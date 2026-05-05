const { logger } = require('../config');

// 命令黑名单 - 禁止AI建议执行的危险操作
const COMMAND_BLACKLIST = [
  // 文件系统危险操作
  'rm', 'del', 'delete', 'rmdir', 'format', 'erase',
  'shred', 'wipe', 'truncate',
  // 系统危险操作
  'sudo', 'chmod', 'chown', 'mkfs', 'fdisk', 'dd',
  'shutdown', 'reboot', 'halt', 'poweroff',
  // 网络危险操作
  'iptables', 'firewall', 'netsh', 'route',
  // 进程危险操作
  'kill', 'killall', 'pkill', 'taskkill',
  // 其他危险操作
  'exec', 'eval', 'system', 'shell', 'spawn',
  'curl', 'wget' // 可能用于下载恶意内容
];

// 敏感信息模式
const SENSITIVE_PATTERNS = [
  // API密钥
  { pattern: /(?:api[_-]?key|apikey|secret[_-]?key)\s*[=:]\s*['"]?[a-zA-Z0-9]{20,}/gi, name: 'API密钥' },
  // 密码
  { pattern: /(?:password|passwd|pwd)\s*[=:]\s*['"]?[^\s'"]{8,}/gi, name: '密码' },
  // 邮箱
  { pattern: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/gi, name: '邮箱地址' },
  // 手机号
  { pattern: /(?:\+?86)?1[3-9]\d{9}/gi, name: '手机号' },
  // 银行卡号
  { pattern: /\d{16,19}/gi, name: '银行卡号' },
  // 身份证号
  { pattern: /\d{17}[\dXx]/gi, name: '身份证号' },
  // IP地址
  { pattern: /\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}/gi, name: 'IP地址' },
  // 私钥
  { pattern: /(?:private[_-]?key|priv[_-]?key)\s*[=:]/gi, name: '私钥标识' }
];

class Sanitizer {
  constructor() {
    logger.info('内容过滤器初始化');
  }

  // 检查是否包含危险命令
  checkDangerousCommands(content) {
    const found = [];
    const contentLower = content.toLowerCase();

    for (const cmd of COMMAND_BLACKLIST) {
      // 检查是否包含命令（考虑常见格式）
      const patterns = [
        new RegExp(`\\b${cmd}\\b`, 'gi'),
        new RegExp(`'${cmd}'`, 'gi'),
        new RegExp(`"${cmd}"`, 'gi'),
        new RegExp(`\\$\\(${cmd}`, 'gi'),
        new RegExp(`\`${cmd}`, 'gi')
      ];

      for (const pattern of patterns) {
        if (pattern.test(contentLower)) {
          found.push(cmd);
          break;
        }
      }
    }

    return {
      safe: found.length === 0,
      found,
      warning: found.length > 0 ? `发现危险命令: ${found.join(', ')}` : null
    };
  }

  // 检测敏感信息
  detectSensitiveInfo(content) {
    const detected = [];

    for (const { pattern, name } of SENSITIVE_PATTERNS) {
      const matches = content.match(pattern);
      if (matches) {
        detected.push({
          type: name,
          count: matches.length,
          preview: matches.slice(0, 2).map(m => m.substring(0, 20) + '...')
        });
      }
    }

    return {
      hasSensitive: detected.length > 0,
      detected,
      warning: detected.length > 0 ? `发现敏感信息: ${detected.map(d => d.type).join(', ')}` : null
    };
  }

  // 过滤敏感信息（用于日志等）
  filterSensitive(content) {
    let filtered = content;

    for (const { pattern } of SENSITIVE_PATTERNS) {
      filtered = filtered.replace(pattern, '[REDACTED]');
    }

    return filtered;
  }

  // 综合安全检查
  check(content) {
    const commandCheck = this.checkDangerousCommands(content);
    const sensitiveCheck = this.detectSensitiveInfo(content);

    const warnings = [];
    if (commandCheck.warning) warnings.push(commandCheck.warning);
    if (sensitiveCheck.warning) warnings.push(sensitiveCheck.warning);

    return {
      safe: commandCheck.safe && !sensitiveCheck.hasSensitive,
      warnings,
      commandCheck,
      sensitiveCheck
    };
  }

  // 验证回复内容安全性
  validateReply(content) {
    const check = this.check(content);

    if (!check.safe) {
      logger.warn(`回复内容安全警告: ${check.warnings.join('; ')}`);
    }

    return check;
  }

  // 获取黑名单命令列表
  getBlacklistCommands() {
    return COMMAND_BLACKLIST;
  }
}

module.exports = Sanitizer;