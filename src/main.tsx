import './lib/initGa4';
import { createRoot, hydrateRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import App from "./App.tsx";
import "./index.css";
import "./styles/lumina-polish.css";

const container = document.getElementById("root")!;
const page = window.location.pathname.replace(/\/+$/, "") || "/";
const app = (
  <HelmetProvider>
    <App />
  </HelmetProvider>
);

if (page === "/halsa") {
  // The private health log has its own page. This only runs on a host that answers every
  // address with the start page.
  window.location.replace("/halsa/index.html");
} else if (container.dataset.prerendered === page) {
  hydrateRoot(container, app);
} else {
  createRoot(container).render(app);
}
