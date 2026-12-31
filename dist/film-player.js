document.querySelectorAll('.film-player').forEach(player => {
  const poster = player.querySelector('.film-poster');
  const iframe = player.querySelector('iframe');
  poster.addEventListener('click', () => {
    if (player.classList.contains('is-playing')) return;
    iframe.src = iframe.dataset.src + '&autoplay=1&playsinline=1&rel=0';
    player.classList.add('is-playing');
    iframe.focus();
  });
});
