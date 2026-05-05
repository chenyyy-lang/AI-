# codemail - 邮件驱动AI自动化系统

一个邮件驱动的AI自动化系统，监听指定邮箱，收到邮件后自动调用AI API执行任务，生成回复并通过SMTP发回。

## 功能特性

### 核心功能
- 📧 **邮件监听**：支持IMAP协议，实时监听INBOX文件夹
- 🤖 **AI处理**：支持OpenAI、Anthropic、Ollama多提供商切换
- 📨 **智能回复**：自动构建回复邮件，保持邮件线程
- 💬 **会话保持**：支持多轮对话，复用对话上下文

### 安全特性
- ✅ **发件人白名单**：只处理指定域名或邮箱列表
- ⏱️ **速率限制**：防止滥用，每分钟限制请求次数
- 🔒 **内容过滤**：检测敏感信息，过滤危险命令

### 其他特性
- 🔄 **Markdown转HTML**：AI回复自动格式化为美观的HTML邮件
- 📊 **分级日志**：支持console和文件日志输出
- ⚙️ **灵活配置**：通过.env文件配置所有参数

## 安装

```bash
# 克隆项目
git clone <repo-url>
cd codemail

# 安装依赖
npm install

# 复制配置文件
cp .env.example .env

# 编辑配置
vim .env
```

## 配置说明

编辑 `.env` 文件，配置以下参数：

### IMAP配置（接收邮件）

```env
IMAP_HOST=imap.gmail.com       # IMAP服务器地址
IMAP_PORT=993                  # IMAP端口（通常993 for SSL）
IMAP_USER=your@email.com       # 邮箱地址
IMAP_PASS=your_app_password    # 应用密码（不是登录密码）
IMAP_FOLDER=INBOX              # 监听的文件夹
IMAP_INITIAL_UNREAD=5          # 启动时处理的未读邮件数
```

### SMTP配置（发送回复）

```env
SMTP_HOST=smtp.gmail.com       # SMTP服务器地址
SMTP_PORT=587                  # SMTP端口（通常587 for TLS）
SMTP_USER=your@email.com       # 邮箱地址
SMTP_PASS=your_app_password    # 应用密码
SMTP_FROM=your@email.com       # 发件人地址
```

### AI配置

```env
AI_PROVIDER=openai             # AI提供商：openai | anthropic | ollama

# OpenAI
OPENAI_API_KEY=sk-xxx          # OpenAI API密钥
OPENAI_MODEL=gpt-4o-mini       # 模型名称

# Anthropic
ANTHROPIC_API_KEY=sk-xxx       # Anthropic API密钥
ANTHROPIC_MODEL=claude-sonnet-4-6-20250514

# Ollama（本地）
OLLAMA_HOST=http://localhost:11434
OLLAMA_MODEL=llama3
```

### 安全配置

```env
ALLOWED_SENDERS=*              # 白名单：* 表示全部，或逗号分隔邮箱/域名
RATE_LIMIT_PER_MINUTE=5        # 每分钟每发件人最大处理数
SESSION_EXPIRE_HOURS=24        # 会话有效期（小时）
```

### 系统配置

```env
LOG_LEVEL=info                 # 日志级别：error | warn | info | debug
SYSTEM_PROMPT=你是一个有用的AI助手。  # AI系统提示词
```

## Gmail应用密码设置

Gmail不支持直接使用账户密码，需要创建应用密码：

1. 访问 [Google账户安全设置](https://myaccount.google.com/security)
2. 启用两步验证
3. 在"应用密码"部分创建新密码
4. 选择"邮件"和"其他设备"
5. 使用生成的密码替代账户密码

## 运行

### 开发模式

```bash
npm run dev
```

### 生产模式（pm2）

```bash
# 启动
npm run pm2:start

# 查看日志
npm run pm2:logs

# 停止
npm run pm2:stop

# 重启
npm run pm2:restart
```

### 直接运行

```bash
npm start
```

## 目录结构

```
codemail/
├── src/
│   ├── index.js           # 入口文件
│   ├── config/
│   │   └── index.js       # 配置加载和验证
│   ├── mail/
│   │   ├── receiver.js    # IMAP邮件接收
│   │   └── sender.js      # SMTP邮件发送
│   ├── ai/
│   │   ├── client.js      # AI API统一封装
│   │   └── prompt.js      # 系统提示词管理
│   ├── session/
│   │   └── manager.js     # 会话存储和管理
│   ├── security/
│   │   ├── whitelist.js   # 白名单验证
│   │   ├── ratelimit.js   # 速率限制
│   │   └── sanitize.js    # 内容过滤
│   └── processor/
│       └── handler.js     # 核心处理逻辑
├── logs/                  # 日志目录
├── .env.example           # 配置模板
├── ecosystem.config.js    # pm2配置
├── package.json
└── README.md
```

## 处理流程

```
收到邮件
    ↓
白名单验证 → 拒绝（不在白名单）
    ↓
速率限制检查 → 拒绝（超过限制）
    ↓
内容安全检查（记录警告）
    ↓
查找/创建会话
    ↓
构建消息（含历史）
    ↓
调用AI获取回复
    ↓
回复安全检查
    ↓
发送回复邮件
    ↓
更新会话历史
```

## 会话机制

系统使用邮件线程的Message-ID作为会话标识：

- 首次收到邮件创建新会话
- 回复邮件会引用原始Message-ID
- 后续回复自动复用历史对话
- 会话24小时后自动过期

## 安全说明

### 命令黑名单

系统禁止AI建议执行以下危险操作：
- 文件删除命令（rm、del等）
- 系统管理命令（sudo、chmod等）
- 网络配置命令（iptables等）
- 进程终止命令（kill、taskkill等）

### 敏感信息检测

系统检测以下敏感信息类型：
- API密钥、密码
- 邮箱地址、手机号
- 银行卡号、身份证号
- IP地址、私钥标识

## 常见问题

### Q: 邮件无法连接IMAP？

检查：
- IMAP服务器地址和端口是否正确
- 是否启用了IMAP服务（Gmail需要在设置中启用）
- 应用密码是否正确

### Q: AI调用失败？

检查：
- API密钥是否有效
- 模型名称是否正确
- 网络是否可访问API
- 如果使用Ollama，确保服务已启动

### Q: 回复邮件没有保持线程？

系统自动设置In-Reply-To和References头，大多数邮件客户端会正确显示线程。如果仍有问题，检查原始邮件是否有正确的Message-ID。

## 许可证

MIT License
