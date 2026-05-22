module.exports = {
  apps: [
    {
      name: 'todolist-backend',
      cwd: __dirname,
      script: 'server.js',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '200M',
      env: {
        NODE_ENV: 'production',
        JWT_SECRET: 'TdL@2026!xK9mW#vR8nP3jF6hQ2bY7cE',
      },
      error_file: './logs/backend-error.log',
      out_file: './logs/backend-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,
    },
    {
      name: 'todolist-frontend',
      cwd: __dirname.replace('/backend', '/frontend'),
      script: 'serve-with-proxy.cjs',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '100M',
      error_file: '../backend/logs/frontend-error.log',
      out_file: '../backend/logs/frontend-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,
    },
  ],
};
