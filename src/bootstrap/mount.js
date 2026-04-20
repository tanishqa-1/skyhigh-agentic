const CHAT_ROOT_SCOPE_ATTR = "data-su-chat-root";
const CHAT_ROOT_SCOPE_VALUE = "true";

const markAsChatRoot = (node) => {
  if (!node || typeof node.setAttribute !== "function") return node;
  node.setAttribute(CHAT_ROOT_SCOPE_ATTR, CHAT_ROOT_SCOPE_VALUE);
  return node;
};

export const findMountNode = () => {
  if (typeof document === "undefined") return null;

  const selectors = [
    "#searchunifyChat",
    "[agentic-container]",
    '[data-id="agentic-container"]',
    "[suva-container]",
  ];

  for (const selector of selectors) {
    const node = document.querySelector(selector);
    if (node) return markAsChatRoot(node);
  }

  return null;
};

export const ensureMountNode = () => {
  const existing = findMountNode();
  if (existing) return existing;

  if (typeof document === "undefined" || !document.body) return null;

  const created = document.createElement("div");
  created.id = "searchunifyChat";
  markAsChatRoot(created);
  document.body.appendChild(created);
  return created;
};
