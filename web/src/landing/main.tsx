import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// The theme comes first: the components' own styles override its .fui defaults.
import "./fabric.css";
import Landing from "./Landing";
import "./landing.css";

createRoot(document.getElementById("landing") as HTMLElement).render(
  <StrictMode>
    <Landing />
  </StrictMode>,
);
