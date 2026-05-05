module.exports = {
  apps: [
    {
      name: 'codemail',
      script: 'src/index.js',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '500M',
      env: {
        NODE_ENV: 'production'
      },
      env_development: {
        NODE_ENV: 'development'
      },
      // 日志配置
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      error_file: 'logs/pm2-error.log',
      out_file: 'logs/pm2-out.log',
      merge_logs: true,
      // 重启策略
      restart_delay: 3000,
      max_restarts: 10,
      min_uptime: '10s',
      // 优雅关闭时间
      kill_timeout: 5000,
      wait_ready: false,
      listen_timeout: 3000
    }
  ]
};