import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import Landing from "./Landing";
import "./landing.css";

createRoot(document.getElementById("landing") as HTMLElement).render(
  <StrictMode>
    <Landing />
  </StrictMode>,
);
