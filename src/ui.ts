const musicButton = document.querySelector<HTMLButtonElement>("#music-toggle");
const soundcloud = document.querySelector<HTMLIFrameElement>("#soundcloud-player");

if (!musicButton || !soundcloud) {
  throw new Error("Music controls could not be initialized.");
}
const musicControl = musicButton;
const soundcloudPlayer = soundcloud;
const musicIcon = musicControl.querySelector("svg");
if (!musicIcon) throw new Error("Music control icon could not be initialized.");

let musicPlaying = false;

function soundcloudCommand(method: "play" | "pause") {
  soundcloudPlayer.contentWindow?.postMessage(JSON.stringify({ method }), "https://w.soundcloud.com");
}

window.addEventListener("message", event => {
  if (event.origin !== "https://w.soundcloud.com" || !musicPlaying) return;
  let payload: unknown;
  try {
    payload = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
  } catch {
    return;
  }
  if (typeof payload !== "object" || payload === null) return;
  const firstEvent = Reflect.get(payload, "0");
  if (
    Reflect.get(payload, "event") === "finish" ||
    (typeof firstEvent === "object" && firstEvent !== null && Reflect.get(firstEvent, "event") === "finish")
  ) {
    soundcloudCommand("play");
  }
});

musicControl.addEventListener("click", () => {
  soundcloudCommand(musicPlaying ? "pause" : "play");
  musicPlaying = !musicPlaying;
  musicControl.setAttribute("aria-pressed", String(musicPlaying));
  musicControl.setAttribute("aria-label", musicPlaying ? "Pausa Meanwhile" : "Spela Meanwhile");
  musicIcon.innerHTML = musicPlaying
    ? '<path d="M4 3h3v10H4zm5 0h3v10H9z"/>'
    : '<path d="M5 3.2c0-.5.55-.8.98-.54l7.1 4.3a.64.64 0 0 1 0 1.08l-7.1 4.3A.64.64 0 0 1 5 11.8z"/>';
});

const themes = {
  cobalt: { ink: "#090b20", paper: "#f1f2ff", rgb: "70, 91, 255", hue: 210 },
  chartreuse: { ink: "#10140a", paper: "#f5ffe8", rgb: "199, 244, 100", hue: 65 },
  coral: { ink: "#160c0b", paper: "#fff7f4", rgb: "240, 107, 78", hue: 0 },
  ice: { ink: "#0c1218", paper: "#f2f8fc", rgb: "199, 217, 232", hue: 180 }
};

const customTrigger = document.querySelector<HTMLButtonElement>("#custom-color-trigger");
const colorPopover = document.querySelector<HTMLDivElement>("#color-popover");
const colorField = document.querySelector<HTMLCanvasElement>("#color-field");
const hueSlider = document.querySelector<HTMLInputElement>("#color-hue");

if (!customTrigger || !colorPopover || !colorField || !hueSlider) {
  throw new Error("Background color controls could not be initialized.");
}
const colorTrigger = customTrigger;
const pickerPopover = colorPopover;
const pickerField = colorField;
const pickerHueSlider = hueSlider;

const fieldCtx = pickerField.getContext("2d");
if (!fieldCtx) throw new Error("Background color picker canvas is unavailable.");
const colorContext = fieldCtx;

let hue = 14;
let saturation = 0.84;
let brightness = 1;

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
  document.querySelectorAll(".theme-dot").forEach(dot => dot.setAttribute("aria-pressed", "false"));
  colorTrigger.setAttribute("aria-pressed", "true");
}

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

document.querySelectorAll<HTMLButtonElement>(".theme-dot").forEach(button => {
  button.addEventListener("click", () => {
    const theme = themes[button.dataset.theme as keyof typeof themes];
    if (!theme) return;
    const root = document.documentElement;
    root.style.setProperty("--ink", theme.ink);
    root.style.setProperty("--paper", theme.paper);
    root.style.setProperty("--orange", `rgb(${theme.rgb})`);
    root.style.setProperty("--liquid-rgb", theme.rgb);
    root.style.setProperty("--wayglim-hue", `${theme.hue}deg`);
    root.style.colorScheme = "dark";
    document.querySelectorAll(".theme-dot").forEach(dot => {
      dot.setAttribute("aria-pressed", String(dot === button));
    });
    colorTrigger.setAttribute("aria-pressed", "false");
  });
});
