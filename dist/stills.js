(() => {
  const stage = document.querySelector('#prints');
  const flipButton = document.querySelector('.flip-print');
  const counter = document.querySelector('.transport output');
  const [prev, next] = document.querySelectorAll('.transport button');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const coarse = matchMedia('(pointer: coarse)');
  const menu = document.querySelector('#navigation');
  const number = n => String(n).padStart(2, '0');
  const series = (prefix, count, title, year, href) => Array.from({length: count}, (_, i) => ({
    file: prefix + number(i + 1) + '.jpg', label: title + ' · ' + number(i + 1),
    title, href, stamp: year + '   ' + number(i + 1) + ' / ' + number(count)
  }));
  const stills = [
    ...series('film-03-still-', 6, '什刹海', 2025, 'film-03.html'),
    ...series('film-02-still-', 11, 'Yonghe Temple', 2025, 'film-02.html'),
    ...series('photo-', 9, 'Blue Vinyl', 2026, 'photography.html'),
    ...series('film-01-still-', 9, 'Create a unique perfume', 2026, 'film-01.html')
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

  const cards = stills.map(({file,label,title,href,stamp}, i) => {
    const mount = document.createElement('div');
    mount.className = 'mount';
    const button = document.createElement('button');
    button.className = 'print';
    button.tabIndex = -1;
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-pressed','false');
    button.innerHTML = '<span class="paper"><span class="exposure"><span class="image-well"><img draggable="false" alt=""></span></span></span><span class="back" aria-hidden="true"></span>';
    const back = button.querySelector('.back');
    back.dataset.stamp = stamp;
    const link = document.createElement('a');
    link.className = 'print-project';
    link.href = href;
    if (title === '什刹海') link.lang = 'zh-CN';
    link.textContent = title;
    link.tabIndex = -1;
    link.addEventListener('click', e => {
      if (e.detail && dragged) e.preventDefault();
    });
    const light = document.createElement('span');
    light.className = 'reflection';
    button.querySelector('.paper').append(light);
    const img = button.querySelector('img');
    img.fetchPriority = i === 0 ? 'high' : 'low';
    img.src = 'stills-small/' + file;
    button.addEventListener('click', event => {
      if (event.detail && dragged) return;
      if (i !== selected) select(i);
      else if (flipped) turnPrint(false);
      else immerse(!immersive);
    });
    button.addEventListener('pointerenter', e => {
      if (e.pointerType === 'mouse' && !drag) { hover = i; wake(); }
    });
    button.addEventListener('pointerleave', () => {
      if (hover === i) { hover = -1; wake(); }
    });
    mount.append(button,link);
    stage.append(mount);
    return {mount, button, img, light, back, link, face:button.querySelector('.paper'), lift:0, open:0};
  });

  let w, h, portrait, paper, heroX, heroY;
  let selected = -1, current = 0, hover = -1, drag, dragged = false;
  const anchor = Math.round(18 * cards.length / 26);
  let offset = anchor, target = anchor, tiltX = 0, tiltY = 0, pitch = 0, yaw = 0;
  let immersive = false, zoom = 0, flipped = false, flip = 0;
  let scrubbing = false, wheelEnd, fullTimer, glide;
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
    cards.forEach(card => { card.parked = false; });
    wake();
  }

  function immerse(on) {
    immersive = on;
    document.body.classList.toggle('immersive',on);
    tiltX = tiltY = 0;
    cards[current].button.focus({preventScroll:true});
    loadFull(0);
    wake();
  }

  function turnPrint(on) {
    flipped = on;
    tiltX = tiltY = 0;
    const {button,link} = cards[current];
    link.tabIndex = on ? 0 : -1;
    button.setAttribute('aria-label',stills[current].label + (on ? ' · '+stills[current].stamp+' · Show front' : ''));
    button.focus({preventScroll:true});
    wake();
  }
  flipButton.onclick = () => turnPrint(true);

  function dissolve(from, to, fromTrack) {
    const fading = from.face.querySelectorAll('.outgoing');
    const previous = from.face.firstElementChild;
    const thumbnail = previous.cloneNode(true);
    from.img = thumbnail.querySelector('img');
    from.face.prepend(thumbnail);
    previous.classList.add('outgoing');
    // Carry unfinished fades across fast swipes in their original stacking order.
    to.face.append(previous, ...fading);
    for (const layer of fading) {
      for (const fade of layer.getAnimations()) fade.playbackRate = 2;
    }
    const duration = fromTrack ? (fading.length ? 210 : 420) : 680;
    previous.animate([{opacity:1},{opacity:0}],{
      duration, easing:'cubic-bezier(.37,.06,.23,1)',fill:'forwards'
    }).onfinish = () => previous.remove();
    if (!fromTrack) {
      to.img.animate([{transform:'scale(1.028)'},{transform:'scale(1)'}],{
        duration:1050, easing:'cubic-bezier(.18,.65,.22,1)'
      });
    }
  }

  function loadFull(delay) {
    clearTimeout(fullTimer);
    const index = selected;
    if (index < 0 || glide || (drag?.touch && dragged)) return;
    const width = (immersive ? focusedWidth() : paper) * devicePixelRatio <= 720 ? 720 : 1280;
    const src = cards[index].img.getAttribute('src');
    if (!src.startsWith('stills-small/') && (width === 720 || src.includes('/1280/'))) return;
    fullTimer = setTimeout(() => {
      const full = new Image();
      full.fetchPriority = 'high';
      full.src = 'web/' + width + '/' + stills[index].file;
      full.decode().then(() => {
        if (selected === index && cards[index].img.getAttribute('src') === src && !glide && !(drag?.touch && dragged)) cards[index].img.src = full.src;
      }).catch(() => {}); // Keep the preview if the full image is unavailable.
    }, delay);
  }

  function select(index, fromTrack = false) {
    if (flipped) turnPrint(false);
    flip = 0;
    if (!fromTrack) {
      clearTimeout(wheelEnd);
      glide = null;
      scrubbing = false;
      // Take the shortest route to the same slot, including across the loop boundary.
      const slot = anchor - (index < 0 ? current : index);
      target = slot + Math.round((offset-slot)/cards.length)*cards.length;
    }
    if (selected >= 0 && index >= 0 && selected !== index) {
      cards[index].open = cards[selected].open;
      cards[selected].open = 0;
      if (!reduced.matches && !(fromTrack && (drag?.touch || glide))) dissolve(cards[selected],cards[index],fromTrack);
    } else if (index < 0) {
      stage.querySelectorAll('.outgoing').forEach(layer=>layer.remove());
    }
    if (selected >= 0) cards[selected].button.setAttribute('aria-pressed','false');
    cards[current].button.tabIndex = -1;
    selected = index;
    if (index >= 0) current = index;
    loadFull(fromTrack ? 120 : 0);
    if (selected >= 0) {
      cards[selected].button.setAttribute('aria-pressed','true');
      cards[selected].mount.append(flipButton);
    }
    cards[current].button.tabIndex = 0;
    counter.textContent = number(current+1)+' / '+number(cards.length);
    tiltX = tiltY = 0;
    wake();
  }

  function step(direction) {
    select(wrap(current + direction));
  }
  prev.onclick = () => step(-1);
  next.onclick = () => step(1);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !menu.classList.contains('open')) {
      if (immersive) immerse(false);
      else if (flipped) turnPrint(false);
      else select(-1);
    }
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    step(e.key === 'ArrowRight' ? 1 : -1);
    if (stage.contains(document.activeElement)) cards[current].button.focus({preventScroll:true});
  },true);

  function focusedWidth() {
    return Math.min(w*.94,h*.9/1.045);
  }

  function render(now) {
    frame = 0;
    const dt = Math.min(40,now-last);
    last = now;
    function ease(value, goal, duration) {
      if (reduced.matches || Math.abs(value-goal) < .001) return goal;
      wake();
      return goal+(value-goal)*Math.exp(-dt/duration);
    }
    if (glide) {
      const p = reduced.matches ? 1 : Math.max(0,Math.min(1,(now-glide.start)/glide.duration));
      offset = target + (glide.from-target)*(1-p)**3;
      if (p < 1) wake();
    } else {
      offset = drag?.touch && scrubbing ? target : ease(offset,target,scrubbing ? 50 : 145);
    }
    if (scrubbing) {
      const index = wrap(anchor - Math.round(offset));
      if (index !== selected) select(index,true);
      if (!drag && offset === target && Number.isInteger(target)) {
        scrubbing = false;
        if (glide) {
          glide = null;
          loadFull(80);
        }
      }
    }
    zoom = ease(zoom,immersive ? 1 : 0,105);
    const goal = flipped ? 1 : 0;
    if (flip !== goal) {
      flip += Math.sign(goal-flip)*Math.min(Math.abs(goal-flip),reduced.matches ? 1 : dt/460);
      wake();
    }
    const turnAngle = 180*flip*flip*(3-2*flip);
    pitch = ease(pitch,tiltX,110);
    yaw = ease(yaw,tiltY,110);
    const zoomScale = 1+zoom*(focusedWidth()/paper-1);
    cards.forEach((card,i) => {
      const {button,img,mount} = card;
      const t = wrap(i+offset)*26/cards.length;
      // The first segment of the portrait loop is stationary and offscreen.
      const parked = portrait && t <= 10 && !card.open && i !== selected && !card.lift;
      if (parked && card.parked) return;
      card.parked = parked;
      const [,x,y,size,turn,shear,roll] = pose(t);
      card.open = ease(card.open,i === selected ? 1 : 0,145);
      card.lift = ease(card.lift,i === hover && !drag && i !== selected ? 1 : 0,90);
      const k = card.open*card.open*(3-2*card.open), r = 1-k;
      const width = Math.min(size*w/100,h*(portrait ? .17 : .28));
      const dx = x*w/100*r+(heroX+zoom*(w/2-heroX))*k;
      const dy = y*h/100*r+(heroY+zoom*(h/2-heroY))*k-4*k*r*paper*.13;
      // Rasterize touch thumbnails at a fraction of the full print size.
      const small = coarse.matches && k === 0 && i !== selected;
      if (card.small !== small) {
        button.classList.toggle('small',small);
        card.small = small;
      }
      const scale = (width/paper*(1+.08*card.lift)*r+k*zoomScale)*(small ? 3 : 1);
      // Project one flat sheet, switching faces as it turns edge-on.
      const angle = turn*r+yaw*k+(i === selected ? turnAngle : 0);
      const reverse = Math.abs(angle)>90;
      const rotation = reverse ? angle-Math.sign(angle)*180 : angle;
      button.classList.toggle('reverse',reverse);
      const side = reverse ? card.back : card.face;
      if (card.light.parentNode !== side) side.append(card.light);
      if (!coarse.matches) {
        const edge = 1.15/scale;
        button.style.setProperty('--edge-y',Math.round(edge)+'px');
        button.style.setProperty('--edge-x',Math.round(edge/Math.max(.1,Math.abs(Math.cos(angle*Math.PI/180))))+'px');
      }
      if (i === selected) {
        // Move the sheen across the paper, leaving the photograph untouched.
        const x = Math.sin(rotation*Math.PI/180)*68;
        const y = Math.sin(pitch*Math.PI/180)*54;
        card.light.style.transform = 'translate3d('+x.toFixed(2)+'%,'+y.toFixed(2)+'%,0)';
      } else if (card.light.style.transform) card.light.style.transform = '';
      if (dark.matches && !parked) {
        // Project the bottom-centre light onto the visible side of the print.
        const lx = (.5*w-dx)/w, ly = 1.08-dy/h;
        const turnRad = rotation*Math.PI/180;
        const facing = Math.max(0,Math.cos(turnRad-Math.atan2(lx,ly)));
        const strength = facing/(1+6*lx*lx+5*ly*ly);
        card.light.style.opacity = Math.min(1,1.5*strength).toFixed(2);
      }
      if (!dark.matches && card.light.style.opacity) card.light.style.opacity = '';
      if (!coarse.matches) button.style.setProperty('--lift',(-42*card.lift*r)+'%');
      mount.style.zIndex = i === selected ? 100 : k > .04 ? 80 : Math.round(1+2*t);
      mount.style.transform = 'translate3d('+dx+'px,'+dy+'px,0) translate(-50%,-50%) scale('+scale+') '+
        'perspective('+(small ? 1600/3 : 1600)+'px) rotateZ('+(roll*r-12*k*r)+'deg) skewX('+shear*r+'deg) '+
        'rotateX('+(pitch*k-10*r)+'deg) rotateY('+rotation+'deg)';
      if (k === 0 && !img.getAttribute('src').startsWith('stills-small/')) img.src = 'stills-small/'+stills[i].file;
    });
  }

  function snap() {
    target = Math.round(target);
    wake();
  }
  function releaseTouch(now) {
    // Measure speed in prints/ms. Let a pause before release cancel the flick.
    const idle = Math.max(0,now-drag.time-24);
    const speed = drag.velocity * Math.max(0,1-idle/80);
    // Slow drags stop close to the finger. Faster flicks lose speed more gradually.
    const coast = 80 + 175*(1-Math.exp(-Math.abs(speed)/.016));
    const travel = reduced.matches || Math.abs(speed)<.003 ? 0 : Math.max(-8,Math.min(8,speed*coast));
    const from = target;
    target = Math.round(from + travel);
    // Match the initial slope of the cubic to the finger, then settle on a whole print.
    const duration = travel ? Math.min(800,Math.max(180,3*Math.abs((target-from)/speed))) : 180;
    glide = {from,start:now,duration};
  }
  stage.addEventListener('wheel', e => {
    if (e.ctrlKey || drag) return;
    e.preventDefault();
    if (glide) { glide = null; target = offset; }
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    scrubbing = true;
    target -= Math.max(-2,Math.min(2,delta*(e.deltaMode ? .32 : .012)));
    clearTimeout(wheelEnd);
    wheelEnd = setTimeout(snap,110);
    wake();
  },{passive:false});
  stage.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || e.target.closest('.flip-print')) return;
    const button = e.target.closest('button,.print-project');
    dragged = false;
    clearTimeout(wheelEnd);
    const caught = !!glide;
    if (caught) { glide = null; target = offset; }
    drag = {touch:e.pointerType === 'touch',x:e.clientX,y:e.clientY,offset:target,
      button,hero:cards[selected]?.mount.contains(button),caught,time:e.timeStamp,velocity:0};
    (button || stage).setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', e => {
    if (!e.isPrimary) return;
    if (drag) {
      const x = e.clientX-drag.x, y = e.clientY-drag.y;
      if (drag.hero && !reduced.matches) {
        tiltX = Math.max(-4,Math.min(4,-y*.045));
        tiltY = Math.max(-6,Math.min(6,x*.065));
        wake();
      }
      if (!dragged && Math.hypot(x,y)>7) {
        dragged = true;
        if (drag.touch) {
          clearTimeout(fullTimer);
          stage.querySelectorAll('.outgoing').forEach(layer=>layer.remove());
        }
      }
      if (dragged) {
        scrubbing = true;
        const delta = portrait ? x-y*.45 : y-x*.5;
        const next = drag.offset + (drag.hero ? x / Math.max(76,paper*.34) : delta / Math.max(44,w*.05));
        if (drag.touch) {
          const dt = Math.max(1,e.timeStamp-drag.time);
          const speed = (next-target)/dt;
          if (speed*drag.velocity < 0) drag.velocity = 0;
          drag.velocity += (speed-drag.velocity)*(1-Math.exp(-dt/42));
          drag.time = e.timeStamp;
        }
        target = next;
        wake();
      }
    } else if (e.pointerType === 'mouse') {
      const over = !reduced.matches && cards[selected]?.mount.contains(e.target);
      tiltX = over ? (heroY-e.clientY)/paper*13 : 0;
      tiltY = over ? (e.clientX-heroX)/paper*16 : 0;
      wake();
    }
  });
  stage.addEventListener('pointerup', e => {
    if (!drag || !e.isPrimary) return;
    const touch = drag.touch;
    tiltX = tiltY = 0;
    if (dragged && !drag.hero && drag.button && Math.hypot(e.clientX-heroX,e.clientY-heroY)<paper*.52)
      select(cards.findIndex(c=>c.button===drag.button));
    else if (touch && dragged) releaseTouch(e.timeStamp);
    else if (dragged || drag.caught) { dragged = true; snap(); }
    else if (!drag.button) {
      if (immersive) immerse(false);
      else select(-1);
    }
    drag = null;
    if (touch && dragged && !glide) loadFull(120);
    wake();
  });
  stage.addEventListener('pointercancel', () => { drag = null; tiltX = tiltY = 0; snap(); loadFull(120); });
  window.addEventListener('resize',resize);
  dark.addEventListener('change',wake);
  resize();
  select(0);
})();
