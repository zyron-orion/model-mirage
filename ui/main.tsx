import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./shabnam.css";
import "@fontsource-variable/geist-mono";
import "@fontsource-variable/manrope";
import { App } from "./App";
import "./styles.css";
import "./reference.css";
import "./pages.css";
import "./desktop.css";

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Root element #root was not found.");

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
