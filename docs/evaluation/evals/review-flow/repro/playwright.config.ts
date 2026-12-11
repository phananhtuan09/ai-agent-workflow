import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: '.',
  timeout: 60_000,
  outputDir: '/tmp/gold-test-results',
  workers: 1,
  reporter: [['json', { outputFile: process.env.OUT || 'result.json' }], ['line']],
  use: { baseURL: process.env.BASE_URL, trace: 'off' },
});
