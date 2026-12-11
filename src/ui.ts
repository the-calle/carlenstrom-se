import { setWayglimAudioLevels } from "./components/WayglimBackground";

const musicButton = document.querySelector<HTMLButtonElement>("#music-toggle");
const musicAudio = document.querySelector<HTMLAudioElement>("#music-player");

if (!musicButton || !musicAudio) {
  throw new Error("Music controls could not be initialized.");
}
const musicControl = musicButton;
const musicPlayer = musicAudio;
const musicIcon = musicControl.querySelector("svg");
if (!musicIcon) throw new Error("Music control icon could not be initialized.");
const musicControlIcon = musicIcon;

let musicPlaying = false;
let audioContext: AudioContext | undefined;
let analyser: AnalyserNode | undefined;
let frequencyData: Uint8Array<ArrayBuffer> | undefined;
let visualizerFrame: number | undefined;
let bassLevel = 0;
let highLevel = 0;

function initializeAudioAnalysis() {
  if (analyser) return;

  audioContext = new AudioContext();
  analyser = audioContext.createAnalyser();
  analyser.fftSize = 2048;
  analyser.smoothingTimeConstant = 0.72;
  analyser.minDecibels = -82;
  analyser.maxDecibels = -22;
  frequencyData = new Uint8Array(analyser.frequencyBinCount);

  const source = audioContext.createMediaElementSource(musicPlayer);
  source.connect(analyser);
  analyser.connect(audioContext.destination);
}

async function startMusicWithAudioResponse() {
  initializeAudioAnalysis();
  const contextReady = audioContext?.state === "suspended"
    ? audioContext.resume()
    : Promise.resolve();
  const playback = musicPlayer.play();

  try {
    await Promise.all([contextReady, playback]);
  } catch (error) {
    if (audioContext?.state !== "running" && !musicPlayer.paused) musicPlayer.pause();
    throw error;
  }
}

function averageBand(minFrequency: number, maxFrequency: number) {
  if (!audioContext || !analyser || !frequencyData) return 0;
  const binWidth = audioContext.sampleRate / analyser.fftSize;
  const firstBin = Math.max(0, Math.floor(minFrequency / binWidth));
  const lastBin = Math.min(frequencyData.length, Math.ceil(maxFrequency / binWidth));
  let total = 0;
  for (let bin = firstBin; bin < lastBin; bin += 1) {
    const level = (frequencyData[bin] ?? 0) / 255;
    total += level * level;
  }
  return lastBin > firstBin ? Math.sqrt(total / (lastBin - firstBin)) : 0;
}

function clampLevel(value: number) {
  return Math.min(1, Math.max(0, value));
}

function smoothLevel(current: number, target: number, attack: number, release: number) {
  return current + (target - current) * (target > current ? attack : release);
}

function renderAudioResponse() {
  visualizerFrame = undefined;

  if (musicPlaying && analyser && frequencyData) analyser.getByteFrequencyData(frequencyData);
  const bassTarget = musicPlaying ? clampLevel((averageBand(35, 150) - 0.07) * 3.2) : 0;
  const highTarget = musicPlaying ? clampLevel((averageBand(2500, 10000) - 0.025) * 5) : 0;
  bassLevel = smoothLevel(bassLevel, bassTarget, 0.34, 0.09);
  highLevel = smoothLevel(highLevel, highTarget, 0.24, 0.08);

  setWayglimAudioLevels({ bass: bassLevel, high: highLevel });

  if (musicPlaying || bassLevel > 0.005 || highLevel > 0.005) {
    visualizerFrame = window.requestAnimationFrame(renderAudioResponse);
  } else {
    setWayglimAudioLevels({ bass: 0, high: 0 });
  }
}

function startAudioResponse() {
  if (visualizerFrame === undefined) {
    visualizerFrame = window.requestAnimationFrame(renderAudioResponse);
  }
}

function updateMusicControl(playing: boolean) {
  musicPlaying = playing;
  musicControl.setAttribute("aria-pressed", String(playing));
  musicControl.setAttribute("aria-label", playing ? "Pausa Testarossa" : "Spela Testarossa");
  musicControlIcon.innerHTML = playing
    ? '<path d="M4 3h3v10H4zm5 0h3v10H9z"/>'
    : '<path d="M5 3.2c0-.5.55-.8.98-.54l7.1 4.3a.64.64 0 0 1 0 1.08l-7.1 4.3A.64.64 0 0 1 5 11.8z"/>';
  startAudioResponse();
}

musicPlayer.addEventListener("play", () => updateMusicControl(true));
musicPlayer.addEventListener("pause", () => updateMusicControl(false));
musicPlayer.addEventListener("error", () => {
  console.error("Could not load Testarossa.mp3.", musicPlayer.error);
});

function attemptAutomaticPlayback() {
  void startMusicWithAudioResponse().catch(error => {
    if (error instanceof DOMException && error.name === "NotAllowedError") return;
    console.error("Could not start Testarossa automatically.", error);
  });
}

function retryAutomaticPlayback(event: PointerEvent) {
  if (event.target instanceof Node && musicControl.contains(event.target)) return;
  document.removeEventListener("pointerdown", retryAutomaticPlayback);
  attemptAutomaticPlayback();
}

document.addEventListener("pointerdown", retryAutomaticPlayback);
attemptAutomaticPlayback();

async function toggleMusic() {
  if (!musicPlayer.paused) {
    musicPlayer.pause();
    return;
  }

  try {
    await startMusicWithAudioResponse();
  } catch (error) {
    console.error("Could not start Testarossa playback and Wayglim audio response.", error);
  }
}

musicControl.addEventListener("click", () => {
  void toggleMusic();
});

document.addEventListener("keydown", event => {
  if (event.code !== "Space" || event.repeat || event.isComposing
    || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.target instanceof Element
    && event.target.closest("button, a, input, select, textarea, [contenteditable]:not([contenteditable='false'])")) return;

  event.preventDefault();
  void toggleMusic();
});

const customTrigger = document.querySelector<HTMLButtonElement>("#custom-color-trigger");
const randomTrigger = document.querySelector<HTMLButtonElement>("#random-color-trigger");
const colorPopover = document.querySelector<HTMLDivElement>("#color-popover");
const colorField = document.querySelector<HTMLCanvasElement>("#color-field");
const hueSlider = document.querySelector<HTMLInputElement>("#color-hue");

if (!customTrigger || !randomTrigger || !colorPopover || !colorField || !hueSlider) {
  throw new Error("Background color controls could not be initialized.");
}
const colorTrigger = customTrigger;
const randomColorTrigger = randomTrigger;
const pickerPopover = colorPopover;
const pickerField = colorField;
const pickerHueSlider = hueSlider;

const fieldCtx = pickerField.getContext("2d");
if (!fieldCtx) throw new Error("Background color picker canvas is unavailable.");
const colorContext = fieldCtx;

let hue = 0;
let saturation = 0;
let brightness = 0;

function closeColorPicker() {
  if (pickerPopover.hidden || pickerPopover.classList.contains("is-closing")) return;
  pickerPopover.classList.add("is-closing");
  colorTrigger.setAttribute("aria-expanded", "false");
}

pickerPopover.addEventListener("animationend", event => {
  if ((event as AnimationEvent).animationName !== "picker-out") return;
  pickerPopover.classList.remove("is-closing");
  pickerPopover.hidden = true;
});

function drawColorField() {
  const width = pickerField.width;
  const height = pickerField.height;
  colorContext.fillStyle = `hsl(${hue} 100% 50%)`;
  colorContext.fillRect(0, 0, width, height);
  const white = colorContext.createLinearGradient(0, 0, width, 0);
  white.addColorStop(0, "#fff");
  white.addColorStop(1, "rgba(255,255,255,0)");
  colorContext.fillStyle = white;
  colorContext.fillRect(0, 0, width, height);
  const black = colorContext.createLinearGradient(0, 0, 0, height);
  black.addColorStop(0, "rgba(0,0,0,0)");
  black.addColorStop(1, "#000");
  colorContext.fillStyle = black;
  colorContext.fillRect(0, 0, width, height);
  const x = saturation * width;
  const y = (1 - brightness) * height;
  colorContext.beginPath();
  colorContext.arc(x, y, 10, 0, Math.PI * 2);
  colorContext.strokeStyle = "#111";
  colorContext.lineWidth = 4;
  colorContext.stroke();
  colorContext.beginPath();
  colorContext.arc(x, y, 10, 0, Math.PI * 2);
  colorContext.strokeStyle = "#fff";
  colorContext.lineWidth = 2;
  colorContext.stroke();
}

function applyPickedColor() {
  const chroma = brightness * saturation;
  const section = hue / 60;
  const secondary = chroma * (1 - Math.abs(section % 2 - 1));
  const channels = section < 1 ? [chroma, secondary, 0]
    : section < 2 ? [secondary, chroma, 0]
      : section < 3 ? [0, chroma, secondary]
        : section < 4 ? [0, secondary, chroma]
          : section < 5 ? [secondary, 0, chroma]
            : [chroma, 0, secondary];
  const match = brightness - chroma;
  const rgb = channels.map(value => Math.round((value + match) * 255));
  const hex = `#${rgb.map(value => value.toString(16).padStart(2, "0")).join("")}`;
  const root = document.documentElement;
  root.style.setProperty("--orange", hex);
  root.style.setProperty("--liquid-rgb", rgb.join(", "));
  root.style.setProperty("--wayglim-hue", `${hue - 14}deg`);
  root.style.setProperty("--wayglim-saturation", String(saturation));
  root.style.setProperty("--wayglim-brightness", String(brightness));
  colorTrigger.setAttribute("aria-pressed", "true");
}

function randomizeColor() {
  const red = Math.floor(Math.random() * 256) / 255;
  const green = Math.floor(Math.random() * 256) / 255;
  const blue = Math.floor(Math.random() * 256) / 255;
  const maximum = Math.max(red, green, blue);
  const minimum = Math.min(red, green, blue);
  const chroma = maximum - minimum;

  hue = chroma === 0 ? 0
    : maximum === red ? 60 * (((green - blue) / chroma) % 6)
      : maximum === green ? 60 * ((blue - red) / chroma + 2)
        : 60 * ((red - green) / chroma + 4);
  if (hue < 0) hue += 360;
  saturation = maximum === 0 ? 0 : chroma / maximum;
  brightness = maximum;
  pickerHueSlider.value = String(hue);
  drawColorField();
  applyPickedColor();
}

randomColorTrigger.addEventListener("click", randomizeColor);
randomizeColor();

function selectFieldPoint(event: PointerEvent) {
  const rect = pickerField.getBoundingClientRect();
  saturation = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  brightness = 1 - Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
  drawColorField();
  applyPickedColor();
}

colorTrigger.addEventListener("click", () => {
  const open = pickerPopover.hidden || pickerPopover.classList.contains("is-closing");
  if (open) {
    pickerPopover.classList.remove("is-closing");
    pickerPopover.hidden = false;
  } else closeColorPicker();
  colorTrigger.setAttribute("aria-expanded", String(open));
  if (open) drawColorField();
});

pickerField.addEventListener("pointerdown", event => {
  pickerField.setPointerCapture(event.pointerId);
  selectFieldPoint(event);
});
pickerField.addEventListener("pointermove", event => {
  if (event.buttons) selectFieldPoint(event);
});
pickerField.addEventListener("keydown", event => {
  const step = event.shiftKey ? 0.1 : 0.025;
  if (event.key === "ArrowLeft") saturation = Math.max(0, saturation - step);
  else if (event.key === "ArrowRight") saturation = Math.min(1, saturation + step);
  else if (event.key === "ArrowUp") brightness = Math.min(1, brightness + step);
  else if (event.key === "ArrowDown") brightness = Math.max(0, brightness - step);
  else return;
  event.preventDefault();
  drawColorField();
  applyPickedColor();
});
pickerHueSlider.addEventListener("input", () => {
  hue = Number(pickerHueSlider.value);
  drawColorField();
  applyPickedColor();
});

document.addEventListener("pointerdown", event => {
  if (!(event.target instanceof Element) || !event.target.closest(".custom-picker")) closeColorPicker();
});
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !pickerPopover.hidden) {
    closeColorPicker();
    colorTrigger.focus();
  }
});
