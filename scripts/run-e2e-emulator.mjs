#!/usr/bin/env node
/**
 * Runs Playwright E2E tests inside a local Firebase Auth + Firestore emulator session.
 * Strictly local-only: never deploys and never connects to live cloud resources.
 */
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const configPath = resolve(process.cwd(), 'firebase-applet-config.json');
const appletConfig = JSON.parse(readFileSync(configPath, 'utf8'));
const projectId = String(appletConfig.projectId ?? '').trim();

if (!projectId) {
  console.error('Missing projectId in firebase-applet-config.json.');
  process.exit(1);
}

const extraArgs = process.argv.slice(2).map((arg) => {
  if (/[^a-zA-Z0-9_./:=,-]/.test(arg)) {
    return `'${arg.replace(/'/g, `'\\''`)}'`;
  }
  return arg;
});

const innerCommand = ['corepack pnpm exec playwright test', ...extraArgs].join(' ');
const firebaseArgs = [
  'emulators:exec',
  '--project',
  projectId,
  '--only',
  'auth,firestore',
  innerCommand,
];

const child = spawn('firebase', firebaseArgs, {
  stdio: 'inherit',
  env: {
    ...process.env,
    VITE_FIREBASE_ENV: 'development',
    VITE_FIREBASE_USE_EMULATORS: 'true',
    FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099',
    FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080',
    E2E_LOCAL_EMULATORS: 'true',
    E2E_START_SERVER: 'true',
    DISABLE_HMR: 'true',
  },
});

child.on('error', (err) => {
  console.error(`Failed to launch firebase CLI: ${err.message}`);
  process.exit(1);
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 1);
});
