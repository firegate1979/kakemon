import { defineConfig, devices } from '@playwright/test';

// Load rule for this machine: one worker, one browser at a time (always also
// pass --workers=1 on the CLI), real D3D11 GPU on Windows.
const gpu = !process.env.CI && process.platform === 'win32'
  ? { launchOptions: { args: ['--enable-gpu', '--use-angle=d3d11', '--ignore-gpu-blocklist'] } }
  : {};

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  fullyParallel: false,
  timeout: 180000,
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:5185/', screenshot: 'only-on-failure', actionTimeout: 15000 },
  projects: [{ name: 'ipad-landscape', use: { ...devices['iPad Mini landscape'], browserName: 'chromium', viewport: { width: 1024, height: 768 }, ...gpu } }],
  webServer: {
    command: 'npx vite --host 127.0.0.1 --port 5185 --strictPort',
    url: 'http://127.0.0.1:5185/',
    reuseExistingServer: false,
  },
});
