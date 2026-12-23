import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { trackInputModality } from "./lib/input-modality";

const root = document.getElementById("root");
if (!root) {
  throw new Error("Root element #root not found");
}

trackInputModality(document.documentElement);

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
