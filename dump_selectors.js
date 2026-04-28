const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  
  try {
    await page.goto('http://localhost:8079/web/login', { timeout: 10000 });
    
    // Extract form elements
    const elements = await page.evaluate(() => {
      const inputs = Array.from(document.querySelectorAll('input')).map(i => ({
        tagName: 'INPUT',
        type: i.type,
        id: i.id,
        name: i.name,
        placeholder: i.placeholder,
        class: i.className
      }));
      
      const buttons = Array.from(document.querySelectorAll('button')).map(b => ({
        tagName: 'BUTTON',
        type: b.type,
        id: b.id,
        name: b.name,
        text: b.textContent.trim(),
        class: b.className
      }));
      
      return [...inputs, ...buttons];
    });
    
    console.log(JSON.stringify(elements, null, 2));
  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    await browser.close();
  }
})();
