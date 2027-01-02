const assert = require('node:assert/strict');
const fs = require('node:fs');
const { chromium } = require('playwright');

function checkStillFiles() {
  const names = fs.readdirSync('dist/stills-small').filter(name=>name.endsWith('.jpg'));
  assert.equal(names.length,35);
  for (const name of names) {
    for (const dir of ['stills-small','web/720','web/1280']) {
      const jpeg = fs.readFileSync('dist/'+dir+'/'+name);
      assert.equal(jpeg.readUInt16BE(0),0xffd8,dir+'/'+name);
    }
    const file = 'dist/web/large/'+name.replace(/\.jpg$/,'.png');
    assert.ok(fs.statSync(file).size <= 25*1024*1024,file);
    const header = Buffer.alloc(25);
    const fd = fs.openSync(file,'r');
    fs.readSync(fd,header,0,header.length,0);
    fs.closeSync(fd);
    assert.equal(header.readUInt32BE(0),0x89504e47,file);
    assert.ok(header.readUInt32BE(16)>=2400,file);
    if (/^film-0[23]/.test(name) && name!=='film-02-still-07.jpg') assert.equal(header[24],16,file);
  }
}

async function checkImages(page, selector, count, format = 'webp') {
  const previews = page.locator(selector);
  assert.equal(await previews.count(),count);
  const urls = await previews.evaluateAll(images=>Promise.all(images.map(async img=>{
    img.loading = 'eager';
    await img.decode();
    return new URL(img.currentSrc).pathname;
  })));
  for (const url of urls) {
    assert.match(url,/^\/web\/(720|1086|1280|1920)\//);
    assert.ok(url.endsWith('.'+format),url);
  }
  const originals = await page.evaluate(()=>performance.getEntriesByType('resource')
    .map(entry=>new URL(entry.name).pathname)
    .filter(path=>/^\/(web\/large\/|film-\d+-(still-|cover)|photo-\d|contact-portrait|embed\/)/.test(path)));
  assert.deepEqual(originals,[]);
}

async function checkShichahaiTitle(title) {
  const style = await title.evaluate(async el=>{
    const css = getComputedStyle(el);
    const faces = await document.fonts.load(css.fontWeight+' '+css.fontSize+' '+css.fontFamily,el.textContent);
    return [faces[0]?.family,css.fontWeight,parseFloat(css.letterSpacing)/parseFloat(css.fontSize)];
  });
  assert.deepEqual(style,['Noto Serif SC','500',.05]);
}

async function checkFilmLight(page,film,width) {
  // Keep CI offline: play a still in the frame and send the YouTube state events.
  const still = fs.readFileSync('dist/stills-small/'+film+'-still-01.jpg','base64');
  await page.route('https://www.youtube.com/embed/**',route=>route.fulfill({
    contentType:'text/html',
    body:'<body style="margin:0;background:black"><img style="width:100%;height:100%;object-fit:contain" src="data:image/jpeg;base64,'+still+'"></body>'
  }),{times:1});
  await page.route('https://www.youtube.com/iframe_api',route=>route.fulfill({
    contentType:'application/javascript',
    body:`window.YT = {PlayerState:{PLAYING:1,BUFFERING:3},Player:class {
      constructor(frame,{events}) {
        window.setFilmState = data => events.onStateChange({data});
        events.onReady({target:{getPlayerState:()=>-1}});
      }
    }};
    window.onYouTubeIframeAPIReady();`
  }),{times:1});

  await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
  const player = page.locator('.film-player');
  const lit = () => player.evaluate(el=>{
    const light = getComputedStyle(el,'::after');
    return light.visibility==='visible' && light.opacity==='1' && light.backdropFilter.includes('blur');
  });
  assert.equal(await lit(),false);
  await page.getByRole('button',{name:'Play film'}).click();
  await page.waitForFunction(()=>window.setFilmState !== undefined);
  const src = new URL(await player.locator('iframe').getAttribute('src'));
  assert.equal(src.searchParams.get('enablejsapi'),'1');
  assert.equal(src.searchParams.get('origin'),new URL(page.url()).origin);
  assert.equal(await lit(),false);
  for (const [state,expected] of [[1,true],[3,true],[2,false],[1,true]]) {
    await page.evaluate(n=>window.setFilmState(n),state);
    assert.equal(await lit(),expected);
  }
  if (process.env.GITHUB_ACTIONS) {
    await page.frameLocator('.film-player iframe').locator('img').evaluate(img=>img.decode());
    await page.screenshot({path:`previews/${film}-${width}.png`});
  }
  // Reverse the bright half of the embedded frame. Sample the page outside both edges.
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
  const box = await player.boundingBox();
  const frame = page.frameLocator('.film-player iframe').locator('body');
  for (const direction of ['right','left']) {
    await frame.evaluate((body,dir)=>{
      body.replaceChildren();
      body.style.height = '100vh';
      body.style.background = 'linear-gradient(to '+dir+',white 50%,black 50%)';
      return new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    },direction);
    const png = await page.screenshot();
    const [left,right,innerLeft,innerRight] = await page.evaluate(async ({data,box})=>{
      const image = new Image();
      image.src = 'data:image/png;base64,'+data;
      await image.decode();
      const ctx = document.createElement('canvas').getContext('2d');
      const y = Math.floor(box.y+box.height/2);
      return [box.x-15,box.x+box.width+15,box.x+20,box.x+box.width-20].map(x=>{
        ctx.drawImage(image,Math.floor(x),y,1,1,0,0,1,1);
        return [...ctx.getImageData(0,0,1,1).data];
      });
    },{data:png.toString('base64'),box});
    const [[r,g,b],dark] = direction==='right' ? [left,right] : [right,left];
    assert.ok(r>g && g>b && r>25 && dark[0]<5,JSON.stringify({direction,left,right}));
    assert.deepEqual(direction==='right'?innerLeft:innerRight,[255,255,255,255]);
    assert.deepEqual(direction==='right'?innerRight:innerLeft,[0,0,0,255]);
  }
  await page.emulateMedia({colorScheme:'light'});
  assert.equal(await lit(),false);
  await page.emulateMedia({colorScheme:'dark'});
  assert.equal(await lit(),true);
  await page.evaluate(()=>window.setFilmState(0));
  assert.equal(await lit(),false);
}

async function checkTheme(page) {
  const toggle = page.locator('.menu-toggle');
  const menu = page.locator('#navigation');
  for (const [scheme,background] of [['dark','rgb(0, 0, 0)'],['light','rgb(250, 249, 247)']]) {
    await page.emulateMedia({colorScheme:scheme});
    const stills = await page.locator('#prints').count();
    const surface = stills && scheme==='dark' ? 'rgb(27, 24, 21)' : background;
    assert.equal(await page.locator('html').evaluate(el=>getComputedStyle(el).backgroundColor),surface);
    if (await toggle.isVisible()) {
      await toggle.click();
      await menu.waitFor({state:'visible'});
      const surface = await menu.evaluate(el=>getComputedStyle(el).backgroundColor);
      assert.equal(surface,scheme==='dark'?'rgba(29, 28, 27, 0.93)':'rgba(255, 254, 252, 0.93)');
      const current = menu.locator('[aria-current="page"]');
      assert.equal(await current.evaluate(el=>getComputedStyle(el,'::after').width),'6px');
      await page.keyboard.press('Escape');
      await menu.waitFor({state:'hidden'});
    }
    if (stills) {
      const light = await page.locator('main').evaluate(el=>getComputedStyle(el).backgroundImage);
      assert.equal(light.includes('radial-gradient'),scheme==='dark');
      assert.equal(await page.locator('.paper img').first().evaluate(el=>getComputedStyle(el).filter),'none');
      const reflection = page.locator('.print[aria-pressed=true] .reflection');
      assert.equal(await reflection.isVisible(),true);
      const back = page.locator('.print.reverse').first();
      assert.equal(await back.locator('.back').isVisible(),true);
      assert.equal(await back.locator('.paper').isVisible(),false);
      const stock = back.locator('.back');
      const signature = await stock.evaluate(async el=>{
        const style = getComputedStyle(el,'::after');
        const fonts = await document.fonts.load(style.font,'Clay_416');
        return [style.fontStyle,fonts[0]?.family,fonts[0]?.status];
      });
      assert.deepEqual(signature,['normal','Courier Prime','loaded']);
      assert.match(await stock.evaluate(el=>getComputedStyle(el).backgroundImage),/print-back\.webp/);
      assert(await stock.evaluate(el=>getComputedStyle(el).backgroundSize.split(',').every(size=>size.trim()==='100% 100%')));
      await stock.evaluate(async el => {
        const texture = new Image();
        texture.src = 'print-back.webp';
        await texture.decode();
        await document.fonts.ready;
      });
      if (process.env.GITHUB_ACTIONS && page.viewportSize().width === 1440) {
        await page.screenshot({path:`previews/stills-${scheme}.png`});
        const closeup = await page.addStyleTag({content:
          '.mount:has(.preview-back) {transform:none!important;left:25%;top:15%;z-index:101!important} '+
          '.print.preview-back .back {mask-image:none;translate:none}'
        });
        await back.evaluate(el=>el.classList.add('preview-back'));
        await stock.screenshot({path:`previews/print-back-${scheme}.png`});
        await back.evaluate(el=>el.classList.remove('preview-back'));
        await closeup.evaluate(el=>el.remove());
      }
      const touch = await page.evaluate(()=>matchMedia('(pointer: coarse)').matches);
      assert.equal(await back.locator('.back').evaluate(el=>getComputedStyle(el).maskImage==='none'),touch);
    }
    for (const dialog of await page.locator('dialog').all())
      assert.equal(await dialog.evaluate(el=>getComputedStyle(el).backgroundColor),background);
  }
}

async function checkArrowTargets(page) {
  const counter = page.locator('.transport output');
  const middle = await counter.boundingBox();
  const client = await page.context().newCDPSession(page);
  const scale = await page.evaluate(()=>visualViewport.scale);
  for (const [name,sign,expected] of [['Previous still',-1,'34 / 35'],['Next still',1,'01 / 35']]) {
    const button = page.getByLabel(name);
    const target = await button.boundingBox();
    const arrow = await button.locator('svg').boundingBox();
    assert.equal(arrow.width,23);
    assert.equal(target.width,76);
    assert.equal(target.height,72);
    assert.equal(await button.evaluate(el=>getComputedStyle(el).touchAction),'manipulation');
    const x = arrow.x + arrow.width/2, y = arrow.y + arrow.height/2;
    assert(Math.abs(x - middle.x - middle.width/2 - sign*(middle.width/2+32)) < 1);
    assert(Math.abs(y - middle.y - middle.height/2) < 1);
    await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    const pressed = await button.evaluate(el=>{
      const css = getComputedStyle(el);
      return [css.webkitTapHighlightColor,css.backgroundColor,css.appearance,css.boxShadow];
    });
    assert.deepEqual(pressed,['rgba(0, 0, 0, 0)','rgba(0, 0, 0, 0)','none','none']);
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await page.touchscreen.tap(x+sign*36,y-32);
    await page.waitForFunction(value=>document.querySelector('output').textContent===value,expected);
    assert.equal(await page.evaluate(()=>visualViewport.scale),scale);
  }
}

async function checkPrint(page, width) {
  const hero = page.locator('.print[aria-pressed=true]');
  const flip = page.getByRole('button',{name:'Turn print over'});
  const project = page.locator('.print[aria-pressed=true] + .print-project');
  const activate = el=>width===390 ? el.tap() : el.click();
  const cards = await page.locator('.mount').evaluateAll(nodes=>nodes.map(node=>[
    node.querySelector('.back').dataset.stamp,node.querySelector('a').getAttribute('href')
  ]));
  for (const [start,count,year,path] of [[0,6,2025,'film-03'],[6,11,2025,'film-02'],[17,9,2026,'photography'],[26,9,2026,'film-01']]) {
    for (let i=0;i<count;i++) assert.deepEqual(cards[start+i],[
      year+'   '+String(i+1).padStart(2,'0')+' / '+String(count).padStart(2,'0'),path+'.html'
    ]);
  }
  await activate(flip);
  await project.waitFor({state:'visible'});
  assert.equal(await project.textContent(),'什刹海');
  assert.equal(await hero.locator('.paper').isVisible(),false);
  await activate(hero);
  await flip.waitFor({state:'visible'});
  await activate(hero);
  await page.waitForSelector('body.immersive');
  assert.equal(await page.locator('.print:visible').count(),1);
  assert.equal(await page.locator('.site-header:visible,.transport:visible,.flip-print:visible').count(),0);
  if (width===390) {
    const client = await page.context().newCDPSession(page);
    const touch = (type,x)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:x ? [{x,y:420}] : []});
    await page.waitForFunction(()=>document.querySelector('.print[aria-pressed=true]').getBoundingClientRect().y>220);
    const sheen = () => hero.locator('.reflection').evaluate(el=>el.style.transform);
    const rest = await sheen();
    await touch('touchStart',280);
    await touch('touchMove',242);
    await page.waitForTimeout(80);
    assert.notEqual(await sheen(),rest);
    await touch('touchMove',166);
    await page.waitForTimeout(140);
    await touch('touchEnd');
    await page.waitForTimeout(240);
    assert.equal(await page.locator('body.immersive').count(),1);
  } else await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('output').textContent(),'02 / 35');
  await activate(hero);
  await page.locator('.transport').waitFor();
  await page.keyboard.press('ArrowLeft');
  if (width===390) {
    await activate(flip);
    await activate(project);
    await page.waitForURL('**/film-03.html');
    await page.goBack();
    await page.waitForSelector('.print[aria-pressed=true]');
  }
}

async function checkSwipe(page) {
  await page.emulateMedia({colorScheme:'dark'});
  const client = await page.context().newCDPSession(page);
  const touch = (type,x) => client.send('Input.dispatchTouchEvent',{
    type,touchPoints:x ? [{x,y:610}] : []
  });
  const reflection = page.locator('.print').nth(3).locator('.reflection');
  const light = () => reflection.evaluate(el=>el.style.opacity);
  await page.waitForFunction(()=>document.querySelector('.reflection').style.opacity);
  const before = await light();
  await touch('touchStart',340);
  for (let x=320;x>=120;x-=20) {
    await touch('touchMove',x);
    assert.equal(await page.locator('.outgoing').count(),0);
  }
  await page.waitForFunction(()=>document.querySelector('output').textContent==='06 / 35');
  assert.notEqual(await light(),before);
  assert.equal(await page.locator('.print[tabindex="0"]').count(),1);
  const small = page.locator('.print.small').first();
  const full = page.locator('.print[aria-pressed=true]');
  assert(await small.evaluate(el=>el.offsetWidth) < await full.evaluate(el=>el.offsetWidth)*.35);
  // Pausing on the destination before lifting should not add momentum.
  await page.waitForTimeout(140);
  await touch('touchEnd');
  await page.waitForTimeout(240);
  const count = () => page.locator('output').textContent();
  assert.equal(await count(),'06 / 35');

  const flick = async () => {
    await touch('touchStart',320);
    for (let x=298;x>=188;x-=22) await touch('touchMove',x);
    await touch('touchEnd');
  };
  const frames = page.evaluate(()=>new Promise(resolve=>{
    const gaps = [];
    let start, last;
    function sample(now) {
      if (last) gaps.push(now-last);
      start ??= now;
      last = now;
      if (now-start < 1100) return requestAnimationFrame(sample);
      gaps.sort((a,b)=>a-b);
      resolve({frames:gaps.length,p95:Math.round(gaps[Math.floor(gaps.length*.95)]),
        over50ms:gaps.filter(gap=>gap>50).length});
    }
    requestAnimationFrame(sample);
  }));
  await flick();
  // The drag moves three prints. The glide must move further, without stacking fades.
  await page.waitForFunction(()=>parseInt(document.querySelector('output').textContent)>9,null,{timeout:2000});
  assert.equal(await page.locator('.outgoing').count(),0);
  const timing = await frames;
  console.log('Swipe frame intervals (ms)',timing);
  const settled = await count();
  await page.waitForTimeout(160);
  assert.equal(await count(),settled);

  await flick();
  await page.waitForTimeout(70);
  await touch('touchStart',210);
  const caught = await count();
  await page.waitForTimeout(220);
  assert.equal(await count(),caught);
  await touch('touchEnd');
  await page.waitForTimeout(300);
  assert.equal(await count(),caught);
  assert.equal(await page.locator('.print[aria-pressed=true]').count(),1);
}

async function checkTrack(page, width, height) {
  const portrait = height > width;
  const waitForFrame = n => page.waitForFunction(index => {
    const prints = document.querySelectorAll('.print');
    return prints[index].getAttribute('aria-pressed')==='true' &&
      document.querySelector('output').textContent === String(index+1).padStart(2,'0')+' / 35';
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
  await waitForFrame(34);
  assert.equal(await ratio(),initialRatio);
  if (motion) await dissolve.first().waitFor({state:'attached',timeout:1000});
  else assert.equal(await dissolve.count(),0);
  await page.mouse.wheel(0,85);
  await waitForFrame(0);
  await page.waitForFunction(()=>!document.querySelector('.outgoing'),null,{timeout:1500});
  assert.equal(await page.locator('.print img').count(),35);
  await page.waitForFunction(()=>{
    const image = document.querySelector('.print[aria-pressed=true] img');
    return image.complete && image.naturalWidth>0 && /^\/web\/(720|1280)\/film-03-still-01\.jpg$/.test(new URL(image.src).pathname);
  });
}

(async () => {
  checkStillFiles();
  const browser = await chromium.launch({channel:'chrome'});
  try {
    const retina = await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:3,hasTouch:true});
    await retina.route('https://**/*',route=>route.abort());
    await retina.goto('http://127.0.0.1:4321/index.html');
    await checkImages(retina,'#gallery img[srcset]',3);
    assert.deepEqual(await retina.locator('#gallery img[srcset]').evaluateAll(images=>
      images.map(img=>new URL(img.currentSrc).pathname)),[
      '/web/1280/film-03-still-01.webp','/web/1280/film-02-cover.webp','/web/1280/photo-01.webp'
    ]);
    await retina.goto('http://127.0.0.1:4321/stills.html');
    await retina.waitForFunction(()=>document.querySelector('.print[aria-pressed=true] img')?.src.endsWith('/web/1280/film-03-still-01.jpg'));
    await retina.close();
    console.log('390x844 @3x responsive images passed');
    for (const [width,height] of [[320,568],[390,844],[430,932],[844,390],[1440,900]]) {
      const page = await browser.newPage({viewport:{width,height}, hasTouch:width===390, reducedMotion:width===320?'reduce':'no-preference'});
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
      assert.equal(await page.locator('#gallery > figure').count(),4);
      const card = page.locator('#film-03-card');
      assert.deepEqual(await card.locator('a').evaluateAll(links=>links.map(a=>a.getAttribute('href'))),['film-03.html','film-03.html']);
      await checkImages(page,'#gallery img[srcset]',3);
      await checkShichahaiTitle(card.locator('h3 span'));
      if (process.env.GITHUB_ACTIONS && width===390)
        await card.screenshot({path:'previews/shichahai-card.png'});
      await checkTheme(page);
      if(width<768) await page.locator('.menu-toggle').click();
      await page.getByRole('link',{name:'Stills',exact:true}).click();
      await page.waitForSelector('.print[aria-pressed=true]');
      await page.evaluate(() => document.activeViewTransition?.finished);
      assert.equal(await page.locator('.print').count(),35);
      const newPrints = page.locator('.print[aria-label^="Yonghe Temple"] img');
      assert.equal(await newPrints.count(),11);
      assert.deepEqual(await newPrints.evaluateAll(imgs=>imgs.slice(7).map(img=>img.getAttribute('src'))),
        ['08','09','10','11'].map(n=>'stills-small/film-02-still-'+n+'.jpg'));
      await page.waitForFunction(() => [...document.querySelectorAll('.print img')].every(img=>img.naturalWidth>0));
      assert.equal(await page.locator('.print img[src$=".jpg"]').count(),35);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      await checkTheme(page);
      if (width===390) {
        await checkArrowTargets(page);
        await checkSwipe(page);
        await page.reload();
        await page.waitForSelector('.print[aria-pressed=true]');
      }
      await checkPrint(page,width);
      await page.reload();
      await page.waitForSelector('.print[aria-pressed=true]');
      await checkTrack(page,width,height);
      await page.getByLabel('Previous still').click();
      assert.equal(await page.locator('output').textContent(),'35 / 35');
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.locator('output').textContent(),'01 / 35');
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('.print[aria-pressed=true]').count(),0);
      assert.equal(await page.locator('.outgoing').count(),0);
      await page.getByLabel('Next still').click();
      await page.waitForFunction(()=>document.querySelector('.print[aria-pressed=true]').getBoundingClientRect().width>innerWidth*.27);
      if(width<768) await page.locator('.menu-toggle').click();
      await page.getByRole('link',{name:'Contact',exact:true}).click();
      await page.waitForSelector('.contact-page');
      await checkImages(page,'.contact-portrait img',1,'png');
      await page.evaluate(() => document.activeViewTransition?.finished);
      await checkTheme(page);
      if (width===390 || width===1440) {
        for (const path of ['film-01','film-02','film-03','photography']) {
          await page.goto('http://127.0.0.1:4321/'+path+'.html');
          await checkTheme(page);
          if (path==='photography') {
            await checkImages(page,'#gallery img',9,'jpg');
            await page.locator('#gallery button').first().click();
            await page.locator('dialog[open] img[src$="web/large/photo-01.png"]').evaluate(img=>img.decode());
            await page.keyboard.press('Escape');
          } else {
            await checkImages(page,'.film-poster img',1);
            await checkImages(page,'.still img',{'film-01':9,'film-02':11,'film-03':6}[path],'jpg');
            const full = await page.locator('.still img').evaluateAll(images=>images.map(img=>new URL(img.src).pathname));
            assert.deepEqual(full,full.map((_,i)=>'/web/large/'+path+'-still-'+String(i+1).padStart(2,'0')+'.png'));
          }
          if (path==='film-02') {
            await page.emulateMedia({reducedMotion:'reduce'});
            assert.equal(await page.locator('.still-open').count(),11);
            const additions = page.locator('.still:nth-child(n+8) img');
            assert.deepEqual(await additions.evaluateAll(imgs=>Promise.all(imgs.map(async img=>{
              const original = new Image();
              original.src = img.src;
              await original.decode();
              return [original.naturalWidth,original.naturalHeight];
            }))),Array(4).fill([2750,2160]));
            if (process.env.GITHUB_ACTIONS)
              await page.locator('.film-stills').screenshot({path:`previews/yonghe-${width}.png`});
            await page.locator('#still-08 button').click();
            for (const n of ['08','09','10','11']) {
              if (n!=='08') await page.keyboard.press('ArrowRight');
              await page.locator('dialog img[src$="/film-02-still-'+n+'.png"]').waitFor();
            }
            await page.keyboard.press('ArrowRight');
            await page.locator('dialog img[src$="/film-02-still-01.png"]').waitFor();
            await page.keyboard.press('Escape');
            await page.locator('dialog[open]').waitFor({state:'detached'});
          }
          if (path==='film-03') {
            await page.emulateMedia({reducedMotion:'reduce'});
            assert.equal(await page.locator('h1').textContent(),'什刹海');
            await checkShichahaiTitle(page.locator('h1'));
            assert.equal(await page.locator('iframe').getAttribute('data-src'),'https://www.youtube.com/embed/sko5taHRwlI?si=jfAh0fEgglH1tYJL');
            assert.equal(await page.locator('.still-open').count(),6);
            await page.locator('.still img').evaluateAll(images=>Promise.all(images.map(img=>img.decode())));
            if (process.env.GITHUB_ACTIONS) await page.screenshot({path:`previews/shichahai-${width}.png`,fullPage:true});
            await page.locator('.still-open').first().click();
            await page.locator('dialog[open]').waitFor();
            await page.keyboard.press('ArrowLeft');
            await page.locator('dialog img[src$="/film-03-still-06.png"]').waitFor();
            await page.keyboard.press('Escape');
            await page.locator('dialog[open]').waitFor({state:'detached'});
          }
          if (path.startsWith('film-')) await checkFilmLight(page,path,width);
        }
      }
      assert.deepEqual(errors,[]);
      await page.close();
      console.log(width,height,'passed');
    }
  } finally { await browser.close(); }
})();
