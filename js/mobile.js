/**
 * ============================================================================
 * Noche de Deseos — Lógica de Vista Móvil (index.html)
 * ============================================================================
 */

(function () {
  "use strict";

  const COLOR_RGB = {
    gold: "255, 209, 102",
    purple: "168, 85, 247",
    red: "230, 57, 70",
    green: "34, 197, 94",
    cyan: "0, 212, 255",
    emerald: "46, 196, 182"
  };

  // --------------------------------------------------------------------------
  // 1. Fondo de nieve + Chispas reactivas al dedo (Canvas)
  // --------------------------------------------------------------------------
  const mobileSparks = [];
  const solarWaves = [];

  function spawnSolarShockwave() {
    solarWaves.push({
      x: window.innerWidth * 0.5,
      y: window.innerHeight * 0.5,
      r: 20,
      maxR: Math.max(window.innerWidth, window.innerHeight) * 0.85,
      alpha: 0.95
    });
  }

  function spawnMobileSparks(x, y, colorKey = "gold", count = 4) {
    const rgb = COLOR_RGB[colorKey] || COLOR_RGB.gold;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.6 + Math.random() * 2.8;
      mobileSparks.push({
        x: x + (Math.random() - 0.5) * 16,
        y: y + (Math.random() - 0.5) * 16,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.8,
        life: 1,
        decay: 0.025 + Math.random() * 0.025,
        r: 1.5 + Math.random() * 2.5,
        rgb
      });
    }
  }

  function initMobileSnow() {
    const canvas = document.getElementById("mobileSnowCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let width = 0;
    let height = 0;
    const flakes = [];
    const FLAKE_COUNT = 45;

    function resize() {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    }

    resize();
    window.addEventListener("resize", resize);

    for (let i = 0; i < FLAKE_COUNT; i++) {
      flakes.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.6 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
        speed: 0.015 + Math.random() * 0.03
      });
    }

    function render() {
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        f.phase += f.speed;
        const alpha = 0.18 + (Math.sin(f.phase) + 1) * 0.32;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 238, 196, ${alpha})`;
        ctx.fill();
      }

      for (let i = mobileSparks.length - 1; i >= 0; i--) {
        const sp = mobileSparks[i];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.life -= sp.decay;
        if (sp.life <= 0) {
          mobileSparks.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r * sp.life, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${sp.rgb}, ${sp.life})`;
        ctx.fill();
      }

      for (let i = solarWaves.length - 1; i >= 0; i--) {
        const w = solarWaves[i];
        w.r += 16;
        w.alpha *= 0.93;
        if (w.r >= w.maxR || w.alpha < 0.03) {
          solarWaves.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(245, 184, 46, ${w.alpha})`;
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      requestAnimationFrame(render);
    }
    requestAnimationFrame(render);
  }

  // --------------------------------------------------------------------------
  // 2. Audio Háptico / Sonido Sutil en Móvil (Web Audio API)
  // --------------------------------------------------------------------------
  const MobileSound = {
    ctx: null,
    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    },
    playLaunch() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const notes = [523.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.055);
        gain.gain.setValueAtTime(0.001, now + idx * 0.055);
        gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.055 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.055 + 0.45);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + idx * 0.055);
        osc.stop(now + idx * 0.055 + 0.48);
      });
    }
  };

  // --------------------------------------------------------------------------
  // 3. Módulo de Voz a Texto (Web Speech API, modular para OpenAI Whisper)
  // --------------------------------------------------------------------------
  class VoiceRecorder {
    constructor({ lang = "es-CL", onTranscript, onStateChange, onError } = {}) {
      this.lang = lang;
      this.onTranscript = onTranscript || (() => {});
      this.onStateChange = onStateChange || (() => {});
      this.onError = onError || (() => {});
      this.isRecording = false;
      this.recognition = null;

      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        this.recognition = new SpeechRecognition();
        this.recognition.lang = this.lang;
        this.recognition.interimResults = true;
        this.recognition.continuous = false;

        this.recognition.onresult = (event) => {
          let transcript = "";
          for (let i = event.resultIndex; i < event.results.length; i++) {
            transcript += event.results[i][0].transcript;
          }
          const isFinal = event.results[event.results.length - 1].isFinal;
          this.onTranscript(transcript.trim(), isFinal);
        };

        this.recognition.onerror = (event) => {
          this.isRecording = false;
          this.onStateChange(false);
          if (event.error === "not-allowed" || event.error === "service-not-allowed") {
            this.onError("Permiso de micrófono denegado. Actívalo en tu navegador para dictar tu deseo.");
          } else if (event.error === "language-not-supported" && this.lang !== "es-ES") {
            this.lang = "es-ES";
            this.recognition.lang = "es-ES";
          } else if (event.error !== "aborted" && event.error !== "no-speech") {
            this.onError("No pudimos capturar tu voz. Intenta escribir tu deseo.");
          }
        };

        this.recognition.onend = () => {
          this.isRecording = false;
          this.onStateChange(false);
        };
      }
    }

    isSupported() {
      return Boolean(this.recognition);
    }

    toggle() {
      if (!this.isSupported()) return;
      if (this.isRecording) {
        this.stop();
      } else {
        this.start();
      }
    }

    start() {
      if (!this.recognition || this.isRecording) return;
      /*
       * PUNTO DE EXTENSIÓN PARA OPENAI WHISPER:
       * Para migrar a Whisper en el futuro, reemplaza este método por
       * `navigator.mediaDevices.getUserMedia({ audio: true })` + MediaRecorder,
       * enviando el Blob de audio al endpoint `/api/transcribe` (Whisper).
       */
      try {
        this.isRecording = true;
        this.onStateChange(true);
        this.recognition.start();
      } catch {
        this.isRecording = false;
        this.onStateChange(false);
      }
    }

    stop() {
      if (!this.recognition || !this.isRecording) return;
      this.recognition.stop();
      this.isRecording = false;
      this.onStateChange(false);
    }
  }

  // --------------------------------------------------------------------------
  // 4. Estado y Elementos del DOM
  // --------------------------------------------------------------------------
  const state = {
    author: sessionStorage.getItem("nd_author") || "",
    message: "",
    color: "gold",
    symbol: "✦",
    avatar: null,
    currentStep: 1,
    isLaunching: false,
    lastWishId: null,
    myWish: null,
    unsubMyWish: null,
    activeWishId: null,
    activeWishAuthor: null,
    queueLength: 0,
    myWishIds: JSON.parse(localStorage.getItem("nd_my_wish_ids") || "[]")
  };

  const els = {
    connectionBadge: document.getElementById("connectionBadge"),
    connectionLabel: document.getElementById("connectionLabel"),
    steps: {
      1: document.getElementById("step1"),
      2: document.getElementById("step2"),
      3: document.getElementById("step3"),
      4: document.getElementById("step4")
    },
    authorInput: document.getElementById("authorInput"),
    toStep2Btn: document.getElementById("toStep2Btn"),
    authorDisplay: document.getElementById("authorDisplay"),
    editAuthorBtn: document.getElementById("editAuthorBtn"),
    wishInput: document.getElementById("wishInput"),
    charCounter: document.getElementById("charCounter"),
    inspirationChips: document.getElementById("inspirationChips"),
    micBtn: document.getElementById("micBtn"),
    colorPicker: document.getElementById("colorPicker"),
    symbolPicker: document.getElementById("symbolPicker"),
    selfieInput: document.getElementById("selfieInput"),
    addSelfieBtn: document.getElementById("addSelfieBtn"),
    clearSelfieBtn: document.getElementById("clearSelfieBtn"),
    selfieThumb: document.getElementById("selfieThumb"),
    selfieStatusText: document.getElementById("selfieStatusText"),
    prepareWishBtn: document.getElementById("prepareWishBtn"),
    colorMeaningDesc: document.getElementById("colorMeaningDesc"),
    step2Heading: document.getElementById("step2Heading"),
    wishLabel: document.getElementById("wishLabel"),
    swipeCueText: document.getElementById("swipeCueText"),
    step4Heading: document.getElementById("step4Heading"),
    formationCore: document.getElementById("formationCore"),
    formationRing: document.getElementById("formationRing"),
    formationRingOuter: document.getElementById("formationRingOuter"),
    ornamentSphere: document.getElementById("ornamentSphere"),
    ornamentAvatar: document.getElementById("ornamentAvatar"),
    ornamentSymbol: document.getElementById("ornamentSymbol"),
    spherePreviewText: document.getElementById("spherePreviewText"),
    backToEditBtn: document.getElementById("backToEditBtn"),
    blowToLaunchBtn: document.getElementById("blowToLaunchBtn"),
    liveStatusPill: document.getElementById("liveStatusPill"),
    confirmationMsg: document.getElementById("confirmationMsg"),
    stageReactionsBox: document.getElementById("stageReactionsBox"),
    stageActiveAuthor: document.getElementById("stageActiveAuthor"),
    reactionBtns: document.getElementById("reactionBtns"),
    sendSparkBtn: document.getElementById("sendSparkBtn"),
    shakeSnowBtn: document.getElementById("shakeSnowBtn"),
    downloadPostcardBtn: document.getElementById("downloadPostcardBtn"),
    sendAnotherBtn: document.getElementById("sendAnotherBtn"),
    lightshowOverlay: document.getElementById("lightshowOverlay"),
    goldenWinnerOverlay: document.getElementById("goldenWinnerOverlay"),
    goldenWinnerCode: document.getElementById("goldenWinnerCode"),
    closeGoldenWinnerBtn: document.getElementById("closeGoldenWinnerBtn")
  };

  function watchMyWish(wishId) {
    if (typeof state.unsubMyWish === "function") {
      state.unsubMyWish();
      state.unsubMyWish = null;
    }
    state.lastWishId = wishId;
    if (!wishId) return;
    state.unsubMyWish = window.NocheDeseosDB.subscribeWishById(wishId, (wish) => {
      state.myWish = wish;
      updateLiveWishStatus();
    });
  }

  let lastAlertedActiveId = null;

  function updateLiveWishStatus() {
    if (els.stageReactionsBox) {
      if (state.activeWishId && state.activeWishAuthor && state.currentStep === 4) {
        els.stageActiveAuthor.textContent = state.activeWishAuthor;
        els.stageReactionsBox.classList.remove("is-hidden");
      } else {
        els.stageReactionsBox.classList.add("is-hidden");
      }
    }

    if (!state.lastWishId || state.currentStep !== 4) return;
    const myWish = state.myWish;
    const pill = els.liveStatusPill;
    if (!pill) return;

    if (state.activeWishId && state.activeWishId === state.lastWishId) {
      pill.textContent = "✦ ¡Tu estrella está brillando en el escenario ahora!";
      pill.classList.add("is-spotlight");
      if (lastAlertedActiveId !== state.lastWishId) {
        lastAlertedActiveId = state.lastWishId;
        if (typeof navigator.vibrate === "function") navigator.vibrate([120, 60, 120]);
        spawnSolarShockwave();
      }
      return;
    }

    const ORBIT_NAMES = {
      gold: "Órbita Dorada",
      purple: "Órbita Morada",
      red: "Órbita Carmesí",
      green: "Órbita Esmeralda",
      cyan: "Órbita Calipso"
    };
    const orbitLabel = ORBIT_NAMES[state.color] || "Órbita Dorada";

    pill.classList.remove("is-spotlight");
    if (!myWish || myWish.status === "pending") {
      pill.textContent = `Pase Estelar · ${orbitLabel} (En revisión)`;
    } else if (myWish.status === "rejected") {
      pill.textContent = "No pudo mostrarse en pantalla";
    } else if (state.queueLength > 0) {
      pill.textContent = `Pase Estelar · ${orbitLabel} · Cola #${state.queueLength}`;
    } else {
      pill.textContent = `✦ Pase Estelar · ${orbitLabel}`;
    }
  }

  function downloadStoriesPostcard() {
    const c = document.createElement("canvas");
    c.width = 1080;
    c.height = 1920;
    const g = c.getContext("2d");

    // Fondo KV Hilos de Oro (obsidiana + horizonte ámbar)
    const grad = g.createLinearGradient(0, 0, 0, 1920);
    grad.addColorStop(0, "#040405");
    grad.addColorStop(0.65, "#0B0805");
    grad.addColorStop(0.88, "#261505");
    grad.addColorStop(1, "#090705");
    g.fillStyle = grad;
    g.fillRect(0, 0, 1080, 1920);

    // Estrellas sutiles
    for (let i = 0; i < 90; i++) {
      const sx = (Math.sin(i * 91.7) * 0.5 + 0.5) * 1080;
      const sy = (Math.cos(i * 47.3) * 0.5 + 0.5) * 1920;
      const sr = 1 + (i % 3);
      g.beginPath();
      g.arc(sx, sy, sr, 0, Math.PI * 2);
      g.fillStyle = `rgba(245, 184, 46, ${0.25 + (i % 5) * 0.12})`;
      g.fill();
    }

    // Marco doble postal
    g.strokeStyle = "rgba(245, 184, 46, 0.58)";
    g.lineWidth = 4;
    g.strokeRect(70, 140, 940, 1640);
    g.strokeStyle = "rgba(245, 184, 46, 0.25)";
    g.lineWidth = 2;
    g.strokeRect(92, 162, 896, 1596);

    // Título superior
    g.textAlign = "center";
    g.fillStyle = "#F5B82E";
    g.font = "600 32px Montserrat, Outfit, sans-serif";
    g.fillText("✦  HILOS DE ORO · DESEOS 2027  ✦", 540, 310);

    // Esfera luminosa central
    const rgb = COLOR_RGB[state.color] || COLOR_RGB.gold;
    const orbGlow = g.createRadialGradient(540, 560, 10, 540, 560, 190);
    orbGlow.addColorStop(0, `rgba(${rgb}, 0.85)`);
    orbGlow.addColorStop(0.45, `rgba(${rgb}, 0.28)`);
    orbGlow.addColorStop(1, `rgba(${rgb}, 0)`);
    g.fillStyle = orbGlow;
    g.beginPath();
    g.arc(540, 560, 190, 0, Math.PI * 2);
    g.fill();

    g.beginPath();
    g.arc(540, 560, 82, 0, Math.PI * 2);
    g.fillStyle = `rgba(${rgb}, 0.95)`;
    g.fill();

    g.fillStyle = "#FFFFFF";
    g.font = "700 64px sans-serif";
    g.fillText(state.symbol || "✦", 540, 582);

    // Mensaje envuelto
    g.fillStyle = "#F8F9FA";
    g.font = "700 54px Cinzel, Georgia, serif";
    const words = (`“${state.message}”`).split(" ");
    const lines = [];
    let currentLine = "";
    for (const w of words) {
      const test = currentLine ? `${currentLine} ${w}` : w;
      if (g.measureText(test).width > 780) {
        lines.push(currentLine);
        currentLine = w;
      } else {
        currentLine = test;
      }
    }
    if (currentLine) lines.push(currentLine);

    let y = 840;
    for (const line of lines) {
      g.fillText(line, 540, y);
      y += 76;
    }

    // Divisor y autor
    g.fillStyle = "#FFD166";
    g.font = "600 34px Outfit, sans-serif";
    g.fillText("— ✦ ❄ ✦ —", 540, y + 60);
    g.font = "600 42px Outfit, sans-serif";
    g.fillText(`— ${state.author}`, 540, y + 135);

    // Footer
    g.fillStyle = "rgba(248, 249, 250, 0.55)";
    g.font = "400 28px Outfit, sans-serif";
    g.fillText("Mi estrella iluminando la constelación en vivo", 540, 1690);

    const link = document.createElement("a");
    link.download = "mi-deseo-navidad.png";
    link.href = c.toDataURL("image/png");
    link.click();
  }

  // --------------------------------------------------------------------------
  // 5. Transición de Pasos con GSAP
  // --------------------------------------------------------------------------
  function goToStep(nextStep) {
    const prevEl = els.steps[state.currentStep];
    const nextEl = els.steps[nextStep];
    if (!nextEl || state.currentStep === nextStep) return;

    const direction = nextStep > state.currentStep ? 1 : -1;
    state.currentStep = nextStep;

    gsap.to(prevEl, {
      opacity: 0,
      y: -24 * direction,
      scale: 0.96,
      duration: 0.25,
      ease: "power2.in",
      onComplete: () => {
        prevEl.classList.add("is-hidden");
        nextEl.classList.remove("is-hidden");
        gsap.fromTo(
          nextEl,
          { opacity: 0, y: 28 * direction, scale: 0.96 },
          { opacity: 1, y: 0, scale: 1, duration: 0.35, ease: "power3.out" }
        );
        if (nextStep === 4) updateLiveWishStatus();
      }
    });
  }

  // --------------------------------------------------------------------------
  // 6. Inicialización de UI & Eventos
  // --------------------------------------------------------------------------
  async function init() {
    initMobileSnow();

    const { isDemoMode } = await window.NocheDeseosDB.init();
    if (els.connectionBadge && els.connectionLabel) {
      if (isDemoMode) {
        els.connectionLabel.textContent = "Modo Demo";
      } else {
        els.connectionBadge.classList.add("is-live");
        els.connectionLabel.textContent = "Conectado";
      }
    }

    window.NocheDeseosDB.subscribeSettings((settings) => {
      state.activeWishId = settings.activeWishId || null;
      state.activeWishAuthor = settings.activeWishAuthor || null;
      state.queueLength = settings.queueLength || 0;
      updateLiveWishStatus();
    });

    if (state.author) {
      els.authorInput.value = state.author;
    }

    function getFirstName(fullName) {
      const first = String(fullName || "").trim().split(/\s+/)[0] || "";
      if (!first) return "";
      return first.charAt(0).toUpperCase() + first.slice(1);
    }

    function applyPersonalization(fullName) {
      const firstName = getFirstName(fullName);
      if (!firstName) return;
      if (els.step2Heading) els.step2Heading.textContent = `${firstName}, crea tu estrella`;
      if (els.wishLabel) els.wishLabel.textContent = `${firstName}, escribe tu deseo`;
      if (els.swipeCueText) els.swipeCueText.textContent = `${firstName}, desliza hacia arriba para lanzar`;
      if (els.step4Heading) els.step4Heading.textContent = `¡Deseo enviado, ${firstName}!`;
    }

    // Paso 1 -> Paso 2
    function handleStep1Next() {
      MobileSound.unlock();
      const name = els.authorInput.value.trim();
      if (!name) {
        window.NDModal.alert("Por favor ingresa tu nombre para continuar.", {
          title: "Falta tu nombre",
          icon: "✦"
        });
        return;
      }
      state.author = name;
      sessionStorage.setItem("nd_author", name);
      if (els.authorDisplay) els.authorDisplay.textContent = name;
      applyPersonalization(name);
      goToStep(2);
    }

    els.toStep2Btn.addEventListener("click", handleStep1Next);
    els.authorInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") handleStep1Next();
    });

    if (els.editAuthorBtn) {
      els.editAuthorBtn.addEventListener("click", () => goToStep(1));
    }

    // Contador de caracteres
    function updateCharCounter() {
      const len = els.wishInput.value.length;
      els.charCounter.textContent = `${len} / 140`;
      els.charCounter.classList.toggle("is-limit", len >= 140);
    }
    els.wishInput.addEventListener("input", updateCharCounter);

    // Chips de inspiración rápida
    if (els.inspirationChips) {
      els.inspirationChips.addEventListener("click", (e) => {
        const chip = e.target.closest(".chip-btn");
        if (!chip) return;
        els.wishInput.value = (chip.dataset.template || "").slice(0, 140);
        updateCharCounter();
        els.wishInput.focus();
      });
    }

    // Voz a texto
    let baseTextBeforeVoice = "";
    const recorder = new VoiceRecorder({
      lang: "es-CL",
      onStateChange: (recording) => {
        els.micBtn.classList.toggle("is-recording", recording);
        if (recording) {
          baseTextBeforeVoice = els.wishInput.value.trim();
        }
      },
      onTranscript: (transcript) => {
        const combined = baseTextBeforeVoice
          ? `${baseTextBeforeVoice} ${transcript}`
          : transcript;
        els.wishInput.value = combined.slice(0, 140);
        updateCharCounter();
      },
      onError: (msg) => {
        window.NDModal.alert(msg, { title: "Micrófono", icon: "🎙" });
      }
    });

    if (!recorder.isSupported()) {
      els.micBtn.classList.add("is-hidden");
    } else {
      els.micBtn.addEventListener("click", () => recorder.toggle());
    }

    const COLOR_MEANINGS = {
      gold: { title: "Propósito", desc: "La claridad y luz que guía cada uno de nuestros pasos." },
      purple: { title: "Inspiración", desc: "Las ideas y sueños que nos impulsan a mirar más alto." },
      red: { title: "Pasión", desc: "La fuerza y el corazón que entregamos en cada desafío." },
      green: { title: "Cuidado", desc: "El respeto, la salud y el bienestar que compartimos." },
      cyan: { title: "Innovación", desc: "La curiosidad por crear caminos nuevos y transformadores." },
      emerald: { title: "Armonía", desc: "La unión y el equilibrio que nos hacen crecer juntos." }
    };

    function updateColorMeaning(colorKey) {
      if (!els.colorMeaningDesc) return;
      const info = COLOR_MEANINGS[colorKey] || COLOR_MEANINGS.gold;
      els.colorMeaningDesc.innerHTML = `<strong>${info.title}:</strong> ${info.desc}`;
    }

    // Selector de color de esfera
    els.colorPicker.addEventListener("click", (e) => {
      const btn = e.target.closest(".color-option");
      if (!btn) return;
      els.colorPicker.querySelectorAll(".color-option").forEach((b) => b.classList.remove("is-selected"));
      btn.classList.add("is-selected");
      state.color = btn.dataset.color || "gold";
      updateColorMeaning(state.color);
    });

    // Selector de símbolo (si existe)
    if (els.symbolPicker) {
      els.symbolPicker.addEventListener("click", (e) => {
        const btn = e.target.closest(".symbol-option");
        if (!btn) return;
        els.symbolPicker.querySelectorAll(".symbol-option").forEach((b) => b.classList.remove("is-selected"));
        btn.classList.add("is-selected");
        state.symbol = btn.dataset.symbol || "✦";
      });
    }

    // Selfie opcional dentro de la esfera (si existe)
    function clearSelfie() {
      state.avatar = null;
      if (els.selfieInput) els.selfieInput.value = "";
      if (els.selfieThumb) els.selfieThumb.classList.add("is-hidden");
      if (els.clearSelfieBtn) els.clearSelfieBtn.classList.add("is-hidden");
      if (els.selfieStatusText) els.selfieStatusText.textContent = "Selfie en la esfera (opcional)";
    }

    if (els.addSelfieBtn && els.selfieInput) {
      els.addSelfieBtn.addEventListener("click", () => els.selfieInput.click());
      if (els.clearSelfieBtn) els.clearSelfieBtn.addEventListener("click", clearSelfie);
      els.selfieInput.addEventListener("change", (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          const img = new Image();
          img.onload = () => {
            const c = document.createElement("canvas");
            c.width = 140;
            c.height = 140;
            const g = c.getContext("2d");
            const minSide = Math.min(img.width, img.height);
            const sx = (img.width - minSide) / 2;
            const sy = (img.height - minSide) / 2;
            g.drawImage(img, sx, sy, minSide, minSide, 0, 0, 140, 140);
            state.avatar = c.toDataURL("image/jpeg", 0.72);
            if (els.selfieThumb) {
              els.selfieThumb.src = state.avatar;
              els.selfieThumb.classList.remove("is-hidden");
            }
            if (els.clearSelfieBtn) els.clearSelfieBtn.classList.remove("is-hidden");
            if (els.selfieStatusText) els.selfieStatusText.textContent = "¡Selfie lista!";
          };
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
      });
    }

    let formationRafId = null;
    function playStarFormationEffect(colorKey) {
      const canvas = document.getElementById("starFormationCanvas");
      if (!canvas) return;
      if (formationRafId) cancelAnimationFrame(formationRafId);

      const paletteMap = {
        gold: "255, 209, 102",
        purple: "168, 85, 247",
        red: "230, 57, 70",
        green: "34, 197, 94",
        cyan: "0, 212, 255",
        emerald: "46, 196, 182"
      };
      const mainRgb = paletteMap[colorKey] || paletteMap.gold;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const cw = Math.max(300, rect.width || 340);
      const ch = Math.max(280, rect.height || 318);
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
      const fctx = canvas.getContext("2d");
      fctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const cx = cw * 0.5;
      const cy = ch * 0.5;
      const maxR = Math.hypot(cw, ch) * 0.54;
      const rays = Array.from({ length: 30 }, (_, idx) => {
        const angle = (idx / 30) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
        const isGold = idx % 3 === 0;
        const targetAngle = Math.round(angle / (Math.PI * 0.25)) * (Math.PI * 0.25);
        return {
          startAngle: angle,
          endAngle: targetAngle,
          delay: (idx % 6) * 0.045,
          curve: (idx % 2 === 0 ? 1 : -1) * (0.45 + Math.random() * 0.55),
          rgb: isGold ? "255, 232, 165" : mainRgb,
          width: isGold ? 1.4 : 2.1
        };
      });

      const durationMs = 1950;
      const startTime = performance.now();

      function tick(now) {
        const elapsed = now - startTime;
        const p = Math.min(1, elapsed / durationMs);
        fctx.clearRect(0, 0, cw, ch);
        fctx.save();
        fctx.globalCompositeOperation = "lighter";

        // Fase 1 (0 -> 0.78): Haces estelares convergen tejiendo la estrella
        rays.forEach((ray) => {
          const localP = Math.max(0, Math.min(1, (p - ray.delay) / 0.62));
          if (localP <= 0) return;
          const ease = 1 - Math.pow(1 - localP, 3);
          const headR = maxR * (1 - ease * 0.94);
          const tailR = Math.min(maxR, headR + maxR * 0.42 * (1 - localP * 0.65));
          const ang = ray.startAngle + (ray.endAngle - ray.startAngle) * ease;
          const ctrlAng = ang + ray.curve * (1 - ease);

          const x0 = cx + Math.cos(ang) * tailR;
          const y0 = cy + Math.sin(ang) * tailR;
          const x1 = cx + Math.cos(ray.endAngle) * headR;
          const y1 = cy + Math.sin(ray.endAngle) * headR;
          const qx = cx + Math.cos(ctrlAng) * ((tailR + headR) * 0.52);
          const qy = cy + Math.sin(ctrlAng) * ((tailR + headR) * 0.52);

          const grad = fctx.createLinearGradient(x0, y0, x1, y1);
          grad.addColorStop(0, `rgba(${ray.rgb}, 0)`);
          grad.addColorStop(0.55, `rgba(${ray.rgb}, ${0.55 * (1 - p * 0.35)})`);
          grad.addColorStop(1, `rgba(255, 255, 255, ${0.95 * (1 - p * 0.45)})`);

          fctx.beginPath();
          fctx.moveTo(x0, y0);
          fctx.quadraticCurveTo(qx, qy, x1, y1);
          fctx.strokeStyle = grad;
          fctx.lineWidth = ray.width;
          fctx.stroke();

          // Punta luminosa acumulando energía en el núcleo
          fctx.beginPath();
          fctx.arc(x1, y1, 2.2, 0, Math.PI * 2);
          fctx.fillStyle = `rgba(255, 250, 230, ${0.88 * (1 - p * 0.5)})`;
          fctx.fill();
        });

        // Acumulación de destello en el núcleo
        const coreStrength = Math.sin(Math.min(1, p / 0.78) * Math.PI);
        if (coreStrength > 0.02) {
          const coreGrad = fctx.createRadialGradient(cx, cy, 2, cx, cy, 48 + coreStrength * 75);
          coreGrad.addColorStop(0, `rgba(255, 255, 245, ${0.9 * coreStrength})`);
          coreGrad.addColorStop(0.4, `rgba(${mainRgb}, ${0.55 * coreStrength})`);
          coreGrad.addColorStop(1, `rgba(${mainRgb}, 0)`);
          fctx.fillStyle = coreGrad;
          fctx.beginPath();
          fctx.arc(cx, cy, 130, 0, Math.PI * 2);
          fctx.fill();
        }

        // Fase 2 (0.68 -> 1.0): Onda expansiva al sellar la estrella
        if (p > 0.68) {
          const waveP = (p - 0.68) / 0.32;
          const waveR = 24 + waveP * 125;
          fctx.beginPath();
          fctx.arc(cx, cy, waveR, 0, Math.PI * 2);
          fctx.strokeStyle = `rgba(${mainRgb}, ${(1 - waveP) * 0.8})`;
          fctx.lineWidth = 2.4 * (1 - waveP * 0.6);
          fctx.stroke();
        }

        fctx.restore();
        if (p < 1) {
          formationRafId = requestAnimationFrame(tick);
        } else {
          fctx.clearRect(0, 0, cw, ch);
          formationRafId = null;
        }
      }

      formationRafId = requestAnimationFrame(tick);
    }

    // Preparar Deseo -> Paso 3
    els.prepareWishBtn.addEventListener("click", () => {
      MobileSound.unlock();
      if (recorder.isRecording) recorder.stop();
      const msg = els.wishInput.value.trim();
      if (!msg) {
        window.NDModal.alert("Escribe un deseo antes de prepararlo.", {
          title: "Tu deseo está vacío",
          icon: "✦"
        });
        return;
      }
      state.message = msg;
      if (els.ornamentSymbol) els.ornamentSymbol.textContent = state.symbol;
      if (els.ornamentAvatar) {
        if (state.avatar) {
          els.ornamentAvatar.src = state.avatar;
          els.ornamentAvatar.classList.remove("is-hidden");
        } else {
          els.ornamentAvatar.classList.add("is-hidden");
        }
      }
      els.spherePreviewText.textContent = `"${msg}"`;
      els.ornamentSphere.className = `ornament-sphere theme-${state.color} is-forming`;
      els.ornamentSphere.style.boxShadow = "";
      if (els.swipeCueText) els.swipeCueText.textContent = "Tejiendo tu estrella...";
      state.isLaunching = false;
      goToStep(3);

      // Animación espectacular de líneas estelares acumulándose + materialización de estrella
      playStarFormationEffect(state.color);
      gsap.killTweensOf(els.ornamentSphere);
      gsap.set(els.ornamentSphere, { y: 0, scale: 0.08, opacity: 0, rotation: -35 });
      if (els.formationCore) {
        gsap.killTweensOf(els.formationCore);
        gsap.fromTo(
          els.formationCore,
          { scale: 0.2, opacity: 0 },
          { scale: 2.5, opacity: 1, duration: 0.65, delay: 0.75, yoyo: true, repeat: 1, ease: "power2.out" }
        );
      }
      if (els.formationRing) {
        gsap.killTweensOf(els.formationRing);
        gsap.fromTo(
          els.formationRing,
          { scale: 1.85, opacity: 0.95, rotation: 0 },
          { scale: 0.4, opacity: 0, rotation: 90, duration: 1.15, delay: 0.3, ease: "power3.out" }
        );
      }
      if (els.formationRingOuter) {
        gsap.killTweensOf(els.formationRingOuter);
        gsap.fromTo(
          els.formationRingOuter,
          { scale: 0.4, opacity: 0.85, rotation: 0 },
          { scale: 1.5, opacity: 0, rotation: -120, duration: 1.1, delay: 0.85, ease: "power2.out" }
        );
      }
      gsap.to(els.ornamentSphere, {
        y: 0,
        scale: 1,
        opacity: 1,
        rotation: 0,
        duration: 0.95,
        delay: 1.15,
        ease: "elastic.out(1, 0.62)",
        onComplete: () => {
          els.ornamentSphere.classList.remove("is-forming");
          if (els.swipeCueText) els.swipeCueText.textContent = "Desliza hacia arriba para lanzar";
        }
      });
      setTimeout(() => {
        const rect = els.ornamentSphere.getBoundingClientRect();
        spawnMobileSparks(rect.left + rect.width / 2, rect.top + rect.height / 2, state.color, 36);
      }, 240);
    });

    // Soplar para lanzar (Web Audio AnalyserNode)
    let blowStream = null;
    let blowRaf = null;
    function stopBlowDetector() {
      if (blowRaf) cancelAnimationFrame(blowRaf);
      blowRaf = null;
      if (blowStream) {
        blowStream.getTracks().forEach((t) => t.stop());
        blowStream = null;
      }
      if (els.blowToLaunchBtn) {
        els.blowToLaunchBtn.classList.remove("is-listening");
        els.blowToLaunchBtn.textContent = "🌬 Soplar para lanzar";
      }
    }

    els.backToEditBtn.addEventListener("click", () => {
      stopBlowDetector();
      goToStep(2);
    });

    // Mecánica de Lanzamiento Swipe-Up (Touch + Mouse vía Pointer Events)
    const triggerSwipeLaunch = setupSwipeLaunch();

    if (els.blowToLaunchBtn) {
      els.blowToLaunchBtn.addEventListener("click", async () => {
      if (blowStream) {
        stopBlowDetector();
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        window.NDModal.alert("Tu navegador no soporta micrófono para soplar. Desliza la esfera hacia arriba.", {
          title: "No disponible",
          icon: "🌬"
        });
        return;
      }
      try {
        blowStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        const audioCtx = new AudioCtx();
        const source = audioCtx.createMediaStreamSource(blowStream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const data = new Uint8Array(analyser.fftSize);

        els.blowToLaunchBtn.classList.add("is-listening");
        els.blowToLaunchBtn.textContent = "🌬 ¡Sopla ahora al micrófono!";

        function checkBlow() {
          if (!blowStream || state.currentStep !== 3 || state.isLaunching) {
            stopBlowDetector();
            return;
          }
          analyser.getByteTimeDomainData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i++) {
            const v = (data[i] - 128) / 128;
            sum += v * v;
          }
          const rms = Math.sqrt(sum / data.length);
          if (rms > 0.22) {
            stopBlowDetector();
            triggerSwipeLaunch();
            return;
          }
          blowRaf = requestAnimationFrame(checkBlow);
        }
        blowRaf = requestAnimationFrame(checkBlow);
      } catch {
        stopBlowDetector();
        window.NDModal.alert("Permite el micrófono o desliza la esfera hacia arriba para lanzarla.", {
          title: "Micrófono",
          icon: "🌬"
        });
      }
      });
    }

    // Comandos globales en móvil: Lightshow (Gran Final) y Ganador Esfera Dorada
    window.NocheDeseosDB.subscribeCommands((cmd) => {
      if (cmd.type === "grandFinale") {
        els.lightshowOverlay.classList.remove("is-hidden");
        setTimeout(() => {
          els.lightshowOverlay.classList.add("is-hidden");
        }, 10000);
      } else if (cmd.type === "goldenTicket" && cmd.wishId) {
        if (state.myWishIds.includes(cmd.wishId)) {
          if (typeof navigator.vibrate === "function") navigator.vibrate([120, 60, 120]);
          els.goldenWinnerCode.textContent = cmd.code || "ND-2026";
          els.goldenWinnerOverlay.classList.remove("is-hidden");
        }
      }
    });

    els.closeGoldenWinnerBtn.addEventListener("click", () => {
      els.goldenWinnerOverlay.classList.add("is-hidden");
    });

    // Reacciones en vivo a deseos proyectados (si existe)
    let lastReactionSent = 0;
    if (els.reactionBtns) {
      els.reactionBtns.addEventListener("click", async (e) => {
        const btn = e.target.closest(".reaction-btn");
        if (!btn || !state.activeWishId) return;
        if (Date.now() - lastReactionSent < 400) return;
        lastReactionSent = Date.now();
        if (typeof navigator.vibrate === "function") navigator.vibrate(15);
        await window.NocheDeseosDB.triggerReaction(btn.dataset.emoji || "♥", state.activeWishId);
      });
    }

    // Agita para nevar (DeviceMotion + fallback de toque)
    let shakeActive = false;
    let lastShakeSent = 0;
    async function enableShakeSnow() {
      if (!shakeActive && typeof DeviceMotionEvent !== "undefined" && typeof DeviceMotionEvent.requestPermission === "function") {
        try {
          const perm = await DeviceMotionEvent.requestPermission();
          if (perm !== "granted") return;
        } catch {
          // Fallback al toque directo
        }
      }
      if (!shakeActive) {
        shakeActive = true;
        els.shakeSnowBtn.textContent = "⚡ ¡Pulsando!";
        window.addEventListener("devicemotion", (ev) => {
          const acc = ev.accelerationIncludingGravity;
          if (!acc) return;
          const mag = Math.abs(acc.x || 0) + Math.abs(acc.y || 0) + Math.abs(acc.z || 0);
          if (mag > 26 && Date.now() - lastShakeSent > 1800) {
            lastShakeSent = Date.now();
            spawnSolarShockwave();
            window.NocheDeseosDB.triggerSnowGust();
          }
        });
      }
      if (Date.now() - lastShakeSent > 1500) {
        lastShakeSent = Date.now();
        if (typeof navigator.vibrate === "function") navigator.vibrate(30);
        spawnSolarShockwave();
        await window.NocheDeseosDB.triggerSnowGust();
      }
    }
    if (els.shakeSnowBtn) {
      els.shakeSnowBtn.addEventListener("click", enableShakeSnow);
    }

    // Descargar Postal para Stories / WhatsApp
    if (els.downloadPostcardBtn) {
      els.downloadPostcardBtn.addEventListener("click", downloadStoriesPostcard);
    }

    // Reintento automático si hubo corte de Wi-Fi
    const OFFLINE_KEY = "nd_offline_wish_queue";
    async function flushOfflineQueue() {
      try {
        const raw = localStorage.getItem(OFFLINE_KEY);
        if (!raw) return;
        const queue = JSON.parse(raw);
        if (!Array.isArray(queue) || queue.length === 0) return;
        localStorage.removeItem(OFFLINE_KEY);
        for (const item of queue) {
          const saved = await window.NocheDeseosDB.addWish(item);
          watchMyWish(saved.id);
        }
        updateLiveWishStatus();
      } catch {
        // Reintentará en la próxima reconexión
      }
    }
    window.addEventListener("online", flushOfflineQueue);
    flushOfflineQueue();

    // Chispa de aplauso en vivo
    let sparkCooldown = false;
    if (els.sendSparkBtn) {
      els.sendSparkBtn.addEventListener("click", async () => {
        if (sparkCooldown) return;
        sparkCooldown = true;
        els.sendSparkBtn.disabled = true;
        if (typeof navigator.vibrate === "function") navigator.vibrate(25);
        await window.NocheDeseosDB.triggerSpark(state.color);
        setTimeout(() => {
          sparkCooldown = false;
          els.sendSparkBtn.disabled = false;
        }, 1500);
      });
    }

    // Enviar otro deseo (modo anfitrión iPad: vuelve limpio al Paso 1)
    els.sendAnotherBtn.addEventListener("click", () => {
      state.author = "";
      state.message = "";
      state.color = "gold";
      sessionStorage.removeItem("nd_author");
      els.authorInput.value = "";
      els.wishInput.value = "";
      updateCharCounter();
      els.colorPicker.querySelectorAll(".color-option").forEach((b) => {
        b.classList.toggle("is-selected", b.dataset.color === "gold");
      });
      updateColorMeaning("gold");
      goToStep(1);
    });
  }

  function setupSwipeLaunch() {
    const sphere = els.ornamentSphere;
    let isDragging = false;
    let startY = 0;
    let currentDeltaY = 0;
    let startTime = 0;
    const LAUNCH_THRESHOLD_PX = -85;

    function onPointerDown(e) {
      if (state.isLaunching) return;
      MobileSound.unlock();
      isDragging = true;
      startY = e.clientY;
      currentDeltaY = 0;
      startTime = Date.now();
      sphere.setPointerCapture(e.pointerId);
      gsap.killTweensOf(sphere);
      spawnMobileSparks(e.clientX, e.clientY, state.color, 6);
    }

    function onPointerMove(e) {
      if (!isDragging || state.isLaunching) return;
      const rawDelta = e.clientY - startY;
      currentDeltaY = rawDelta < 0 ? rawDelta : rawDelta * 0.2;
      const progress = Math.min(1, Math.max(0, Math.abs(currentDeltaY) / 140));
      const scale = 1 + progress * 0.16;
      const rgb = COLOR_RGB[state.color] || COLOR_RGB.gold;
      const glowRadius = 42 + Math.round(progress * 48);

      sphere.style.boxShadow = `0 0 ${glowRadius}px rgba(${rgb}, ${0.65 + progress * 0.35}), inset -12px -18px 30px rgba(0, 0, 0, 0.45)`;
      gsap.set(sphere, { y: currentDeltaY, scale });
      spawnMobileSparks(e.clientX, e.clientY, state.color, 3);
    }

    async function launchWish() {
      if (state.isLaunching) return;
      state.isLaunching = true;
      isDragging = false;

      if (typeof navigator.vibrate === "function") {
        navigator.vibrate(50);
      }
      MobileSound.playLaunch();

      const rect = sphere.getBoundingClientRect();
      spawnMobileSparks(rect.left + rect.width / 2, rect.top + rect.height / 2, state.color, 26);

      gsap.to(sphere, {
        y: -window.innerHeight * 0.9,
        scale: 0.45,
        opacity: 0,
        duration: 0.65,
        ease: "power3.in",
        onComplete: async () => {
          try {
            const savedWish = await window.NocheDeseosDB.addWish({
              author: state.author,
              message: state.message,
              color: state.color,
              symbol: state.symbol,
              avatar: state.avatar
            });
            state.myWish = savedWish;
            watchMyWish(savedWish.id);
            state.myWishIds.push(savedWish.id);
            localStorage.setItem("nd_my_wish_ids", JSON.stringify(state.myWishIds));

            const firstName = String(state.author || "").trim().split(/\s+/)[0] || "";
            const firstCap = firstName ? firstName.charAt(0).toUpperCase() + firstName.slice(1) : "";
            if (savedWish.status === "pending") {
              els.confirmationMsg.textContent = firstCap
                ? `${firstCap}, tu deseo fue recibido y se preparará para la constelación.`
                : "Tu deseo fue recibido y se preparará para la constelación.";
            } else {
              els.confirmationMsg.textContent = firstCap
                ? `Guarda este instante, ${firstCap}… durante la cena, tu estrella cobrará vida en el cielo.`
                : "Guarda este instante… durante la cena, tu estrella cobrará vida en el cielo.";
            }
            goToStep(4);
          } catch {
            try {
              const queue = JSON.parse(localStorage.getItem("nd_offline_wish_queue") || "[]");
              queue.push({
                author: state.author,
                message: state.message,
                color: state.color,
                symbol: state.symbol,
                avatar: state.avatar
              });
              localStorage.setItem("nd_offline_wish_queue", JSON.stringify(queue));
              if (els.liveStatusPill) els.liveStatusPill.textContent = "Sin señal · Se enviará al reconectar";
              els.confirmationMsg.textContent =
                "Guardamos tu deseo en tu teléfono y se lanzará automáticamente en cuanto vuelva la conexión.";
              goToStep(4);
            } catch {
              state.isLaunching = false;
              gsap.set(sphere, { y: 0, scale: 1, opacity: 1 });
              window.NDModal.alert("Ocurrió un error al enviar tu deseo. Intenta nuevamente.", {
                title: "Error de conexión",
                variant: "danger",
                icon: "⚠"
              });
            }
          }
        }
      });
    }

    function onPointerUp(e) {
      if (!isDragging || state.isLaunching) return;
      isDragging = false;
      try {
        sphere.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }

      const elapsed = Math.max(1, Date.now() - startTime);
      const velocity = currentDeltaY / elapsed;

      if (currentDeltaY <= LAUNCH_THRESHOLD_PX || (currentDeltaY < -35 && velocity < -0.45)) {
        launchWish();
      } else {
        sphere.style.boxShadow = "";
        gsap.to(sphere, {
          y: 0,
          scale: 1,
          duration: 0.4,
          ease: "elastic.out(1, 0.55)"
        });
      }
    }

    sphere.addEventListener("pointerdown", onPointerDown);
    sphere.addEventListener("pointermove", onPointerMove);
    sphere.addEventListener("pointerup", onPointerUp);
    sphere.addEventListener("pointercancel", onPointerUp);

    sphere.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        launchWish();
      }
    });

    return launchWish;
  }

  document.addEventListener("DOMContentLoaded", init);
})();
