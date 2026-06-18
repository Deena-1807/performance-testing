import { defineConfig, devices } from '@playwright/test';
import dotenv from 'dotenv';

dotenv.config();

// Optional proxy support.
// Siebel works in your browser with the proxy OFF, so by default we send NO proxy.
// If a machine REQUIRES a corporate proxy to reach Siebel, set HTTP_PROXY in .env, e.g.:
//   HTTP_PROXY=http://proxy.corp.local:8080
// To force a direct (no-proxy) connection even when the OS has a proxy set, leave HTTP_PROXY empty.
const proxyServer = process.env.HTTP_PROXY || process.env.HTTPS_PROXY || '';
const proxyConfig = proxyServer
  ? { server: proxyServer, bypass: process.env.NO_PROXY || '' }
  : undefined;

export default defineConfig({
  testDir: './tests',
  timeout: 120000,          // 2 minutes per test (Siebel can be slow)
  retries: 0,               // No auto-retry — each run is a real submission
  workers: 1,               // Run one test at a time (Siebel session safety)
  reporter: [
    ['list'],               // Console output
    ['html', { open: 'on-failure' }],  // HTML report on failures
  ],
  use: {
    headless: process.env.PLAYWRIGHT_HEADLESS === 'true', // true on CI runner, false locally to watch
    slowMo: 300,            // 300ms between actions (helps Siebel keep up)
    screenshot: 'on',       // Screenshot after every test
    video: 'retain-on-failure', // Video on failure for debugging
    trace: 'on-first-retry',
    viewport: { width: 1440, height: 900 },
    actionTimeout: 15000,
    navigationTimeout: 30000,
    ...(proxyConfig ? { proxy: proxyConfig } : {}),
  },
  projects: [
    {
      name: 'Siebel Chrome',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
