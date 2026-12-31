'use strict';
const $ = id => document.getElementById(id);
const stage = $('stage');
const video = document.querySelector('video');
const clips = [...document.querySelectorAll('.clip')];
const seek = $('seek');
const volume = $('volume');
const rate = $('rate');
let active = -1;
let idleTimer, toastTimer;

function icon(id, source, label) {
  const button = $(id);
  button.querySelector('use').setAttribute('href', '#' + source);
  button.title = label;
  button.setAttribute('aria-label', label);
}
function theme(dark) {
  document.documentElement.classList.toggle('dark', dark);
  icon('theme', dark ? 'sun' : 'moon', dark ? '切换浅色模式' : '切换深色模式');
}
try { theme(localStorage.getItem('theme') === 'dark'); } catch {}
$('theme').onclick = () => {
  const dark = !document.documentElement.classList.contains('dark');
  theme(dark);
  try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch {}
};

function clock(seconds) {
  return [Math.floor(seconds / 60), Math.floor(seconds % 60)]
    .map(n => String(n).padStart(2, '0')).join(':');
}
function fill(slider) {
  slider.style.setProperty('--pos', (slider.value / slider.max * 100) + '%');
}
function timeline() {
  const time = video.currentTime;
  seek.value = time;
  fill(seek);
  $('now').textContent = clock(time);
  seek.setAttribute('aria-valuetext', clock(time) + ' / ' + $('total').textContent);
}
video.ontimeupdate = timeline;
video.onloadedmetadata = () => {
  seek.max = video.duration;
  $('total').textContent = clock(Math.round(video.duration));
  timeline();
};
seek.oninput = () => {
  if (video.readyState) video.currentTime = Number(seek.value);
  fill(seek);
};
function sound() {
  const silent = video.muted || video.volume === 0;
  icon('sound', silent ? 'muted' : 'loud', silent ? '开启声音' : '静音');
  volume.value = video.muted ? 0 : video.volume;
  fill(volume);
}
$('sound').onclick = () => {
  if (!video.volume) { video.volume = 1; video.muted = false; }
  else video.muted = !video.muted;
};
volume.oninput = () => { video.muted = false; video.volume = Number(volume.value); };
video.onvolumechange = sound;
rate.onchange = () => { video.playbackRate = Number(rate.value); };

function showControls() {
  stage.classList.remove('idle');
  clearTimeout(idleTimer);
  if (!video.paused) idleTimer = setTimeout(() => {
    if (!video.paused && !stage.querySelector(':focus-visible')) stage.classList.add('idle');
  }, 2500);
}
stage.onpointermove = stage.onfocusin = showControls;
stage.onfocusout = showControls;
function state() {
  stage.classList.toggle('playing', !video.paused);
  icon('toggle', video.paused ? 'play' : 'pause', video.paused ? '播放' : '暂停');
  showControls();
}
function play() {
  video.play().catch(err => {
    if (err.name !== 'AbortError' && err.name !== 'NotAllowedError') $('problem').hidden = false;
    state();
  });
}
function toggle() {
  if (video.paused) play();
  else video.pause();
}
video.onplay = video.onpause = state;
video.onclick = () => {
  if (stage.classList.contains('idle') && matchMedia('(pointer:coarse)').matches) showControls();
  else toggle();
};
$('toggle').onclick = $('center').onclick = toggle;
video.onerror = () => { $('problem').hidden = false; };
$('retry').onclick = () => { $('problem').hidden = true; video.load(); play(); };

async function fullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.fullscreenEnabled) await stage.requestFullscreen();
    else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
    else toast('当前浏览器不支持全屏');
  } catch { toast('暂时无法全屏，请尝试横屏观看'); }
}
document.onfullscreenchange = () => {
  const full = !!document.fullscreenElement;
  icon('full', full ? 'shrink' : 'expand', full ? '退出全屏' : '全屏');
  showControls();
};
$('full').onclick = video.ondblclick = fullscreen;
stage.onkeydown = event => {
  if (event.target !== stage) return;
  const key = event.key.toLowerCase();
  if (key === ' ' || key === 'k') toggle();
  else if (key === 'arrowright') video.currentTime += 5;
  else if (key === 'arrowleft') video.currentTime = Math.max(0, video.currentTime - 5);
  else if (key === 'f') fullscreen();
  else if (key === 'm') $('sound').click();
  else return;
  event.preventDefault();
  showControls();
};

function selectedIndex() {
  return Math.max(0, clips.findIndex(clip => location.hash === '#' + clip.dataset.id));
}
function select(index, start = false) {
  const clip = clips[index];
  if (index !== active) {
    active = index;
    for (const item of clips) item.removeAttribute('aria-current');
    clip.setAttribute('aria-current', 'true');
    $('count').textContent = (index + 1) + ' / ' + clips.length;
    $('route').textContent = clip.querySelector('.caption').lastChild.textContent;
    $('download').href = clip.href;
    $('total').textContent = clip.querySelector('time').textContent;
    document.title = document.querySelector('h1').textContent + ' | AR Video';
    video.setAttribute('aria-label', document.querySelector('h1').textContent);
    if (video.src !== clip.href) {
      video.pause();
      $('problem').hidden = true;
      video.poster = clip.querySelector('img').src;
      video.src = clip.href;
      video.load();
      video.playbackRate = Number(rate.value);
    }
    timeline();
    state();
  }
  if (start) {
    if (location.hash !== '#' + clip.dataset.id)
      history.replaceState(null, '', '#' + clip.dataset.id);
    play();
  }
}
clips.forEach((clip, index) => {
  clip.onclick = event => {
    event.preventDefault();
    select(index, true);
    if (stage.getBoundingClientRect().top < 0) stage.scrollIntoView({block:'start'});
  };
});
window.onhashchange = () => select(selectedIndex());
video.onended = () => {
  if ($('autoplay').checked && active + 1 < clips.length) select(active + 1, true);
  else state();
};

function toast(message) {
  clearTimeout(toastTimer);
  $('notice').textContent = message;
  $('notice').hidden = false;
  toastTimer = setTimeout(() => $('notice').hidden = true, 2400);
}
$('share').onclick = async () => {
  const url = new URL(location.href);
  url.hash = clips[active].dataset.id;
  if (navigator.share) {
    try { await navigator.share({ title: document.title, url: url.href }); return; }
    catch (err) { if (err.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url.href); toast('视频链接已复制'); }
  catch { window.prompt('复制视频链接', url.href); }
};

select(selectedIndex());
if (video.error) $('problem').hidden = false;
if (video.readyState) video.onloadedmetadata();
sound();
video.controls = false;
$('overlay').hidden = false;
