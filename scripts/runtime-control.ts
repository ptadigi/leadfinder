import { spawnSync } from 'child_process';

const action = process.argv[2] || 'status';

function run(command: string, args: string[]): number {
    const result = spawnSync(command, args, { stdio: 'inherit', shell: true });
    return result.status || 0;
}

function pm2(args: string[]): number {
    return run('npx', ['pm2', ...args]);
}

if (action === 'start') {
    process.exit(pm2(['start', 'ecosystem.config.js']));
}

if (action === 'restart') {
    const status = pm2(['restart', 'ecosystem.config.js', '--update-env']);
    process.exit(status);
}

if (action === 'stop') {
    process.exit(pm2(['stop', 'all']));
}

if (action === 'logs') {
    process.exit(pm2(['logs']));
}

process.exit(pm2(['status']));
