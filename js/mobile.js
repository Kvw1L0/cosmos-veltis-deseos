/**
 * ============================================================================
 * Noche de Deseos — Lógica de Vista Móvil (index.html)
 * ============================================================================
 */

(function () {
  "use strict";

  const COLOR_RGB = {
    gold: "255, 209, 102",
    red: "230, 57, 70",
    emerald: "46, 196, 182"
  };

  // --------------------------------------------------------------------------
  // 1. Fondo de nieve + Chispas reactivas al dedo (Canvas)
  // --------------------------------------------------------------------------
  const mobileSparks = [];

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
        r: 0.8 + Math.random() * 2.2,
        vy: 0.35 + Math.random() * 0.85,
        vx: (Math.random() - 0.5) * 0.35,
        alpha: 0.2 + Math.random() * 0.55
      });
    }

    function render() {
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        f.y += f.vy;
        f.x += f.vx;
        if (f.y > height + 5) {
          f.y = -5;
          f.x = Math.random() * width;
        }
        if (f.x > width + 5) f.x = -5;
        if (f.x < -5) f.x = width + 5;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(248, 249, 250, ${f.alpha})`;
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
    currentStep: 1,
    isLaunching: false,
    lastWishId: null,
    activeWishId: null,
    latestWishes: []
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
    micBtn: document.getElementById("micBtn"),
    colorPicker: document.getElementById("colorPicker"),
    symbolPicker: document.getElementById("symbolPicker"),
    prepareWishBtn: document.getElementById("prepareWishBtn"),
    ornamentSphere: document.getElementById("ornamentSphere"),
    ornamentSymbol: document.getElementById("ornamentSymbol"),
    spherePreviewText: document.getElementById("spherePreviewText"),
    backToEditBtn: document.getElementById("backToEditBtn"),
    liveStatusPill: document.getElementById("liveStatusPill"),
    confirmationMsg: document.getElementById("confirmationMsg"),
    sendSparkBtn: document.getElementById("sendSparkBtn"),
    sendAnotherBtn: document.getElementById("sendAnotherBtn")
  };

  function updateLiveWishStatus() {
    if (!state.lastWishId || state.currentStep !== 4) return;
    const myWish = state.latestWishes.find((w) => w.id === state.lastWishId);
    const pill = els.liveStatusPill;

    if (state.activeWishId && state.activeWishId === state.lastWishId) {
      pill.textContent = "✦ ¡Brillando en pantalla ahora mismo!";
      pill.classList.add("is-spotlight");
      return;
    }

    pill.classList.remove("is-spotlight");
    if (!myWish || myWish.status === "pending") {
      pill.textContent = "En revisión de moderación...";
    } else if (myWish.status === "rejected") {
      pill.textContent = "No pudo mostrarse en pantalla";
    } else {
      pill.textContent = "✦ Tu esfera ya brilla en el árbol";
    }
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
    if (isDemoMode) {
      els.connectionLabel.textContent = "Modo Demo";
    } else {
      els.connectionBadge.classList.add("is-live");
      els.connectionLabel.textContent = "En Vivo";
    }

    window.NocheDeseosDB.subscribeWishes((wishes) => {
      state.latestWishes = wishes;
      updateLiveWishStatus();
    });

    window.NocheDeseosDB.subscribeSettings((settings) => {
      state.activeWishId = settings.activeWishId || null;
      updateLiveWishStatus();
    });

    if (state.author) {
      els.authorInput.value = state.author;
    }

    // Paso 1 -> Paso 2
    function handleStep1Next() {
      MobileSound.unlock();
      const name = els.authorInput.value.trim();
      if (!name) {
        window.NDModal.alert("Por favor ingresa tu nombre o el de tu equipo para continuar.", {
          title: "Falta tu nombre",
          icon: "✦"
        });
        return;
      }
      state.author = name;
      sessionStorage.setItem("nd_author", name);
      els.authorDisplay.textContent = name;
      goToStep(2);
    }

    els.toStep2Btn.addEventListener("click", handleStep1Next);
    els.authorInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") handleStep1Next();
    });

    els.editAuthorBtn.addEventListener("click", () => goToStep(1));

    // Contador de caracteres
    function updateCharCounter() {
      const len = els.wishInput.value.length;
      els.charCounter.textContent = `${len} / 140`;
      els.charCounter.classList.toggle("is-limit", len >= 140);
    }
    els.wishInput.addEventListener("input", updateCharCounter);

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

    // Selector de color de esfera
    els.colorPicker.addEventListener("click", (e) => {
      const btn = e.target.closest(".color-option");
      if (!btn) return;
      els.colorPicker.querySelectorAll(".color-option").forEach((b) => b.classList.remove("is-selected"));
      btn.classList.add("is-selected");
      state.color = btn.dataset.color || "gold";
    });

    // Selector de símbolo
    els.symbolPicker.addEventListener("click", (e) => {
      const btn = e.target.closest(".symbol-option");
      if (!btn) return;
      els.symbolPicker.querySelectorAll(".symbol-option").forEach((b) => b.classList.remove("is-selected"));
      btn.classList.add("is-selected");
      state.symbol = btn.dataset.symbol || "✦";
    });

    // Preparar Deseo -> Paso 3
    els.prepareWishBtn.addEventListener("click", () => {
      MobileSound.unlock();
      if (recorder.isRecording) recorder.stop();
      const msg = els.wishInput.value.trim();
      if (!msg) {
        window.NDModal.alert("Escribe o dicta un deseo navideño antes de prepararlo.", {
          title: "Tu deseo está vacío",
          icon: "✦"
        });
        return;
      }
      state.message = msg;
      els.ornamentSymbol.textContent = state.symbol;
      els.spherePreviewText.textContent = `"${msg}"`;
      els.ornamentSphere.className = `ornament-sphere theme-${state.color}`;
      els.ornamentSphere.style.boxShadow = "";
      gsap.set(els.ornamentSphere, { y: 0, scale: 1, opacity: 1 });
      state.isLaunching = false;
      goToStep(3);
    });

    els.backToEditBtn.addEventListener("click", () => goToStep(2));

    // Mecánica de Lanzamiento Swipe-Up (Touch + Mouse vía Pointer Events)
    setupSwipeLaunch();

    // Chispa de aplauso en vivo
    let sparkCooldown = false;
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

    // Enviar otro deseo
    els.sendAnotherBtn.addEventListener("click", () => {
      els.wishInput.value = "";
      updateCharCounter();
      state.message = "";
      goToStep(2);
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
              symbol: state.symbol
            });
            state.lastWishId = savedWish.id;

            if (savedWish.status === "pending") {
              els.confirmationMsg.textContent =
                "Tu deseo fue recibido y pasará a la pantalla en unos instantes tras ser validado.";
            } else {
              els.confirmationMsg.textContent =
                "Tu esfera de luz ya va camino al árbol gigante. ¡Mira la pantalla!";
            }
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
  }

  document.addEventListener("DOMContentLoaded", init);
})();
