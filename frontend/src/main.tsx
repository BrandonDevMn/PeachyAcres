import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { startMotion } from "./motion";

const container = document.getElementById("root");
if (!container) {
  throw new Error("Missing #root element in index.html");
}

startMotion(); // MISC-29: before the first draw, so nothing slides first

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
