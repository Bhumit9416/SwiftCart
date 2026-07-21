const { spawn } = require('child_process');

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: 'inherit' });
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} ${args.join(' ')} exited with ${code}`));
    });
  });
}

async function main() {
  console.log('Running database migrations...');
  await run('node', ['src/db/migrate.js']);

  if (process.env.RUN_SEED === 'true') {
    console.log('Seeding database...');
    await run('node', ['src/db/seed.js']);
  }

  console.log('Starting SwiftCart API...');
  const child = spawn('node', ['src/server.js'], { stdio: 'inherit' });
  child.on('exit', (code) => process.exit(code ?? 1));
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
