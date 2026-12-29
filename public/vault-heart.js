(() => {
  'use strict';
  const heart = document.getElementById('vaultHeart');
  if (!heart) return;
  let taps = [];
  heart.addEventListener('click', () => {
    const now = performance.now();
    taps = taps.filter(time => now - time <= 1000);
    taps.push(now);
    if (taps.length === 3) {
      taps = [];
      location.assign('/private-vault');
    }
  });
})();
