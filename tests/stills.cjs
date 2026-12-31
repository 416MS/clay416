const assert = require('node:assert/strict');
const { chromium } = require('playwright');

async function checkMenu(page, width) {
  const menu = page.locator('#navigation');
  const toggle = page.locator('.menu-toggle');
  assert.equal(await toggle.isVisible(),width < 768);
  if (width >= 768) {
    assert.equal(await menu.evaluate(el=>getComputedStyle(el).flexDirection),'row');
    return;
  }
  for (const colorScheme of ['dark','light']) {
    await page.emulateMedia({colorScheme});
    await toggle.click();
    assert.equal(await toggle.getAttribute('aria-expanded'),'true');
    await menu.evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)));
    const rect = await menu.boundingBox();
    assert(rect.x >= 0 && rect.x + rect.width <= width);
    assert.equal(await menu.locator('[aria-current="page"]').count(),1);
    const scales = await page.locator('#menu-lens feDisplacementMap').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('scale')));
    assert.equal(new Set(scales).size,3);
    const glass = await menu.evaluate(el=>getComputedStyle(el,'::before').backdropFilter);
    assert(glass.includes('#menu-lens') && !glass.includes('blur('));
    assert.equal(await menu.evaluate(el=>getComputedStyle(el,'::after').content),'none');
    for (const link of await menu.locator('a').all()) {
      assert((await link.boundingBox()).height >= 44);
      assert.equal(await link.evaluate(el=>getComputedStyle(el).color),
        colorScheme==='dark'?'rgb(255, 255, 255)':'rgb(36, 35, 34)');
    }
    await page.keyboard.press('Escape');
    await menu.waitFor({state:'hidden'});
    assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  }
}

async function checkTheme(page) {
  for (const [scheme,background] of [['dark','rgb(0, 0, 0)'],['light','rgb(250, 249, 247)']]) {
    await page.emulateMedia({colorScheme:scheme});
    assert.equal(await page.locator('html').evaluate(el=>getComputedStyle(el).backgroundColor),background);
    if (await page.locator('#prints').count()) {
      const light = await page.locator('main').evaluate(el=>getComputedStyle(el).backgroundImage);
      assert.equal(light.includes('radial-gradient'),scheme==='dark');
      assert.equal(await page.locator('.paper img').first().evaluate(el=>getComputedStyle(el).filter),'none');
      const back = page.locator('.print.reverse').first();
      assert.equal(await back.locator('.back').isVisible(),true);
      assert.equal(await back.locator('.paper').isVisible(),false);
      assert.notEqual(await back.locator('.back').evaluate(el=>getComputedStyle(el).maskImage),'none');
    }
    for (const dialog of await page.locator('dialog').all())
      assert.equal(await dialog.evaluate(el=>getComputedStyle(el).backgroundColor),background);
  }
}

async function checkTrack(page, width, height) {
  const portrait = height > width;
  const waitForFrame = n => page.waitForFunction(index => {
    const prints = document.querySelectorAll('.print');
    return prints[index].getAttribute('aria-pressed')==='true' &&
      document.querySelector('output').textContent === String(index+1).padStart(2,'0')+' / 25';
  },n,{timeout:3500});
  const x = width*(portrait ? .63 : .64), y = height*(portrait ? .74 : .56);
  await page.mouse.move(x,y);
  await page.mouse.down();
  const stride = Math.max(44,width*.05);
  for (const n of [1,2,1,0]) {
    await page.mouse.move(portrait ? x-stride*n : x,portrait ? y : y-stride*n);
    await waitForFrame(n);
  }
  await page.mouse.up();
  const motion = await page.evaluate(()=>matchMedia('(prefers-reduced-motion: no-preference)').matches);
  const hero = page.locator('.print[aria-pressed=true]');
  const dissolve = hero.locator('.outgoing');
  const ratio = () => hero.evaluate(print=>print.offsetHeight/print.offsetWidth);
  const initialRatio = await ratio();
  await page.mouse.wheel(0,-85);
  await waitForFrame(24);
  assert.equal(await ratio(),initialRatio);
  if (motion) await dissolve.first().waitFor({state:'attached',timeout:1000});
  else assert.equal(await dissolve.count(),0);
  await page.mouse.wheel(0,85);
  await waitForFrame(0);
  await page.waitForFunction(()=>!document.querySelector('.outgoing'),null,{timeout:1500});
  assert.equal(await page.locator('.print img').count(),25);
  await page.waitForFunction(()=>{
    const image = document.querySelector('.print[aria-pressed=true] img');
    return image.complete && image.naturalWidth>0 && new URL(image.src).pathname==='/film-02-still-01.jpg';
  });
}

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
      await checkTheme(page);
      await checkMenu(page,width);
      if(width<768) await page.locator('.menu-toggle').click();
      await page.getByRole('link',{name:'Stills',exact:true}).click();
      await page.waitForSelector('.print[aria-pressed=true]');
      await page.evaluate(() => document.activeViewTransition?.finished);
      assert.equal(await page.locator('.print').count(),25);
      await page.waitForFunction(() => [...document.querySelectorAll('.print img')].every(img=>img.naturalWidth>0));
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      await checkTheme(page);
      await checkMenu(page,width);
      await checkTrack(page,width,height);
      await page.getByLabel('Previous still').click();
      assert.equal(await page.locator('output').textContent(),'25 / 25');
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.locator('output').textContent(),'01 / 25');
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('.print[aria-pressed=true]').count(),0);
      assert.equal(await page.locator('.outgoing').count(),0);
      await page.getByLabel('Next still').click();
      await page.waitForFunction(()=>document.querySelector('.print[aria-pressed=true]').getBoundingClientRect().width>innerWidth*.27);
      if(width<768) await page.locator('.menu-toggle').click();
      await page.getByRole('link',{name:'Contact',exact:true}).click();
      await page.waitForSelector('.contact-page');
      await page.evaluate(() => document.activeViewTransition?.finished);
      await checkTheme(page);
      await checkMenu(page,width);
      if (width===390) {
        for (const path of ['film-01','film-02','photography']) {
          await page.goto('http://127.0.0.1:4321/'+path+'.html');
          await checkTheme(page);
        }
      }
      assert.deepEqual(errors,[]);
      await page.close();
      console.log(width,height,'passed');
    }
  } finally { await browser.close(); }
})();
