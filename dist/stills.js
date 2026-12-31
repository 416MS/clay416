(() => {
  const stage = document.querySelector('#prints');
  const counter = document.querySelector('.transport output');
  const [prev, next] = document.querySelectorAll('.transport button');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const menu = document.querySelector('#navigation');
  const number = n => String(n).padStart(2, '0');
  const series = (prefix, count, title) => Array.from({length: count}, (_, i) =>
    ({file: prefix + number(i + 1) + '.jpg', label: title + ' · ' + number(i + 1)}));
  const stills = [
    ...series('film-02-still-', 7, 'Yonghe Temple'),
    ...series('photo-', 9, 'Blue Vinyl'),
    ...series('film-01-still-', 9, 'Create a unique perfume')
  ];
  const wrap = n => (n % stills.length + stills.length) % stills.length;

  // Path keys: position along the loop, x%, y%, paper width%, yaw, shear, roll.
  const wide = [
    [0,-12,36,10,126,22,-16], [4,13,-16,10,127,21,-17],
    [5,111,-16,9,-50,-23,-18], [8,91,24,9,-48,-20,-14],
    [11,79,35,9,-54,0,-9], [14,68,33,9,-28,10,-12],
    [16,59,34,9,-8,12,-6], [18,54,41,9.6,0,2,0],
    [20,56,54,10,15,-14,0], [22,65,68,11.8,63,-18,-9],
    [23,74,76,13,98,-17,-8], [25,95,88,15,130,-4,16],
    [26,117,95,16,138,-4,16]
  ];
  const tall = [
    [0,-22,69,22,119,12,-5], [10,-22,69,22,119,12,-5],
    [13,11,77,23,48,14,-9], [15,30,79,25,12,9,-4],
    [18,52,73,24,-14,-8,5], [21,73,69,22,-37,-12,7],
    [23,90,72,21,-52,10,4], [26,122,82,22,-125,13,6]
  ];
  // Keep both ends of the return leg offscreen when the index wraps.
  function pose(t) {
    const path = portrait ? tall : wide;
    const key = path.findIndex(p => p[0] > t);
    const a = path[key-1], b = path[key];
    const f = (t-a[0]) / (b[0]-a[0]);
    return a.map((v,i) => v+(b[i]-v)*f);
  }

  const cards = stills.map(({file,label}, i) => {
    const button = document.createElement('button');
    button.className = file.startsWith('film-02') ? 'print temple' : 'print';
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-pressed','false');
    button.innerHTML = '<span class="paper"><img draggable="false" alt=""></span><span class="back"></span>';
    const img = button.querySelector('img');
    img.src = 'stills-small/' + file;
    button.addEventListener('click', event => {
      if (event.detail && dragged) return;
      select(i === selected ? -1 : i);
    });
    button.addEventListener('pointerenter', e => {
      if (e.pointerType === 'mouse' && !drag) { hover = i; wake(); }
    });
    button.addEventListener('pointerleave', () => {
      if (hover === i) { hover = -1; wake(); }
    });
    stage.append(button);
    return {button, img, lift:0, open:0};
  });

  let w, h, portrait, paper, heroX, heroY;
  let selected = -1, current = 0, hover = -1, drag, dragged = false;
  let offset = 18, target = 18, tiltX = 0, tiltY = 0, pitch = 0, yaw = 0;
  let frame, last = 0;
  function wake() {
    if (!frame) frame = requestAnimationFrame(render);
  }
  function resize() {
    w = stage.clientWidth;
    h = stage.clientHeight;
    portrait = h >= w;
    paper = portrait ? Math.min(.84*w,(.61*h-82)/1.07) : Math.min(.35*w,.61*h,(h-132)/1.07);
    heroX = w * (portrait ? .5 : .25);
    heroY = portrait ? (82+.61*h)/2 : Math.max(.502*h, .5*h+12);
    stage.style.setProperty('--paper', paper+'px');
    wake();
  }

  function select(index) {
    selected = index;
    if (index >= 0) {
      current = index;
      const full = new Image();
      full.onload = () => {
        if (selected === index) cards[index].img.src = full.src;
      };
      full.src = stills[index].file;
    }
    cards.forEach(({button},i) => {
      button.setAttribute('aria-pressed',String(i === selected));
      button.tabIndex = i === current ? 0 : -1;
    });
    counter.textContent = number(current+1)+' / '+number(cards.length);
    tiltX = tiltY = 0;
    wake();
  }

  function step(direction) {
    target -= direction;
    select(wrap(current + direction));
  }
  prev.onclick = () => step(-1);
  next.onclick = () => step(1);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !menu.classList.contains('open')) select(-1);
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    step(e.key === 'ArrowRight' ? 1 : -1);
    if (stage.contains(document.activeElement)) cards[current].button.focus({preventScroll:true});
  },true);

  function render(now) {
    frame = 0;
    const dt = Math.min(40,now-last);
    last = now;
    function ease(value, goal, duration) {
      if (reduced.matches || Math.abs(value-goal) < .001) return goal;
      wake();
      return goal+(value-goal)*Math.exp(-dt/duration);
    }
    offset = ease(offset,target,drag ? 46 : 145);
    pitch = ease(pitch,tiltX,110);
    yaw = ease(yaw,tiltY,110);
    cards.forEach((card,i) => {
      const {button,img} = card;
      const t = wrap(i+offset)*26/cards.length;
      const [,x,y,size,turn,shear,roll] = pose(t);
      card.open = ease(card.open,i === selected ? 1 : 0,145);
      card.lift = ease(card.lift,i === hover && !drag && i !== selected ? 1 : 0,90);
      const k = card.open*card.open*(3-2*card.open), r = 1-k;
      const width = Math.min(size*w/100,h*(portrait ? .17 : .28));
      const dx = x*w/100*r+heroX*k;
      const dy = y*h/100*r+heroY*k-4*k*r*paper*.13;
      const scale = width/paper*(1+.08*card.lift)*r+k;
      button.style.setProperty('--lift',(-42*card.lift*r)+'%');
      button.style.zIndex = i === selected ? 100 : k > .04 ? 80 : Math.round(1+2*t);
      button.style.transform = 'translate3d('+dx+'px,'+dy+'px,0) translate(-50%,-50%) scale('+scale+') '+
        'perspective(1600px) rotateZ('+(roll*r-12*k*r)+'deg) skewX('+shear*r+'deg) '+
        'rotateX('+(pitch*k-10*r)+'deg) rotateY('+(turn*r+yaw*k)+'deg)';
      if (k === 0 && !img.getAttribute('src').startsWith('stills-small/')) img.src = 'stills-small/'+stills[i].file;
    });
  }

  stage.addEventListener('wheel', e => {
    if (e.ctrlKey) return;
    e.preventDefault();
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    target -= Math.max(-2,Math.min(2,delta*(e.deltaMode ? .32 : .012)));
    wake();
  },{passive:false});
  stage.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    const button = e.target.closest('button');
    dragged = false;
    drag = {x:e.clientX,y:e.clientY,offset:target,button};
    (button || stage).setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', e => {
    if (!e.isPrimary) return;
    if (drag) {
      const x = e.clientX-drag.x, y = e.clientY-drag.y;
      if (Math.hypot(x,y)>7) dragged = true;
      if (dragged && drag.button !== cards[selected]?.button) {
        const delta = portrait ? x-y*.45 : y-x*.5;
        target = drag.offset + delta / Math.max(44,w*.05);
        wake();
      }
    } else if (e.pointerType === 'mouse') {
      const over = cards[selected]?.button.contains(e.target);
      tiltX = over ? (heroY-e.clientY)/paper*13 : 0;
      tiltY = over ? (e.clientX-heroX)/paper*16 : 0;
      wake();
    }
  });
  stage.addEventListener('pointerup', e => {
    if (!drag || !e.isPrimary) return;
    const dx = e.clientX-drag.x;
    if (drag.button === cards[selected]?.button && Math.abs(dx)>38) step(dx<0 ? 1 : -1);
    else if (dragged && drag.button && Math.hypot(e.clientX-heroX,e.clientY-heroY)<paper*.52)
      select(cards.findIndex(c=>c.button===drag.button));
    else if (dragged) target = Math.round(target);
    else if (!drag.button) select(-1);
    drag = null;
    wake();
  });
  stage.addEventListener('pointercancel', () => { drag = null; wake(); });
  window.addEventListener('resize',resize);
  resize();
  select(0);
})();
