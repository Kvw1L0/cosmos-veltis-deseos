/**
 * ============================================================================
 * Noche de Deseos — Configuración de Firebase + Adaptador Modo Demo
 * ============================================================================
 *
 * INSTRUCCIONES PARA PRODUCCIÓN:
 * 1. Crea un proyecto en https://console.firebase.google.com/
 * 2. Habilita "Realtime Database" (en modo de prueba o con tus reglas de seguridad).
 * 3. Registra una App Web y pega aquí tu objeto `firebaseConfig`.
 *
 * MODO DEMO AUTOMÁTICO:
 * Mientras `apiKey` o `databaseURL` estén vacíos, la app usará automáticamente
 * `localStorage` + `BroadcastChannel` para sincronizar en tiempo real entre
 * index.html, pantalla.html y admin.html abiertas en distintas pestañas.
 */

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyClGXO8Xz08-qdUva_FZFKZk_Ig8tfAJgE",
  authDomain: "vela-compartida-01a14bed.firebaseapp.com",
  databaseURL: "https://vela-compartida-01a14bed-default-rtdb.firebaseio.com",
  projectId: "vela-compartida-01a14bed",
  storageBucket: "vela-compartida-01a14bed.firebasestorage.app",
  messagingSenderId: "899370760497",
  appId: "1:899370760497:web:2b94cf0e2261b79ec5d810"
};

// Lista configurable de palabras bloqueadas (Filtro anti-troll automático)
const BLOCKED_WORDS = [
  "idiota", "estupido", "estupida", "imbecil", "mierda", "puta", "puto",
  "weon", "weona", "huevon", "huevona", "conchetumare", "ctm", "maricon",
  "culiao", "culiada", "cabron", "pendejo", "pendeja", "verga", "chucha",
  "fuck", "shit", "bitch", "asshole"
];

function normalizeForFilter(text) {
  return (text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function containsBlockedWords(text) {
  const clean = normalizeForFilter(text);
  return BLOCKED_WORDS.some((word) => {
    const regex = new RegExp(`\\b${word}\\b`, "i");
    return regex.test(clean);
  });
}

// ============================================================================
// Sistema de Modales Personalizados (Prohibido alert/confirm/prompt nativos)
// ============================================================================
(function initModalSystem() {
  let backdrop = null;

  function ensureModalDOM() {
    if (backdrop) return backdrop;
    backdrop = document.createElement("div");
    backdrop.className = "nd-modal-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    backdrop.innerHTML = `
      <div class="nd-modal-card">
        <div class="nd-modal-icon" id="ndModalIcon">✦</div>
        <h3 class="nd-modal-title" id="ndModalTitle">Aviso</h3>
        <p class="nd-modal-message" id="ndModalMessage"></p>
        <div id="ndModalBody"></div>
        <div class="nd-modal-actions" id="ndModalActions"></div>
      </div>
    `;
    document.body.appendChild(backdrop);
    return backdrop;
  }

  function showModal({ title = "Noche de Deseos", message = "", icon = "✦", variant = "default", bodyHtml = "", buttons = [] }) {
    return new Promise((resolve) => {
      const el = ensureModalDOM();
      const iconEl = el.querySelector("#ndModalIcon");
      const titleEl = el.querySelector("#ndModalTitle");
      const msgEl = el.querySelector("#ndModalMessage");
      const bodyEl = el.querySelector("#ndModalBody");
      const actionsEl = el.querySelector("#ndModalActions");

      iconEl.textContent = icon;
      iconEl.className = "nd-modal-icon" + (variant === "danger" ? " is-danger" : variant === "success" ? " is-success" : "");
      titleEl.textContent = title;
      msgEl.textContent = message;
      msgEl.style.display = message ? "block" : "none";
      bodyEl.innerHTML = bodyHtml;
      actionsEl.innerHTML = "";

      function close(result) {
        el.classList.remove("is-open");
        document.removeEventListener("keydown", onKeyDown);
        resolve(result);
      }

      function onKeyDown(e) {
        if (e.key === "Escape") close(null);
      }
      document.addEventListener("keydown", onKeyDown);

      buttons.forEach((btnCfg) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `btn ${btnCfg.className || "btn-gold"}`;
        btn.textContent = btnCfg.label;
        btn.addEventListener("click", () => {
          const val = typeof btnCfg.getValue === "function" ? btnCfg.getValue(bodyEl) : btnCfg.value;
          close(val);
        });
        actionsEl.appendChild(btn);
      });

      requestAnimationFrame(() => el.classList.add("is-open"));
    });
  }

  window.NDModal = {
    alert(message, { title = "Atención", icon = "✦", variant = "default", buttonText = "Entendido" } = {}) {
      return showModal({
        title,
        message,
        icon,
        variant,
        buttons: [{ label: buttonText, className: "btn-gold", value: true }]
      });
    },
    confirm(message, {
      title = "Confirmar acción",
      icon = "⚠",
      variant = "danger",
      confirmText = "Confirmar",
      cancelText = "Cancelar",
      confirmClass = "btn-danger"
    } = {}) {
      return showModal({
        title,
        message,
        icon,
        variant,
        buttons: [
          { label: cancelText, className: "btn-ghost", value: false },
          { label: confirmText, className: confirmClass, value: true }
        ]
      });
    },
    promptInput(message, {
      title = "Personalizar",
      icon = "✦",
      defaultValue = "",
      placeholder = "",
      confirmText = "Confirmar",
      cancelText = "Cancelar"
    } = {}) {
      const safeVal = String(defaultValue).replace(/"/g, "&quot;");
      const safePh = String(placeholder).replace(/"/g, "&quot;");
      return showModal({
        title,
        message,
        icon,
        bodyHtml: `
          <div style="margin-bottom: 18px;">
            <input id="ndModalPromptInput" type="text" value="${safeVal}" placeholder="${safePh}"
              style="width:100%;padding:11px 14px;border-radius:12px;border:1px solid rgba(255,209,102,0.35);background:rgba(6,11,25,0.8);color:#F8F9FA;font-family:inherit;font-size:0.95rem;outline:none;" />
          </div>
        `,
        buttons: [
          { label: cancelText, className: "btn-ghost", value: null },
          {
            label: confirmText,
            className: "btn-gold",
            getValue: (bodyEl) => bodyEl.querySelector("#ndModalPromptInput")?.value ?? ""
          }
        ]
      });
    },
    editWish({ author, message }) {
      const safeAuthor = String(author || "").replace(/"/g, "&quot;");
      const safeMsg = String(message || "").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      return showModal({
        title: "Editar Deseo",
        message: "Corrige el texto o el autor antes de proyectarlo en pantalla.",
        icon: "✎",
        bodyHtml: `
          <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:18px;text-align:left;">
            <label style="font-size:0.8rem;color:rgba(248,249,250,0.7);">Autor</label>
            <input id="ndEditAuthor" type="text" maxlength="36" value="${safeAuthor}"
              style="width:100%;padding:10px 12px;border-radius:10px;border:1px solid rgba(255,209,102,0.3);background:rgba(6,11,25,0.8);color:#F8F9FA;font-family:inherit;font-size:0.92rem;outline:none;" />
            <label style="font-size:0.8rem;color:rgba(248,249,250,0.7);">Mensaje (máx. 140)</label>
            <textarea id="ndEditMessage" maxlength="140" rows="3"
              style="width:100%;padding:10px 12px;border-radius:10px;border:1px solid rgba(255,209,102,0.3);background:rgba(6,11,25,0.8);color:#F8F9FA;font-family:inherit;font-size:0.92rem;resize:none;outline:none;">${safeMsg}</textarea>
          </div>
        `,
        buttons: [
          { label: "Cancelar", className: "btn-ghost", value: null },
          {
            label: "Guardar Cambios",
            className: "btn-gold",
            getValue: (bodyEl) => ({
              author: bodyEl.querySelector("#ndEditAuthor")?.value.trim() || author,
              message: bodyEl.querySelector("#ndEditMessage")?.value.trim() || message
            })
          }
        ]
      });
    }
  };
})();

// ============================================================================
// Capa de Datos en Tiempo Real (Firebase v10 Modular o Modo Demo)
// ============================================================================
(function initDatabaseAdapter() {
  const STORAGE_KEY = "noche_deseos_demo_state_v2";
  const CHANNEL_NAME = "noche_deseos_realtime_channel";
  const isDemoMode = !FIREBASE_CONFIG.apiKey || !FIREBASE_CONFIG.databaseURL;

  const DEFAULT_STATE = {
    wishes: {},
    settings: {
      moderationMode: "auto", // "auto" | "manual"
      fireworksThreshold: 10,
      ttsEnabled: false,
      audioEnabled: false,
      cocktailSealed: true,
      activeWishId: null,
      activeWishAuthor: null,
      queueLength: 0
    },
    commands: {
      fireworks: 0,
      highlight: null,
      reset: 0,
      spark: null,
      grandFinale: null,
      reaction: null,
      snowGust: 0,
      goldenTicket: null,
      revelation: 0
    }
  };

  function generateId() {
    return "w_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);
  }

  function normalizeWishes(wishesObj) {
    if (!wishesObj) return [];
    return Object.values(wishesObj).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  }

  // --------------------------------------------------------------------------
  // Implementación MODO DEMO (localStorage + BroadcastChannel)
  // --------------------------------------------------------------------------
  function createDemoAdapter() {
    const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(CHANNEL_NAME) : null;
    const wishListeners = new Set();
    const settingsListeners = new Set();
    const commandListeners = new Set();

    let lastCommandState = {
      fireworks: 0, highlightTs: 0, reset: 0, sparkTs: 0, finaleTs: 0,
      reactionTs: 0, snowGust: 0, goldenTicketTs: 0, revelation: 0
    };

    function readState() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return structuredClone(DEFAULT_STATE);
        const parsed = JSON.parse(raw);
        return {
          wishes: parsed.wishes || {},
          settings: { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) },
          commands: { ...DEFAULT_STATE.commands, ...(parsed.commands || {}) }
        };
      } catch {
        return structuredClone(DEFAULT_STATE);
      }
    }

    function writeState(nextState, eventType = "sync") {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
      if (channel) {
        channel.postMessage({ type: eventType, timestamp: Date.now() });
      }
      notifyAll(nextState);
    }

    function notifyAll(state) {
      const wishesList = normalizeWishes(state.wishes);
      wishListeners.forEach((cb) => cb(wishesList));
      settingsListeners.forEach((cb) => cb(state.settings));

      const cmds = state.commands || {};
      if (cmds.fireworks && cmds.fireworks > lastCommandState.fireworks) {
        lastCommandState.fireworks = cmds.fireworks;
        commandListeners.forEach((cb) => cb({ type: "fireworks", timestamp: cmds.fireworks }));
      }
      if (cmds.highlight && cmds.highlight.timestamp > lastCommandState.highlightTs) {
        lastCommandState.highlightTs = cmds.highlight.timestamp;
        commandListeners.forEach((cb) => cb({ type: "highlight", wishId: cmds.highlight.wishId, timestamp: cmds.highlight.timestamp }));
      }
      if (cmds.spark && cmds.spark.timestamp > lastCommandState.sparkTs) {
        lastCommandState.sparkTs = cmds.spark.timestamp;
        commandListeners.forEach((cb) => cb({ type: "spark", color: cmds.spark.color, timestamp: cmds.spark.timestamp }));
      }
      if (cmds.grandFinale && cmds.grandFinale.timestamp > lastCommandState.finaleTs) {
        lastCommandState.finaleTs = cmds.grandFinale.timestamp;
        commandListeners.forEach((cb) => cb({ type: "grandFinale", message: cmds.grandFinale.message, timestamp: cmds.grandFinale.timestamp }));
      }
      if (cmds.reaction && cmds.reaction.timestamp > lastCommandState.reactionTs) {
        lastCommandState.reactionTs = cmds.reaction.timestamp;
        commandListeners.forEach((cb) => cb({ type: "reaction", emoji: cmds.reaction.emoji, wishId: cmds.reaction.wishId, timestamp: cmds.reaction.timestamp }));
      }
      if (cmds.snowGust && cmds.snowGust > lastCommandState.snowGust) {
        lastCommandState.snowGust = cmds.snowGust;
        commandListeners.forEach((cb) => cb({ type: "snowGust", timestamp: cmds.snowGust }));
      }
      if (cmds.goldenTicket && cmds.goldenTicket.timestamp > lastCommandState.goldenTicketTs) {
        lastCommandState.goldenTicketTs = cmds.goldenTicket.timestamp;
        commandListeners.forEach((cb) => cb({ type: "goldenTicket", wishId: cmds.goldenTicket.wishId, code: cmds.goldenTicket.code, timestamp: cmds.goldenTicket.timestamp }));
      }
      const revTs = typeof cmds.revelation === "object" ? cmds.revelation?.timestamp : cmds.revelation;
      const revBatch = typeof cmds.revelation === "object" ? (cmds.revelation?.batchSize || 1) : 1;
      if (revTs && revTs > lastCommandState.revelation) {
        lastCommandState.revelation = revTs;
        commandListeners.forEach((cb) => cb({ type: "revelation", batchSize: revBatch, timestamp: revTs }));
      }
      if (cmds.reset && cmds.reset > lastCommandState.reset) {
        lastCommandState.reset = cmds.reset;
        commandListeners.forEach((cb) => cb({ type: "reset", timestamp: cmds.reset }));
      }
    }

    const initial = readState();
    lastCommandState = {
      fireworks: initial.commands.fireworks || 0,
      highlightTs: initial.commands.highlight ? initial.commands.highlight.timestamp : 0,
      reset: initial.commands.reset || 0,
      sparkTs: initial.commands.spark ? initial.commands.spark.timestamp : 0,
      finaleTs: initial.commands.grandFinale ? initial.commands.grandFinale.timestamp : 0,
      reactionTs: initial.commands.reaction ? initial.commands.reaction.timestamp : 0,
      snowGust: initial.commands.snowGust || 0,
      goldenTicketTs: initial.commands.goldenTicket ? initial.commands.goldenTicket.timestamp : 0,
      revelation: initial.commands.revelation || 0
    };
    if (!localStorage.getItem(STORAGE_KEY)) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
    }

    if (channel) {
      channel.addEventListener("message", () => {
        notifyAll(readState());
      });
    }
    window.addEventListener("storage", (e) => {
      if (e.key === STORAGE_KEY) {
        notifyAll(readState());
      }
    });

    return {
      isDemoMode: true,
      async init() {
        return { isDemoMode: true };
      },
      subscribeWishes(cb) {
        wishListeners.add(cb);
        cb(normalizeWishes(readState().wishes));
        return () => wishListeners.delete(cb);
      },
      subscribeWishById(wishId, cb) {
        const handler = (wishes) => {
          const found = wishes.find((w) => w.id === wishId) || null;
          cb(found);
        };
        wishListeners.add(handler);
        handler(normalizeWishes(readState().wishes));
        return () => wishListeners.delete(handler);
      },
      subscribeSettings(cb) {
        settingsListeners.add(cb);
        cb(readState().settings);
        return () => settingsListeners.delete(cb);
      },
      subscribeCommands(cb) {
        commandListeners.add(cb);
        return () => commandListeners.delete(cb);
      },
      async addWish({ author, message, color, symbol, avatar = null }) {
        const state = readState();
        const now = Date.now();
        const flagged = containsBlockedWords(message) || containsBlockedWords(author);
        const isAuto = state.settings.moderationMode === "auto" && !flagged;
        const wish = {
          id: generateId(),
          author: author.trim(),
          message: message.trim(),
          color: color || "gold",
          symbol: symbol || "✦",
          avatar: avatar || null,
          flagged,
          status: isAuto ? "approved" : "pending",
          createdAt: now,
          approvedAt: isAuto ? now : null
        };
        state.wishes[wish.id] = wish;
        writeState(state);
        return wish;
      },
      async updateWishStatus(id, status) {
        const state = readState();
        if (!state.wishes[id]) return;
        state.wishes[id].status = status;
        if (status === "approved" && !state.wishes[id].approvedAt) {
          state.wishes[id].approvedAt = Date.now();
        }
        writeState(state);
      },
      async updateWishContent(id, { author, message }) {
        const state = readState();
        if (!state.wishes[id]) return;
        state.wishes[id].author = author.trim();
        state.wishes[id].message = message.trim();
        state.wishes[id].flagged = false;
        writeState(state);
      },
      async setModerationMode(mode) {
        const state = readState();
        state.settings.moderationMode = mode === "manual" ? "manual" : "auto";
        writeState(state);
      },
      async setTtsEnabled(enabled) {
        const state = readState();
        state.settings.ttsEnabled = Boolean(enabled);
        writeState(state);
      },
      async setAudioEnabled(enabled) {
        const state = readState();
        state.settings.audioEnabled = Boolean(enabled);
        writeState(state);
      },
      async setCocktailSealed(enabled) {
        const state = readState();
        state.settings.cocktailSealed = Boolean(enabled);
        writeState(state);
      },
      async triggerRevelation(batchSize = 1) {
        const state = readState();
        state.settings.cocktailSealed = false;
        state.commands.revelation = { timestamp: Date.now(), batchSize };
        writeState(state, "command");
      },
      async setActiveWish(wishId) {
        const state = readState();
        state.settings.activeWishId = wishId || null;
        writeState(state);
      },
      async setActiveStageState({ activeWishId = null, activeWishAuthor = null, queueLength = 0 } = {}) {
        const state = readState();
        state.settings.activeWishId = activeWishId;
        state.settings.activeWishAuthor = activeWishAuthor;
        state.settings.queueLength = queueLength;
        writeState(state);
      },
      async triggerFireworks() {
        const state = readState();
        state.commands.fireworks = Date.now();
        writeState(state, "command");
      },
      async triggerHighlight(wishId) {
        const state = readState();
        state.commands.highlight = { wishId, timestamp: Date.now() };
        writeState(state, "command");
      },
      async triggerSpark(color = "gold") {
        const state = readState();
        state.commands.spark = { color, timestamp: Date.now() };
        writeState(state, "command");
      },
      async triggerGrandFinale(message) {
        const state = readState();
        state.commands.grandFinale = { message, timestamp: Date.now() };
        writeState(state, "command");
      },
      async triggerReaction(emoji, wishId) {
        const state = readState();
        state.commands.reaction = { emoji, wishId, timestamp: Date.now() };
        writeState(state, "command");
      },
      async triggerSnowGust() {
        const state = readState();
        state.commands.snowGust = Date.now();
        writeState(state, "command");
      },
      async triggerGoldenTicket(wishId, code) {
        const state = readState();
        state.commands.goldenTicket = { wishId, code, timestamp: Date.now() };
        writeState(state, "command");
      },
      async resetAll() {
        const state = readState();
        state.wishes = {};
        state.settings.activeWishId = null;
        state.settings.cocktailSealed = true;
        state.commands.reset = Date.now();
        writeState(state, "reset");
      }
    };
  }

  // --------------------------------------------------------------------------
  // Implementación FIREBASE REALTIME DATABASE (SDK Modular v10 vía CDN)
  // --------------------------------------------------------------------------
  function createFirebaseAdapter() {
    let db = null;
    let fbDb = null;
    let currentSettings = { ...DEFAULT_STATE.settings };
    let initialized = false;
    let initPromise = null;

    const commandBaseline = {
      fireworks: Date.now(),
      highlightTs: Date.now(),
      reset: Date.now(),
      sparkTs: Date.now(),
      finaleTs: Date.now(),
      reactionTs: Date.now(),
      snowGust: Date.now(),
      goldenTicketTs: Date.now(),
      revelation: Date.now()
    };

    async function ensureInit() {
      if (initialized) return { isDemoMode: false };
      if (initPromise) return initPromise;

      initPromise = (async () => {
        const [{ initializeApp }, databaseMod] = await Promise.all([
          import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js"),
          import("https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js")
        ]);
        const app = initializeApp(FIREBASE_CONFIG);
        db = databaseMod.getDatabase(app);
        fbDb = databaseMod;

        const settingsRef = fbDb.ref(db, "settings");
        const snap = await fbDb.get(settingsRef);
        if (!snap.exists()) {
          await fbDb.set(settingsRef, DEFAULT_STATE.settings);
        } else {
          currentSettings = { ...DEFAULT_STATE.settings, ...snap.val() };
        }
        initialized = true;
        return { isDemoMode: false };
      })();

      return initPromise;
    }

    return {
      isDemoMode: false,
      init: ensureInit,
      subscribeWishes(cb) {
        let unsub = () => {};
        ensureInit().then(() => {
          const wishesRef = fbDb.ref(db, "wishes");
          unsub = fbDb.onValue(wishesRef, (snapshot) => {
            cb(normalizeWishes(snapshot.val()));
          });
        });
        return () => unsub();
      },
      subscribeWishById(wishId, cb) {
        let unsub = () => {};
        ensureInit().then(() => {
          const wishRef = fbDb.ref(db, `wishes/${wishId}`);
          unsub = fbDb.onValue(wishRef, (snapshot) => {
            cb(snapshot.val() || null);
          });
        });
        return () => unsub();
      },
      subscribeSettings(cb) {
        let unsub = () => {};
        ensureInit().then(() => {
          const settingsRef = fbDb.ref(db, "settings");
          unsub = fbDb.onValue(settingsRef, (snapshot) => {
            currentSettings = { ...DEFAULT_STATE.settings, ...(snapshot.val() || {}) };
            cb(currentSettings);
          });
        });
        return () => unsub();
      },
      subscribeCommands(cb) {
        let unsub = () => {};
        ensureInit().then(() => {
          const cmdRef = fbDb.ref(db, "commands");
          unsub = fbDb.onValue(cmdRef, (snapshot) => {
            const cmds = snapshot.val() || {};
            if (cmds.fireworks && cmds.fireworks > commandBaseline.fireworks) {
              commandBaseline.fireworks = cmds.fireworks;
              cb({ type: "fireworks", timestamp: cmds.fireworks });
            }
            if (cmds.highlight && cmds.highlight.timestamp > commandBaseline.highlightTs) {
              commandBaseline.highlightTs = cmds.highlight.timestamp;
              cb({ type: "highlight", wishId: cmds.highlight.wishId, timestamp: cmds.highlight.timestamp });
            }
            if (cmds.spark && cmds.spark.timestamp > commandBaseline.sparkTs) {
              commandBaseline.sparkTs = cmds.spark.timestamp;
              cb({ type: "spark", color: cmds.spark.color, timestamp: cmds.spark.timestamp });
            }
            if (cmds.grandFinale && cmds.grandFinale.timestamp > commandBaseline.finaleTs) {
              commandBaseline.finaleTs = cmds.grandFinale.timestamp;
              cb({ type: "grandFinale", message: cmds.grandFinale.message, timestamp: cmds.grandFinale.timestamp });
            }
            if (cmds.reaction && cmds.reaction.timestamp > commandBaseline.reactionTs) {
              commandBaseline.reactionTs = cmds.reaction.timestamp;
              cb({ type: "reaction", emoji: cmds.reaction.emoji, wishId: cmds.reaction.wishId, timestamp: cmds.reaction.timestamp });
            }
            if (cmds.snowGust && cmds.snowGust > commandBaseline.snowGust) {
              commandBaseline.snowGust = cmds.snowGust;
              cb({ type: "snowGust", timestamp: cmds.snowGust });
            }
            if (cmds.goldenTicket && cmds.goldenTicket.timestamp > commandBaseline.goldenTicketTs) {
              commandBaseline.goldenTicketTs = cmds.goldenTicket.timestamp;
              cb({ type: "goldenTicket", wishId: cmds.goldenTicket.wishId, code: cmds.goldenTicket.code, timestamp: cmds.goldenTicket.timestamp });
            }
            const revTs = typeof cmds.revelation === "object" ? cmds.revelation?.timestamp : cmds.revelation;
            const revBatch = typeof cmds.revelation === "object" ? (cmds.revelation?.batchSize || 1) : 1;
            if (revTs && revTs > commandBaseline.revelation) {
              commandBaseline.revelation = revTs;
              cb({ type: "revelation", batchSize: revBatch, timestamp: revTs });
            }
            if (cmds.reset && cmds.reset > commandBaseline.reset) {
              commandBaseline.reset = cmds.reset;
              cb({ type: "reset", timestamp: cmds.reset });
            }
          });
        });
        return () => unsub();
      },
      async addWish({ author, message, color, symbol, avatar = null }) {
        await ensureInit();
        const now = Date.now();
        const flagged = containsBlockedWords(message) || containsBlockedWords(author);
        const isAuto = currentSettings.moderationMode === "auto" && !flagged;
        const id = generateId();
        const wish = {
          id,
          author: author.trim(),
          message: message.trim(),
          color: color || "gold",
          symbol: symbol || "✦",
          avatar: avatar || null,
          flagged,
          status: isAuto ? "approved" : "pending",
          createdAt: now,
          approvedAt: isAuto ? now : null
        };
        await fbDb.set(fbDb.ref(db, `wishes/${id}`), wish);
        return wish;
      },
      async updateWishStatus(id, status) {
        await ensureInit();
        const updates = { status };
        if (status === "approved") {
          updates.approvedAt = Date.now();
        }
        await fbDb.update(fbDb.ref(db, `wishes/${id}`), updates);
      },
      async updateWishContent(id, { author, message }) {
        await ensureInit();
        await fbDb.update(fbDb.ref(db, `wishes/${id}`), {
          author: author.trim(),
          message: message.trim(),
          flagged: false
        });
      },
      async setModerationMode(mode) {
        await ensureInit();
        await fbDb.update(fbDb.ref(db, "settings"), {
          moderationMode: mode === "manual" ? "manual" : "auto"
        });
      },
      async setTtsEnabled(enabled) {
        await ensureInit();
        await fbDb.update(fbDb.ref(db, "settings"), { ttsEnabled: Boolean(enabled) });
      },
      async setAudioEnabled(enabled) {
        await ensureInit();
        await fbDb.update(fbDb.ref(db, "settings"), { audioEnabled: Boolean(enabled) });
      },
      async setCocktailSealed(enabled) {
        await ensureInit();
        await fbDb.update(fbDb.ref(db, "settings"), { cocktailSealed: Boolean(enabled) });
      },
      async triggerRevelation(batchSize = 1) {
        await ensureInit();
        await fbDb.update(fbDb.ref(db, "settings"), { cocktailSealed: false });
        await fbDb.update(fbDb.ref(db, "commands"), { revelation: { timestamp: Date.now(), batchSize } });
      },
      async setActiveWish(wishId) {
        await ensureInit();
        await fbDb.update(fbDb.ref(db, "settings"), { activeWishId: wishId || null });
      },
      async setActiveStageState({ activeWishId = null, activeWishAuthor = null, queueLength = 0 } = {}) {
        await ensureInit();
        await fbDb.update(fbDb.ref(db, "settings"), {
          activeWishId,
          activeWishAuthor,
          queueLength
        });
      },
      async triggerFireworks() {
        await ensureInit();
        await fbDb.update(fbDb.ref(db, "commands"), { fireworks: Date.now() });
      },
      async triggerHighlight(wishId) {
        await ensureInit();
        await fbDb.update(fbDb.ref(db, "commands"), {
          highlight: { wishId, timestamp: Date.now() }
        });
      },
      async triggerSpark(color = "gold") {
        await ensureInit();
        await fbDb.update(fbDb.ref(db, "commands"), {
          spark: { color, timestamp: Date.now() }
        });
      },
      async triggerGrandFinale(message) {
        await ensureInit();
        await fbDb.update(fbDb.ref(db, "commands"), {
          grandFinale: { message, timestamp: Date.now() }
        });
      },
      async triggerReaction(emoji, wishId) {
        await ensureInit();
        await fbDb.update(fbDb.ref(db, "commands"), {
          reaction: { emoji, wishId, timestamp: Date.now() }
        });
      },
      async triggerSnowGust() {
        await ensureInit();
        await fbDb.update(fbDb.ref(db, "commands"), { snowGust: Date.now() });
      },
      async triggerGoldenTicket(wishId, code) {
        await ensureInit();
        await fbDb.update(fbDb.ref(db, "commands"), {
          goldenTicket: { wishId, code, timestamp: Date.now() }
        });
      },
      async resetAll() {
        await ensureInit();
        await fbDb.set(fbDb.ref(db, "wishes"), null);
        await fbDb.update(fbDb.ref(db, "settings"), { activeWishId: null, cocktailSealed: true });
        await fbDb.update(fbDb.ref(db, "commands"), { reset: Date.now() });
      }
    };
  }

  window.NocheDeseosDB = isDemoMode ? createDemoAdapter() : createFirebaseAdapter();
})();
