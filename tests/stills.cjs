const assert = require('node:assert/strict');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    for (const [width,height] of [[320,568],[390,844],[430,932],[844,390],[1440,900]]) {
      const page = await browser.newPage({viewport:{width,height}, reducedMotion:width===320?'reduce':'no-preference'});
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      // Exercise the gallery offline using its own preview copies.
      await page.route('https://**/*', route => {
        const name = new URL(route.request().url()).pathname.split('/').pop();
        return /^(photo-|film-0[12]-still-)/.test(name)
          ? route.fulfill({path:'dist/stills-small/'+name})
          : route.abort();
      });
      await page.goto('http://127.0.0.1:4321/index.html');
      if(width<768) await page.locator('.menu-toggle').click();
      await page.getByRole('link',{name:'Stills',exact:true}).click();
      await page.waitForSelector('.print[aria-pressed=true]');
      await page.evaluate(() => document.activeViewTransition?.finished);
      assert.equal(await page.locator('.print').count(),25);
      await page.waitForFunction(() => [...document.querySelectorAll('.print img')].every(img=>img.naturalWidth>0));
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      await page.getByLabel('Previous still').click();
      assert.equal(await page.locator('output').textContent(),'25 / 25');
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.locator('output').textContent(),'01 / 25');
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('.print[aria-pressed=true]').count(),0);
      await page.getByLabel('Next still').click();
      await page.waitForFunction(()=>document.querySelector('.print[aria-pressed=true]').getBoundingClientRect().width>innerWidth*.27);
      if(width<768) await page.locator('.menu-toggle').click();
      await page.getByRole('link',{name:'Contact',exact:true}).click();
      await page.waitForSelector('.contact-page');
      await page.evaluate(() => document.activeViewTransition?.finished);
      assert.deepEqual(errors,[]);
      await page.close();
      console.log(width,height,'passed');
    }
  } finally { await browser.close(); }
})();
