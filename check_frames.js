const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  try {
    await page.goto('https://gapblue.greythr.com/uas/portal/auth/login', { waitUntil: 'networkidle' });
    const frames = page.frames();
    console.log(`Total Frames: ${frames.length}`);
    frames.forEach((f, i) => {
      console.log(`Frame ${i}: ${f.url()}`);
    });
  } catch (e) {
    console.error(e);
  } finally {
    await browser.close();
  }
})();
