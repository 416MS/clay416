const player = document.querySelector('.film-player');
const iframe = player.querySelector('iframe');

function updateLight(state) {
  if (state !== YT.PlayerState.BUFFERING)
    player.classList.toggle('has-ambience',state === YT.PlayerState.PLAYING);
}

player.querySelector('.film-poster').addEventListener('click', () => {
  // Use the frame's luminance as the opacity of a diffuse amber light behind it.
  const spread = player.clientWidth * .18;
  player.insertAdjacentHTML('afterend',`
    <svg aria-hidden="true" width="0" height="0" style="position:absolute">
      <defs>
        <filter id="film-ambient" x="-55%" y="-65%" width="210%" height="240%"
                color-interpolation-filters="sRGB">
          <feColorMatrix values="0 0 0 0 1
                                 0 0 0 0 .65
                                 0 0 0 0 .36
                                 .17 .57 .06 0 0"/>
          <feGaussianBlur stdDeviation="${spread}"/>
          <feOffset dy="${spread * .25}" result="light"/>
          <feMerge>
            <feMergeNode in="light"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>
      </defs>
    </svg>`);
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
