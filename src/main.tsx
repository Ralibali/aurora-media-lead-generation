import './lib/initGa4';
import { createRoot, hydrateRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import App from "./App.tsx";
import "./index.css";
import "./styles/lumina-polish.css";

const container = document.getElementById("root")!;
const app = (
  <HelmetProvider>
    <App />
  </HelmetProvider>
);

if (container.dataset.prerendered === (window.location.pathname.replace(/\/+$/, "") || "/")) {
  hydrateRoot(container, app);
} else {
  createRoot(container).render(app);
}
