const picker = document.querySelector('.menu-toggle select');
for (const link of document.querySelectorAll('#navigation a')) {
  const current = link.getAttribute('aria-current') === 'page';
  picker.add(new Option(link.textContent, link.href, current, current));
}

const currentIndex = picker.selectedIndex;
picker.addEventListener('change', () => {
  const destination = picker.value;
  picker.selectedIndex = currentIndex;
  location.assign(destination);
});
