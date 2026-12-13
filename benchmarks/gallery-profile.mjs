/* global performance, document, console */
import { chromium } from 'playwright';
import { preview } from 'vite';

const server = await preview({
  preview: { host: '127.0.0.1', port: 4175, strictPort: true },
});
try {
  const browser = await chromium.launch();
  try {
    for (let i = 0; i < 5; i++) {
      const page = await browser.newPage({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
        deviceScaleFactor: 2,
      });
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
      await cdp.send('Performance.enable');
      await page.goto('http://127.0.0.1:4175/');
      await page.waitForFunction(
        () =>
          performance.getEntriesByName('first-contentful-paint').length > 0 &&
          document.querySelector('.table-preview')?.width > 0,
      );
      const metrics = await page.evaluate(() => ({
        fcpMs: performance.getEntriesByName('first-contentful-paint')[0]
          .startTime,
        jsBytes: performance
          .getEntriesByType('resource')
          .filter((r) => r.name.endsWith('.js'))
          .reduce((n, r) => n + r.encodedBodySize, 0),
        canvasBytes: [...document.querySelectorAll('.table-preview')].reduce(
          (n, c) => n + c.width * c.height * 4,
          0,
        ),
      }));
      const { metrics: stats } = await cdp.send('Performance.getMetrics');
      console.log({
        ...metrics,
        heapBytes: stats.find((m) => m.name === 'JSHeapUsedSize').value,
      });
      await page.close();
    }
  } finally {
    await browser.close();
  }
} finally {
  server.httpServer.close();
}
