const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  try {
    console.log('Navigating...');
    await page.goto('https://gapblue.greythr.com/uas/portal/auth/login', { waitUntil: 'networkidle' });
    console.log('Page loaded.');
    
    const content = await page.evaluate(() => {
      const iframes = Array.from(document.querySelectorAll('iframe')).map(f => f.src);
      const inputs = Array.from(document.querySelectorAll('input')).map(i => ({
        id: i.id,
        name: i.name,
        placeholder: i.placeholder,
        type: i.type,
        isVisible: i.offsetWidth > 0 && i.offsetHeight > 0
      }));
      return { iframes, inputs };
    });
    
    console.log(JSON.stringify(content, null, 2));
  } catch (e) {
    console.error(e);
  } finally {
    await browser.close();
  }
})();
