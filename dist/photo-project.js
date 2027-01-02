const gallery = document.querySelector('#gallery');
const viewer = document.querySelector('#viewer');
const motion = photoViewerMotion(viewer);
let current = 0;

photos.forEach((photo, index) => {
  const figure = document.createElement('figure');
  figure.className = 'photo';
  const button = document.createElement('button');
  button.setAttribute('aria-label', `View ${photo.title}`);
  const image = document.createElement('img');
  setGridImage(image, photo.url, index === 0, 'jpg');
  image.alt = photo.alt;
  image.width = 1600;
  image.height = 1067;
  button.append(image);
  button.addEventListener('click', () => {
    show(index);
    motion.open();
  });
  const caption = document.createElement('figcaption');
  const title = document.createElement('h3');
  title.textContent = `${photo.title} / Clay_416`;
  title.tabIndex = 0;
  title.setAttribute('role', 'button');
  title.setAttribute('aria-label', `View ${photo.title}`);
  title.addEventListener('click', () => button.click());
  title.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      button.click();
    }
  });
  const credit = document.createElement('span');
  credit.className = 'credit';
  credit.textContent = 'Clay_416';
  caption.append(title, credit);
  figure.append(button, caption);
  gallery.append(figure);
});

function show(index) {
  current = (index + photos.length) % photos.length;
  const photo = photos[current];
  document.querySelector('#large-image').src = 'web/large/' + photo.url.replace(/\.jpg$/, '.png');
  document.querySelector('#large-image').alt = photo.alt;
  document.querySelector('#caption').textContent = `${photo.title} — Clay_416 · ${current + 1} / ${photos.length}`;
}

document.querySelector('.close').addEventListener('click', () => motion.close());
document.querySelector('.previous').addEventListener('click', () => motion.change(-1, () => show(current - 1)));
document.querySelector('.next').addEventListener('click', () => motion.change(1, () => show(current + 1)));
viewer.addEventListener('close', () => document.body.classList.remove('viewing'));
viewer.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft') { event.preventDefault(); motion.change(-1, () => show(current - 1)); }
  if (event.key === 'ArrowRight') { event.preventDefault(); motion.change(1, () => show(current + 1)); }
});
