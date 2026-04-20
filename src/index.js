import React from "react";
import ReactDOM from "react-dom/client";
import { Provider } from "react-redux";
import App from "./App";

import { store } from "./store";
import { ensureMountNode } from "./bootstrap";
// import { attachMatillionBehavior } from './utilities/matillionBehavior';
// import { initMatillionDocsChatListeners } from './utilities/chatbotEventListeners';

const MOUNT_ID = "searchunifyChat";
const MOUNTED_ATTR = "data-su-chat-mounted";
const SCRIPT_URL_KEY = "__SU_CHAT_SCRIPT_URL__";

const captureScriptUrl = () => {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (typeof window[SCRIPT_URL_KEY] === "string" && window[SCRIPT_URL_KEY]) {
    return;
  }

  const currentScript = document.currentScript;
  if (currentScript?.src) {
    window[SCRIPT_URL_KEY] = currentScript.src;
    return;
  }

  const scripts = Array.from(document.getElementsByTagName("script"));
  const chatbotScript = scripts.reverse().find((script) =>
    /searchunify-chatbot(?:-[A-Za-z0-9_-]+)?\.js(?:\?.*)?$/.test(
      script?.src || "",
    ),
  );
  if (chatbotScript?.src) {
    window[SCRIPT_URL_KEY] = chatbotScript.src;
  }
};

const mountApp = () => {
  // initMatillionDocsChatListeners();

  const mountNode = ensureMountNode();
  if (!mountNode) return;
  if (mountNode.getAttribute(MOUNTED_ATTR) === "true") return;

  mountNode.setAttribute(MOUNTED_ATTR, "true");

  const root = ReactDOM.createRoot(mountNode);
  root.render(
    <React.StrictMode>
      <Provider store={store}>
        <App />
      </Provider>
    </React.StrictMode>,
  );
};

if (typeof document !== "undefined") {
  captureScriptUrl();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountApp, { once: true });
  } else {
    mountApp();
  }
}

// if (typeof window !== 'undefined') {
//   attachMatillionBehavior();
// }
