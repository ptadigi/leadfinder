module.exports = {
  apps: [
    {
      name: 'leadhunter-server',
      script: 'src/server.ts',
      interpreter: process.execPath,
      node_args: '-r ts-node/register',
      instances: 1,
      env: { PORT: 3456, NODE_ENV: 'production' },
      max_memory_restart: '900M',
      time: true,
    },
    {
      name: 'leadhunter-worker',
      script: 'src/worker/worker.ts',
      interpreter: process.execPath,
      node_args: '-r ts-node/register',
      instances: 1,
      env: { NODE_ENV: 'production', WORKER_CODE_VERSION: 'coverage-v1' },
      max_memory_restart: '1200M',
      time: true,
    },
  ],
};
