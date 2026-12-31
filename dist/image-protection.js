// Discourage direct saving; displayed images can still be captured.
['contextmenu', 'dragstart'].forEach(type => {
  document.addEventListener(type, event => {
    if (event.target instanceof Element && event.target.closest('img')) {
      event.preventDefault();
    }
  });
});
