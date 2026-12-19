import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// Same theme and tokens as the landing page, so the demo reads as one product.
import "../landing/fabric.css";
import "../landing/landing.css";
import Prototype from "./Prototype";
import "./prototype.css";

createRoot(document.getElementById("prototype") as HTMLElement).render(
  <StrictMode>
    <Prototype />
  </StrictMode>,
);
