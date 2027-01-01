const player = document.querySelector('.film-player');
const iframe = player.querySelector('iframe');

function updateLight(state) {
  if (state !== YT.PlayerState.BUFFERING)
    player.classList.toggle('has-ambience',state === YT.PlayerState.PLAYING);
}

player.querySelector('.film-poster').addEventListener('click', () => {
  iframe.src = iframe.dataset.src + '&autoplay=1&playsinline=1&rel=0&enablejsapi=1&origin='
    + encodeURIComponent(location.origin);
  player.classList.add('is-playing');
  iframe.focus();

  window.onYouTubeIframeAPIReady = () => {
    new YT.Player(iframe,{events:{
      onReady: event => updateLight(event.target.getPlayerState()),
      onStateChange: event => updateLight(event.data),
      onError: () => player.classList.remove('has-ambience')
    }});
  };
  const api = document.createElement('script');
  api.src = 'https://www.youtube.com/iframe_api';
  document.head.append(api);
},{once:true});
