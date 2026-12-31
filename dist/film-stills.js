const stills=document.querySelectorAll('.still');
const reveal=new IntersectionObserver((entries)=>{entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('is-visible');reveal.unobserve(entry.target)}})},{threshold:.12});
stills.forEach(still=>reveal.observe(still));

// Reuse the site's full-size photo viewer for each film's stills.
const images = [...document.querySelectorAll('.still img')];
if (images.length) {
  const viewer = document.createElement('dialog');
  viewer.setAttribute('aria-label', 'Photo viewer');
  viewer.innerHTML = '<button class="close" aria-label="Close photo viewer">Close ×</button><button class="previous" aria-label="Previous photo">←</button><figure><img alt=""><figcaption></figcaption></figure><button class="next" aria-label="Next photo">→</button>';
  document.body.append(viewer);
  const motion = photoViewerMotion(viewer);
  let current = 0;
  function show(index) {
    current = (index + images.length) % images.length;
    const image = images[current];
    const large = viewer.querySelector('img');
    large.src = image.src;
    large.alt = image.alt;
    viewer.querySelector('figcaption').textContent = `${image.alt} · ${current + 1} / ${images.length}`;
  }
  images.forEach((image, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'still-open';
    button.setAttribute('aria-label', `View ${image.alt}`);
    image.replaceWith(button);
    button.append(image);
    button.addEventListener('click', () => {
      show(index);
      motion.open();
    });
  });
  viewer.querySelector('.close').addEventListener('click', () => motion.close());
  viewer.querySelector('.previous').addEventListener('click', () => motion.change(-1, () => show(current - 1)));
  viewer.querySelector('.next').addEventListener('click', () => motion.change(1, () => show(current + 1)));
  viewer.addEventListener('close', () => document.body.classList.remove('viewing'));
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      const direction = event.key === 'ArrowLeft' ? -1 : 1;
      motion.change(direction, () => show(current + direction));
    }
  });
}
