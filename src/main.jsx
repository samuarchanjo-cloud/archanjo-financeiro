import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "./index.css";

/* ------------------------------------------------------------------
   Polyfill de window.storage
   O componente App.jsx foi escrito para o ambiente de Artifacts do
   Claude, que fornece window.storage nativamente. Fora dali (aqui,
   rodando como app normal), implementamos a mesma API usando
   localStorage do navegador — os dados ficam salvos neste aparelho.
   ------------------------------------------------------------------ */
const NS = "archanjo-fin::";

window.storage = {
  async get(key) {
    const raw = window.localStorage.getItem(NS + key);
    if (raw === null) return null;
    return { key, value: raw, shared: false };
  },
  async set(key, value) {
    window.localStorage.setItem(NS + key, value);
    return { key, value, shared: false };
  },
  async delete(key) {
    const existed = window.localStorage.getItem(NS + key) !== null;
    window.localStorage.removeItem(NS + key);
    return { key, deleted: existed, shared: false };
  },
  async list(prefix = "") {
    const keys = Object.keys(window.localStorage)
      .filter((k) => k.startsWith(NS) && k.slice(NS.length).startsWith(prefix))
      .map((k) => k.slice(NS.length));
    return { keys, prefix, shared: false };
  },
};

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
