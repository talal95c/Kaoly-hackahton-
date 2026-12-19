import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
// The theme comes first: the components' own styles override its .fui defaults.
import "./fabric.css";
import Landing from "./Landing";
import "./landing.css";

const client = new QueryClient();

createRoot(document.getElementById("landing") as HTMLElement).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <Landing />
    </QueryClientProvider>
  </StrictMode>,
);
