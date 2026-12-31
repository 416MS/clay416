const toggle = document.querySelector('.menu-toggle');
const navigation = document.querySelector('#navigation');

// Bend the backdrop along the rounded rim. The text stays on a separate layer.
function addMenuLens() {
  if (!CSS.supports('backdrop-filter', 'url(#menu-lens)')) return;
  const w = navigation.offsetWidth, h = navigation.offsetHeight;
  const radius = parseFloat(getComputedStyle(navigation).borderRadius);
  const map = document.createElement('canvas');
  map.width = w * 2;
  map.height = h * 2;
  const ctx = map.getContext('2d');
  const pixels = ctx.createImageData(map.width, map.height);
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const u = (x + .5 - w) / 2, v = (y + .5 - h) / 2;
      const dx = Math.sign(u) * Math.max(0, Math.abs(u) - w / 2 + radius);
      const dy = Math.sign(v) * Math.max(0, Math.abs(v) - h / 2 + radius);
      const r = Math.hypot(dx, dy);
      const bend = Math.max(0, 1 - (radius - r) / 12) ** 2 / (r || 1);
      const i = 4 * (y * map.width + x);
      pixels.data[i] = 127.5 - 127.5 * dx * bend;
      pixels.data[i + 1] = 127.5 - 127.5 * dy * bend;
      pixels.data[i + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  // Only the rim has nonzero displacement. Split wavelengths there, then recombine.
  const channels = [38, 40, 42].map((scale, i) => `
    <feDisplacementMap in="SourceGraphic" in2="map" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/>
    <feColorMatrix values="${i===0?1:0} 0 0 0 0  0 ${i===1?1:0} 0 0 0  0 0 ${i===2?1:0} 0 0  0 0 0 1 0" result="channel${i}"/>
  `).join('');
  navigation.insertAdjacentHTML('afterend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true">
    <filter id="menu-lens" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feImage href="${map.toDataURL()}" width="${w}" height="${h}" result="map"/>
      ${channels}
      <feBlend in="channel0" in2="channel1" mode="screen" result="rg"/>
      <feBlend in="rg" in2="channel2" mode="screen"/>
    </filter>
  </svg>`);
  navigation.style.setProperty('--lens', 'url(#menu-lens)');
}

function setMenu(open) {
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  navigation.classList.toggle('open', open);
}

toggle.addEventListener('click', addMenuLens, {once:true});
toggle.addEventListener('click', () => setMenu(!navigation.classList.contains('open')));
navigation.querySelectorAll('a').forEach(a => a.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && navigation.classList.contains('open')) {
    setMenu(false);
    toggle.focus();
  }
});
