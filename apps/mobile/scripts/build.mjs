/**
 * Builds the screens from apps/web into www/ and copies them into the iOS and Android projects.
 * --demo uses made-up data from the demo API on this computer (`npm run api:demo`) and never talks to Firebase.
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const web = join(root, '../web');
const demo = process.argv.includes('--demo');
const env = { ...process.env, VITE_APP_TARGET: 'mobile' };

if (demo) {
  env.NODE_ENV = 'development'; // demo sign-in does not exist in production builds
  env.VITE_API_BASE_URL = `http://localhost:${process.env.API_PORT || 4000}`;
  env.VITE_PUBLIC_SITE_URL = 'http://localhost:3000';
} else {
  env.NODE_ENV = 'production';
  const file = join(root, '.env');
  if (existsSync(file)) process.loadEnvFile(file);
  for (const name of ['VITE_API_BASE_URL', 'VITE_PUBLIC_SITE_URL']) {
    const value = process.env[name] ?? '';
    if (!/^https:\/\/[^/]+$/.test(value) || value.endsWith('.example')) {
      console.error(`${name} must be the live https address with nothing after the domain. Set it in apps/mobile/.env (see .env.example).`);
      process.exit(1);
    }
    env[name] = value;
  }
}

const run = (command, args, cwd) => execFileSync(command, args, { cwd, env, stdio: 'inherit' });
run('npx', ['vite', 'build', '--mode', demo ? 'demo' : 'production', '--outDir', join(root, 'www'), '--emptyOutDir'], web);
run('npx', ['cap', 'sync'], root);
if (demo) console.log('\nThis is the DEMO build. Run "npm run build:app" before making a release.');
