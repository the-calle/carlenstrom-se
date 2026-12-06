import { createRoot } from "react-dom/client";
import WayglimBackground, { WayglimOverlay } from "./components/WayglimBackground";

const mount = document.querySelector("#wayglim-background-root");

if (!(mount instanceof HTMLElement)) {
  throw new Error("Wayglim background mount element was not found.");
}

createRoot(mount).render(
  <>
    <WayglimBackground />
    <WayglimOverlay />
  </>
);
