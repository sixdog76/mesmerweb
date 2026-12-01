import manifest from '../data/previews.json';

type Recording = {url: string; seconds: number};
type Choice = {id: string; title: string; tracks: Partial<Record<string, Recording>>};
const scenarios: Choice[] = manifest.scenarios;
const audio = document.querySelector<HTMLAudioElement>('#studio-audio')!;
const toggle = document.querySelector<HTMLButtonElement>('#transport-button')!;
const seek = document.querySelector<HTMLInputElement>('#seek')!;
const exampleButton = document.querySelector<HTMLButtonElement>('#example-play')!;
const status = document.querySelector<HTMLElement>('#studio-status')!;
const quote = document.querySelector<HTMLElement>('#example-quote')!;
const wave = document.querySelector<HTMLCanvasElement>('#wave')!;
const orb = document.querySelector<HTMLElement>('.orb-stage')!;
const handset = document.querySelector<HTMLElement>('.handset')!;
const handsetPlay = document.querySelector<HTMLButtonElement>('#handset-play')!;
const handsetClock = document.querySelector<HTMLElement>('#handset-clock')!;
const handsetWave = document.querySelector<HTMLCanvasElement>('#handset-wave')!;
const handsetCtx = handsetWave.getContext('2d');
let resumeFraction = 0;
const ctx = wave.getContext('2d');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let scenario = scenarios[0];
let example = manifest.examples[0];
let guide = 'Serena';
const taste = document.querySelector<HTMLButtonElement>('#taste')!;
let shortTaste = false;
let isExample = false;
let wantsPlay = false;
let revision = 0;
let selected: Recording;
let context: AudioContext | undefined;
let analyser: AnalyserNode | undefined;
const frequencies = new Uint8Array(128);
const failed = new Set<string>();

function stamp(seconds: number) {
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
}
function syncTime() {
  const duration = Number.isFinite(audio.duration) ? audio.duration : selected.seconds;
  handsetClock.textContent = stamp(audio.currentTime) + ' / ' + stamp(duration);
  handset.style.setProperty('--progress',String(audio.currentTime / duration));
  seek.max = String(duration);
  seek.value = String(audio.currentTime);
  seek.setAttribute('aria-valuetext', stamp(audio.currentTime) + ' of ' + stamp(duration));
  document.getElementById('elapsed')!.textContent = stamp(audio.currentTime);
  document.getElementById('total')!.textContent = stamp(duration);
}
function pressed(selector: string, key: string) {
  document.querySelectorAll(selector).forEach(button => button.setAttribute('aria-pressed', String(button.getAttribute(selector.slice(1,-1)) === key)));
}
function syncButtons() {
  const active = !audio.paused && !audio.ended;
  handset.toggleAttribute('data-playing',active);
  handsetPlay.setAttribute('aria-label',active ? 'Pause preview' : 'Play preview');
  handsetPlay.firstElementChild!.textContent = active ? 'Ⅱ' : '▶';
  taste.setAttribute('aria-pressed',String(shortTaste && wantsPlay));
  taste.lastElementChild!.textContent = shortTaste && wantsPlay ? 'Stop 15s taste' : 'Instant 15s taste';
  taste.firstElementChild!.textContent = shortTaste && wantsPlay ? 'Ⅱ' : '▶';
  toggle.setAttribute('aria-label', active ? 'Pause recording' : 'Play recording');
  toggle.firstElementChild!.textContent = active ? 'Ⅱ' : '▶';
  exampleButton.textContent = active && isExample ? 'Pause example' : 'Hear ' + guide + ' read this example';
}
async function play() {
  const request = revision;
  wantsPlay = true;
  try {
    if (!context && window.AudioContext) {
      context = new AudioContext();
      analyser = context.createAnalyser();
      analyser.fftSize = 256;
      const source = context.createMediaElementSource(audio);
      source.connect(analyser);
      analyser.connect(context.destination);
    }
    if (context?.state === 'suspended') void context.resume().catch(() => {});
    await audio.play();
  } catch (error) {
    if (request !== revision || audio.error || !wantsPlay) return;
    wantsPlay = false;
    status.textContent = 'Playback paused. Press play to try again.';
    syncButtons();
  }
}
function choose(continuePlaying: boolean, position = 0) {
  resumeFraction = position;
  revision++;
  const choice: Choice = isExample ? example : scenario;
  const collection: Choice[] = isExample ? manifest.examples : scenarios;
  let found: {choice:Choice; voice:string; recording:Recording} | undefined;
  for (const option of [choice, ...collection.filter(item => item !== choice)]) {
    for (const voice of [guide, ...Object.keys(option.tracks).filter(key => key !== guide)]) {
      const recording = option.tracks[voice];
      if (recording && !failed.has(recording.url)) { found = {choice:option,voice,recording}; break; }
    }
    if (found) break;
  }
  audio.pause();
  wantsPlay = continuePlaying;
  if (!found) {
    wantsPlay = false;
    status.textContent = 'These recordings are unavailable. Reload to try again.';
    syncButtons();
    return;
  }
  status.textContent = found.choice !== choice || found.voice !== guide ? 'Selected an available recording.' : '';
  guide = found.voice;
  if (isExample) example = manifest.examples.find(item => item.id === found.choice.id)!;
  else scenario = found.choice;
  selected = found.recording;
  pressed('[data-scenario]',scenario.id);
  pressed('[data-guide]',guide);
  pressed('[data-handset-guide]',guide);
  pressed('[data-example]',example.id);
  quote.textContent = '“' + example.quote + '”';
  document.getElementById('track-title')!.textContent = found.choice.title + ' · ' + guide;
  document.getElementById('handset-title')!.textContent = found.choice.title;
  handset.querySelector('.mini-label')!.textContent = isExample ? 'Personalized example' : 'Instant 2-minute preview';
  audio.src = selected.url;
  syncTime();
  syncButtons();
  if (continuePlaying) void play();
}
function togglePlayback() {
  if (audio.paused && !wantsPlay) void play();
  else { wantsPlay = false; audio.pause(); }
}
handsetPlay.onclick = () => { shortTaste = false; togglePlayback(); };
document.querySelectorAll<HTMLButtonElement>('[data-handset-guide]').forEach(button => {
  button.onclick = () => {
    if(guide === button.dataset.handsetGuide) return;
    const duration = Number.isFinite(audio.duration) ? audio.duration : selected.seconds;
    const position = audio.ended ? 0 : resumeFraction || audio.currentTime / duration;
    guide = button.dataset.handsetGuide!;
    shortTaste = false;
    choose(wantsPlay,position);
    // A paused selection still needs metadata before restoring its position.
    if(position > 0 && !wantsPlay) audio.load();
  };
});
taste.onclick = () => {
  if (shortTaste && wantsPlay) {
    shortTaste = false; wantsPlay = false; audio.pause(); syncButtons();
  } else {
    shortTaste = true; isExample = false; choose(true);
  }
};
toggle.addEventListener('click', () => { shortTaste = false; togglePlayback(); });
document.querySelectorAll<HTMLButtonElement>('[data-scenario]').forEach(button => button.onclick = () => {
  shortTaste = false;
  scenario = scenarios.find(item => item.id === button.dataset.scenario)!;
  isExample = false;
  choose(wantsPlay);
});
document.querySelectorAll<HTMLButtonElement>('[data-guide]').forEach(button => button.onclick = () => {
  shortTaste = false;
  guide = button.dataset.guide!;
  isExample = false;
  choose(wantsPlay);
});
document.querySelectorAll<HTMLButtonElement>('[data-example]').forEach(button => button.onclick = () => {
  example = manifest.examples.find(item => item.id === button.dataset.example)!;
  if (isExample) choose(wantsPlay);
  else { pressed('[data-example]',example.id); quote.textContent = '“' + example.quote + '”'; }
  if (!reduced.matches) quote.animate([{opacity:.35},{opacity:1}],{duration:400});
});
exampleButton.onclick = () => {
  shortTaste = false;
  if (isExample) togglePlayback();
  else { isExample = true; choose(true); }
};
audio.addEventListener('error', () => {
  if (!audio.error || audio.currentSrc !== new URL(selected.url,location.origin).href) return;
  failed.add(selected.url);
  choose(wantsPlay);
});
audio.addEventListener('ended', () => { wantsPlay = false; syncButtons(); });
audio.addEventListener('loadedmetadata', () => {
  if (resumeFraction > 0) {
    const duration = Number.isFinite(audio.duration) ? audio.duration : selected.seconds;
    audio.currentTime = resumeFraction * duration;
  }
  resumeFraction = 0;
  syncTime();
});
audio.addEventListener('timeupdate', () => {
  if (shortTaste && audio.currentTime >= 15) {
    shortTaste = false; wantsPlay = false; audio.pause(); syncButtons();
  }
  syncTime();
});
seek.addEventListener('input', () => {
  shortTaste = false;
  if (audio.readyState >= 1) audio.currentTime = Number(seek.value);
});
audio.addEventListener('loadedmetadata', () => seek.disabled = false);
audio.addEventListener('emptied', () => seek.disabled = true);
seek.disabled = true;

let waveVisible = false;
let orbVisible = false;
let phoneVisible = false;
let frame = 0;
function draw() {
  frame = 0;
  const active = analyser && !audio.paused && !document.hidden && !reduced.matches;
  if (active && (waveVisible || orbVisible || phoneVisible)) analyser!.getByteFrequencyData(frequencies);
  else frequencies.fill(0);
  if (ctx && waveVisible) {
    ctx.clearRect(0,0,wave.width,wave.height);
    const gradient = ctx.createLinearGradient(0,0,wave.width,0);
    gradient.addColorStop(0,'#80cad5');
    gradient.addColorStop(.55,'#ae94cb');
    gradient.addColorStop(1,'#e2c178');
    ctx.fillStyle = gradient;
    for (let i=0;i<64;i++) {
      const height = 2 + frequencies[i] / 255 * 39;
      ctx.fillRect(i*10,(44-height)/2,5,height);
    }
  }
  if (phoneVisible && handsetCtx) {
    handset.style.setProperty('--energy',String(frequencies[4]/255));
    const {width,height}=handsetWave;
    handsetCtx.clearRect(0,0,width,height);
    handsetCtx.fillStyle = active ? '#e8c888' : '#ac99b7';
    for(let bar=0;bar<60;bar++){
      const idle=3+Math.abs(Math.sin(bar*1.7)*Math.cos(bar*.16))*12;
      const amplitude=active ? 3+frequencies[bar]/255*(height-4) : idle;
      handsetCtx.fillRect(bar*6,(height-amplitude)/2,3,amplitude);
    }
  }
  orb.style.setProperty('--voice-energy', String(orbVisible ? frequencies[4]/255 : 0));
  orb.style.setProperty('--voice-scale', String(1 + (orbVisible ? frequencies[4]/255*.10 : 0)));
  if (active && (waveVisible || orbVisible || phoneVisible)) frame = requestAnimationFrame(draw);
}
function refresh() { cancelAnimationFrame(frame); draw(); }
new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.target === wave) waveVisible = entry.isIntersecting;
    else orbVisible = entry.isIntersecting;
  }
  refresh();
}).observe(wave);
new IntersectionObserver(([entry]) => { orbVisible = entry.isIntersecting; refresh(); }).observe(orb);
new IntersectionObserver(([entry]) => {phoneVisible = entry.isIntersecting; refresh();}).observe(handset);
for (const event of ['play','playing','pause','ended']) audio.addEventListener(event, () => {syncButtons(); refresh();});
document.addEventListener('visibilitychange',refresh);
reduced.addEventListener('change',refresh);
choose(false);

const options = document.querySelector<HTMLElement>('.studio-options')!;
options.addEventListener('pointermove', event => {
  if(event.pointerType !== 'mouse' || reduced.matches) return;
  const button=(event.target as Element).closest('button');
  if(!button) return;
  const rect=button.getBoundingClientRect();
  button.style.setProperty('--spot-x',(event.clientX-rect.left)+'px');
  button.style.setProperty('--spot-y',(event.clientY-rect.top)+'px');
});
