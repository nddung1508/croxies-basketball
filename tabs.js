// tabs: which way the next page wipes in, a ball sound, and glass that bends what is behind it
const tabs = ['/', '/croxies', '/thanh-vien', '/east-river'], place = url => url ? tabs.indexOf(new URL(url).pathname) : -1;
const quiet = () => localStorage.getItem('quiet') === '1';
let audio;

// a short filtered burst of noise: from and to in Hz
function hiss(at, long, from, to, loud) {
  const noise = new AudioBuffer({ length: audio.sampleRate * long, sampleRate: audio.sampleRate }), wave = noise.getChannelData(0);
  for (let i = 0; i < wave.length; i++) wave[i] = Math.random() * 2 - 1;
  const source = new AudioBufferSourceNode(audio, { buffer: noise }), band = new BiquadFilterNode(audio, { type: 'bandpass', frequency: from, Q: 1.2 }), gain = new GainNode(audio, { gain: .0001 });
  band.frequency.exponentialRampToValueAtTime(to, at + long);
  gain.gain.setValueAtTime(.0001, at);
  gain.gain.exponentialRampToValueAtTime(loud, at + long * .25);
  gain.gain.exponentialRampToValueAtTime(.0001, at + long);
  source.connect(band).connect(gain).connect(audio.destination);
  source.start(at);
}
function bounce() {
  const at = audio.currentTime, thump = new OscillatorNode(audio, { frequency: 190 }), gain = new GainNode(audio, { gain: .5 });
  thump.frequency.exponentialRampToValueAtTime(62, at + .09);
  gain.gain.setValueAtTime(.5, at);
  gain.gain.exponentialRampToValueAtTime(.0001, at + .16);
  thump.connect(gain).connect(audio.destination);
  thump.start(at);
  thump.stop(at + .17);
  hiss(at, .03, 1800, 900, .18);
}
const swish = () => hiss(audio.currentTime + .08, .34, 2200, 5200, .16);

addEventListener('pagereveal', event => {
  const from = window.navigation?.activation?.from?.url ?? document.referrer;
  if (event.viewTransition?.types && place(from) > place(location.href)) event.viewTransition.types.add('back');
});

addEventListener('DOMContentLoaded', () => {
  const nav = document.querySelector('header nav');

  // the ball bounces under the finger; the net swishes on the next page, where the browser lets a new page speak
  if (sessionStorage.getItem('swish') && !quiet()) {
    audio = new AudioContext();
    if (audio.state === 'running') swish();
  }
  sessionStorage.removeItem('swish');
  const press = event => {
    const tab = event.target.closest('a');
    if (!tab || quiet() || event.button) return;
    audio ??= new AudioContext();
    audio.resume().then(bounce);
    if (!tab.ariaCurrent) sessionStorage.setItem('swish', '1');
  };
  // a mouse may speak as it goes down, a finger only once it lifts
  nav.addEventListener('pointerdown', event => event.pointerType === 'mouse' && press(event));
  nav.addEventListener('click', event => event.pointerType !== 'mouse' && press(event));

  const button = document.createElement('button'), label = () => button.textContent = quiet() ? 'Bật tiếng' : 'Tắt tiếng';
  button.type = 'button';
  button.onclick = () => { localStorage.setItem('quiet', quiet() ? '0' : '1'); label(); };
  label();
  document.querySelector('footer nav').append(button);

  // only Chromium can bend a backdrop, and it is kept off phones to spare them the work
  if (!navigator.userAgentData || !matchMedia('(hover: hover)').matches) return;
  new ResizeObserver(() => {
    const width = nav.offsetWidth, height = nav.offsetHeight, round = height / 2, rim = 14;
    const canvas = Object.assign(document.createElement('canvas'), { width, height }), pen = canvas.getContext('2d'), map = pen.createImageData(width, height);
    for (let y = 0, i = 0; y < height; y++) for (let x = 0; x < width; x++, i += 4) {
      const dx = x - Math.min(width - round, Math.max(round, x)), dy = y - round, far = Math.hypot(dx, dy) || 1, bend = Math.max(0, 1 - (round - far) / rim) ** 2;
      map.data.set([128 - dx / far * bend * 127, 128 - dy / far * bend * 127, 128, 255], i);
    }
    pen.putImageData(map, 0, 0);
    document.getElementById('bend')?.closest('svg').remove();
    nav.insertAdjacentHTML('beforeend', `<svg width="0" height="0" aria-hidden="true"><filter id="bend" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feImage href="${canvas.toDataURL()}" width="${width}" height="${height}" result="map"/><feDisplacementMap in="SourceGraphic" in2="map" scale="46" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`);
  }).observe(nav);
  nav.classList.add('bend');
});
