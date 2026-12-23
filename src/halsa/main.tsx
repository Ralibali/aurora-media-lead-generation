import { createRoot } from "react-dom/client";
import { App } from "./App";
import { serverBackend } from "./backend";
import { Store } from "./store";
import "./styles.css";

createRoot(document.getElementById("halsa")!).render(<App store={new Store(serverBackend())} />);

// Lets the app start without coverage. A plain web page also works, so a refusal is no error.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  navigator.serviceWorker.register("/halsa-sw.js", { scope: "/halsa" }).catch(() => {});
}
