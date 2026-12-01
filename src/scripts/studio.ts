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
function choose(continuePlaying: boolean) {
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
  pressed('[data-example]',example.id);
  quote.textContent = '“' + example.quote + '”';
  document.getElementById('track-title')!.textContent = found.choice.title + ' · ' + guide;
  audio.src = selected.url;
  syncTime();
  syncButtons();
  if (continuePlaying) void play();
}
function togglePlayback() {
  if (audio.paused && !wantsPlay) void play();
  else { wantsPlay = false; audio.pause(); }
}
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
audio.addEventListener('loadedmetadata',syncTime);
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
let frame = 0;
function draw() {
  frame = 0;
  const active = analyser && !audio.paused && !document.hidden && !reduced.matches;
  if (active && (waveVisible || orbVisible)) analyser!.getByteFrequencyData(frequencies);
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
  orb.style.setProperty('--voice-energy', String(orbVisible ? frequencies[4]/255 : 0));
  orb.style.setProperty('--voice-scale', String(1 + (orbVisible ? frequencies[4]/255*.10 : 0)));
  if (active && (waveVisible || orbVisible)) frame = requestAnimationFrame(draw);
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
