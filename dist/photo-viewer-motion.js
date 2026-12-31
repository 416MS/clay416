function photoViewerMotion(viewer) {
  let closing = false;
  let switching = false;
  const smooth = () => matchMedia('(max-width:767px)').matches && !matchMedia('(prefers-reduced-motion:reduce)').matches;
  const ease = 'cubic-bezier(.22,1,.36,1)';
  function open() {
    viewer.classList.remove('viewer-closing');
    viewer.showModal();
    document.body.classList.add('viewing');
    if (!smooth()) return;
    viewer.classList.add('viewer-motion');
    viewer.animate([{opacity:0},{opacity:1}], {duration:450,easing:ease});
    viewer.querySelector('figure').animate([
      {opacity:0,transform:'translateY(12px) scale(.94)'},
      {opacity:1,transform:'translateY(0) scale(1)'}
    ], {duration:650,easing:ease});
  }
  async function close() {
    if (closing || !viewer.open) return;
    if (!smooth()) { viewer.close(); return; }
    closing = true;
    viewer.classList.add('viewer-closing');
    viewer.querySelector('figure').animate([
      {transform:'translateY(0) scale(1)'},
      {transform:'translateY(8px) scale(.97)'}
    ], {duration:400,easing:ease});
    await viewer.animate([{opacity:1},{opacity:0}], {duration:400,easing:'ease-in-out'}).finished;
    viewer.close();
    viewer.classList.remove('viewer-closing');
    closing = false;
  }
  async function change(direction, update) {
    if (closing || switching || !viewer.open) return;
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) { update(); return; }
    switching = true;
    const figure = viewer.querySelector('figure');
    const image = viewer.querySelector('img');
    const bounds = image.getBoundingClientRect();
    const outgoing = image.cloneNode();
    outgoing.removeAttribute('id');
    outgoing.setAttribute('aria-hidden', 'true');
    Object.assign(outgoing.style, {
      position:'fixed',left:bounds.left+'px',top:bounds.top+'px',
      width:bounds.width+'px',height:bounds.height+'px',
      margin:'0',objectFit:'contain',pointerEvents:'none',zIndex:'1'
    });
    viewer.append(outgoing);
    figure.style.opacity = '0';
    try {
      update();
      await image.decode().catch(() => {});
      if (closing || !viewer.open) return;
      const incoming = figure.animate([
        {opacity:0,transform:`translateX(${direction * 6}px) scale(1.012)`},
        {opacity:1,transform:'translateX(0) scale(1)'}
      ], {duration:720,easing:'cubic-bezier(.25,.1,.25,1)'});
      figure.style.opacity = '';
      await Promise.all([
        incoming.finished,
        outgoing.animate([{opacity:1},{opacity:0}],
          {duration:600,easing:'ease-in-out',fill:'forwards'}).finished
      ]);
    } finally {
      outgoing.remove();
      figure.style.opacity = '';
      switching = false;
    }
  }

  ['previous', 'next'].forEach(name => {
    viewer.querySelector('.' + name).innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5"/></svg>';
  });
  viewer.addEventListener('cancel' , event => { event.preventDefault(); close(); });
  return {open, close, change};
}
