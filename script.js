const form = document.querySelector("#chatForm");
const messageInput = document.querySelector("#messageInput");
const sendButton = document.querySelector("#sendButton");
const messages = document.querySelector("#messages");
const settingsButton = document.querySelector("#settingsButton");
const settingsPanel = document.querySelector("#settingsPanel");
const webhookUrlInput = document.querySelector("#webhookUrl");
const saveSettingsButton = document.querySelector("#saveSettings");
const historyToggle = document.querySelector("#historyToggle");
const historyButton = document.querySelector("#historyButton");
const closeHistoryButton = document.querySelector("#closeHistoryButton");
const clearHistoryButton = document.querySelector("#clearHistoryButton");
const historyPanel = document.querySelector("#historyPanel");
const historySummary = document.querySelector("#historySummary");
const historyList = document.querySelector("#historyList");

const STORAGE_KEY = "webhook-chat-url";
const HISTORY_STORAGE_KEY = "webhook-chat-history";
const SAVE_HISTORY_STORAGE_KEY = "webhook-chat-save-history";
const DEFAULT_WEBHOOK_URL = "https://hook.eu1.make.com/b1i24pqiskhkapbnzu7jkrmfmgpjst0n";
const MAX_CONTEXT_MESSAGES = 20;
let webhookUrl = localStorage.getItem(STORAGE_KEY) || DEFAULT_WEBHOOK_URL;
let saveHistoryEnabled = localStorage.getItem(SAVE_HISTORY_STORAGE_KEY) !== "false";
let conversation = [];

webhookUrlInput.value = webhookUrl;
historyToggle.checked = saveHistoryEnabled;

const welcomeMarkup = messages.querySelector(".welcome").outerHTML;

function scrollToLatest() {
  messages.scrollTop = messages.scrollHeight;
}

function removeWelcome() {
  const welcome = messages.querySelector(".welcome");
  if (welcome) {
    welcome.remove();
  }
}

function ensureWelcome() {
  if (!messages.querySelector(".message")) {
    messages.insertAdjacentHTML("afterbegin", welcomeMarkup);
  }
}

function addMessage(text, type, historyId = null, requestId = null) {
  removeWelcome();

  const row = document.createElement("div");
  row.className = `message ${type}`;

  const bubble = document.createElement("div");
  bubble.className = "message-bubble";
  bubble.textContent = text;

  row.appendChild(bubble);

  if (type === "user") {
    const deleteButton = document.createElement("button");
    deleteButton.className = "delete-message";
    deleteButton.type = "button";
    deleteButton.setAttribute("aria-label", "Delete sent message");
    deleteButton.title = "Delete sent message";
    deleteButton.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/></svg>';

    deleteButton.addEventListener("click", () => {
      row.remove();
      if (requestId) {
        conversation = conversation.filter((entry) => entry.requestId !== requestId);
      }
      if (historyId) {
        markHistoryDeleted(historyId);
      }
      ensureWelcome();
    });

    row.appendChild(deleteButton);
  }

  messages.appendChild(row);
  scrollToLatest();
  return row;
}

function getConversationContext() {
  return conversation
    .slice(-(MAX_CONTEXT_MESSAGES - 1))
    .map(({ role, content }) => ({ role, content }));
}

function readHistory() {
  try {
    const history = JSON.parse(localStorage.getItem(HISTORY_STORAGE_KEY) || "[]");
    return Array.isArray(history) ? history : [];
  } catch (error) {
    console.error("Could not read sent message history.", error);
    return [];
  }
}

function writeHistory(history) {
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(history));
    return true;
  } catch (error) {
    console.error("Could not save sent message history.", error);
    return false;
  }
}

function createHistoryId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function saveSentMessage(message) {
  const id = createHistoryId();
  const history = readHistory();
  history.push({
    id,
    message,
    sentAt: new Date().toISOString(),
    deleted: false,
  });

  if (writeHistory(history)) {
    return id;
  }

  addMessage("Sent message history could not be saved in this browser.", "error");
  return null;
}

function markHistoryDeleted(id) {
  const history = readHistory();
  const entry = history.find((item) => item.id === id);

  if (!entry) {
    return;
  }

  entry.deleted = true;
  if (!writeHistory(history)) {
    addMessage("The deleted message could not be updated in history.", "error");
  } else if (!historyPanel.hidden) {
    renderHistory();
  }
}

function formatHistoryTime(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown time" : date.toLocaleString();
}

function renderHistory() {
  const history = readHistory();
  const deletedCount = history.filter((entry) => entry.deleted).length;

  historySummary.textContent =
    history.length === 0
      ? "No messages saved yet."
      : `${history.length} sent ${history.length === 1 ? "message" : "messages"} · ${deletedCount} deleted from chat`;

  historyList.replaceChildren();

  if (history.length === 0) {
    const empty = document.createElement("div");
    empty.className = "history-empty";
    empty.textContent = "Sent messages will appear here when history saving is enabled.";
    historyList.appendChild(empty);
    return;
  }

  history
    .slice()
    .reverse()
    .forEach((entry) => {
      const article = document.createElement("article");
      article.className = "history-entry";

      const header = document.createElement("div");
      header.className = "history-entry-header";

      const time = document.createElement("time");
      time.dateTime = entry.sentAt || "";
      time.textContent = formatHistoryTime(entry.sentAt);

      const status = document.createElement("span");
      status.className = `history-status${entry.deleted ? " deleted" : ""}`;
      status.textContent = entry.deleted ? "Deleted from chat" : "In chat";

      const message = document.createElement("p");
      message.textContent = entry.message || "";

      header.append(time, status);
      article.append(header, message);
      historyList.appendChild(article);
    });
}

function showHistory() {
  settingsPanel.hidden = true;
  messages.hidden = true;
  historyPanel.hidden = false;
  historyButton.setAttribute("aria-expanded", "true");
  renderHistory();
}

function showChat() {
  historyPanel.hidden = true;
  messages.hidden = false;
  historyButton.setAttribute("aria-expanded", "false");
  scrollToLatest();
}

function addLoadingMessage() {
  removeWelcome();

  const row = document.createElement("div");
  row.className = "message bot";

  const bubble = document.createElement("div");
  bubble.className = "message-bubble loading";
  bubble.setAttribute("aria-label", "Waiting for webhook response");

  for (let index = 0; index < 3; index += 1) {
    const dot = document.createElement("span");
    dot.className = "loading-dot";
    bubble.appendChild(dot);
  }

  row.appendChild(bubble);
  messages.appendChild(row);
  scrollToLatest();
  return row;
}

function formatResponse(data) {
  if (typeof data === "string") {
    return data;
  }

  if (data === null) {
    return "null";
  }

  if (typeof data === "object") {
    return JSON.stringify(data, null, 2);
  }

  return String(data);
}

function getErrorMessage(error) {
  if (error instanceof TypeError) {
    return "Could not reach the webhook. Check the URL and make sure the server allows browser requests (CORS).";
  }

  return error instanceof Error ? error.message : "The webhook request failed.";
}

function resizeInput() {
  messageInput.style.height = "auto";
  messageInput.style.height = `${Math.min(messageInput.scrollHeight, 130)}px`;
}

settingsButton.addEventListener("click", () => {
  if (settingsPanel.hidden) {
    showChat();
  }
  settingsPanel.hidden = !settingsPanel.hidden;
  if (!settingsPanel.hidden) {
    webhookUrlInput.focus();
  }
});

historyButton.addEventListener("click", () => {
  if (historyPanel.hidden) {
    showHistory();
  } else {
    showChat();
  }
});

closeHistoryButton.addEventListener("click", showChat);

clearHistoryButton.addEventListener("click", () => {
  if (readHistory().length === 0) {
    return;
  }

  if (!window.confirm("Clear all saved sent-message history?")) {
    return;
  }

  try {
    localStorage.removeItem(HISTORY_STORAGE_KEY);
    renderHistory();
  } catch (error) {
    console.error("Could not clear sent message history.", error);
    historySummary.textContent = "History could not be cleared.";
  }
});

historyToggle.addEventListener("change", () => {
  saveHistoryEnabled = historyToggle.checked;

  try {
    localStorage.setItem(SAVE_HISTORY_STORAGE_KEY, String(saveHistoryEnabled));
  } catch (error) {
    saveHistoryEnabled = !saveHistoryEnabled;
    historyToggle.checked = saveHistoryEnabled;
    console.error("Could not save history preference.", error);
    addMessage("The history setting could not be saved in this browser.", "error");
  }
});

saveSettingsButton.addEventListener("click", () => {
  const url = webhookUrlInput.value.trim();

  if (!url) {
    webhookUrlInput.setCustomValidity("Enter a webhook URL.");
    webhookUrlInput.reportValidity();
    return;
  }

  try {
    const parsedUrl = new URL(url);
    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
      throw new Error("Unsupported protocol");
    }
  } catch {
    webhookUrlInput.setCustomValidity("Enter a valid HTTP or HTTPS URL.");
    webhookUrlInput.reportValidity();
    return;
  }

  webhookUrlInput.setCustomValidity("");
  webhookUrl = url;
  localStorage.setItem(STORAGE_KEY, url);
  settingsPanel.hidden = true;
  messageInput.focus();
});

webhookUrlInput.addEventListener("input", () => {
  webhookUrlInput.setCustomValidity("");
});

messageInput.addEventListener("input", resizeInput);

messageInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const message = messageInput.value.trim();
  if (!message) {
    return;
  }

  if (!webhookUrl) {
    settingsPanel.hidden = false;
    webhookUrlInput.focus();
    addMessage("Configure a webhook URL before sending a message.", "error");
    return;
  }

  showChat();
  const historyId = saveHistoryEnabled ? saveSentMessage(message) : null;
  const requestId = createHistoryId();
  const context = getConversationContext();
  conversation.push({ role: "user", content: message, requestId });
  conversation = conversation.slice(-MAX_CONTEXT_MESSAGES);
  addMessage(message, "user", historyId, requestId);
  messageInput.value = "";
  resizeInput();

  sendButton.disabled = true;
  messageInput.disabled = true;
  const loadingRow = addLoadingMessage();

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message,
        conversation: [
          ...context,
          { role: "user", content: message },
        ],
      }),
    });

    const contentType = response.headers.get("content-type") || "";
    const data = contentType.includes("application/json")
      ? await response.json()
      : await response.text();

    loadingRow.remove();

    if (!response.ok) {
      const details = typeof data === "string" ? data : JSON.stringify(data);
      addMessage(`Webhook returned ${response.status}: ${details}`, "error");
      return;
    }

    const reply = formatResponse(data);
    if (conversation.some((entry) => entry.requestId === requestId && entry.role === "user")) {
      conversation.push({ role: "assistant", content: reply, requestId });
      conversation = conversation.slice(-MAX_CONTEXT_MESSAGES);
    }
    addMessage(reply, "bot");
  } catch (error) {
    loadingRow.remove();
    addMessage(getErrorMessage(error), "error");
  } finally {
    sendButton.disabled = false;
    messageInput.disabled = false;
    messageInput.focus();
  }
});
