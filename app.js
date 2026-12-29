// The <progress> element in index.html is the only place the amount is stored.
const bar = document.querySelector('progress');
document.querySelector('#raised').textContent = bar.value;
document.querySelector('#target').textContent = bar.max;
const run = document.querySelector('.run');
run.style.setProperty('--tiles', bar.max);
run.style.setProperty('--share', bar.value / bar.max);
requestAnimationFrame(() => run.style.setProperty('--done', bar.value / bar.max)); // next frame, so the ball rolls in
document.querySelector('#left').textContent = Math.max(0, bar.max - bar.value);

const copy = document.querySelector('#copy');
copy.addEventListener('click', async () => {
  const status = document.querySelector('#copy-status');
  // In-app browsers (Facebook, Zalo) can block the clipboard API: fall back to copying the selected number.
  const copied = await navigator.clipboard?.writeText(copy.dataset.account).then(() => true, () => false) || copySelected();
  status.textContent = copied ? 'Đã sao chép số tài khoản.' : 'Chưa sao chép được. Hãy nhấn giữ số tài khoản để chép.';
});

function copySelected() {
  getSelection().selectAllChildren(document.querySelector('.account'));
  return document.execCommand('copy');
}
