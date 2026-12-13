import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./shabnam.css";
import "@fontsource-variable/geist-mono";
import { App } from "./App";
import "./styles.css";
import "./reference.css";
import "./pages.css";

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Root element #root was not found.");

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
