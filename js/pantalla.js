/**
 * ============================================================================
 * Noche de Deseos — Motor Visual 60FPS & Escenario (pantalla.html)
 * ============================================================================
 */

(function () {
  "use strict";

  const COLOR_MAP = {
    gold: { hex: "#FFD166", rgb: "255, 209, 102", meaning: "Propósito" },
    purple: { hex: "#A855F7", rgb: "168, 85, 247", meaning: "Inspiración" },
    red: { hex: "#E63946", rgb: "230, 57, 70", meaning: "Pasión" },
    green: { hex: "#22C55E", rgb: "34, 197, 94", meaning: "Cuidado" },
    cyan: { hex: "#00D4FF", rgb: "0, 212, 255", meaning: "Innovación" },
    emerald: { hex: "#2EC4B6", rgb: "46, 196, 182", meaning: "Innovación" }
  };

  // --------------------------------------------------------------------------
  // 1. Motor de Audio (Web Audio API + Ambiente Generativo + TTS Opcional)
  // --------------------------------------------------------------------------
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = false;
      this.ambientGain = null;
      this.ambientNodes = [];
      this.analyser = null;
      this.freqData = null;
      this.seqTimer = null;
      this.seqStep = 0;
      this.colorCounts = { gold: 0, purple: 0, red: 0, green: 0, cyan: 0 };
      /*
       * AUDIOS PERSONALIZADOS OPCIONALES (assets/sfx/):
       * Si deseas usar archivos .mp3 reales en lugar de síntesis Web Audio API,
       * descomenta las siguientes líneas y coloca tus archivos en assets/sfx/:
       *
       * this.customChime = new Audio("assets/sfx/chime.mp3");
       * this.customFirework = new Audio("assets/sfx/firework.mp3");
       */
    }

    setColorCounts(counts) {
      this.colorCounts = counts;
    }

    getAudioEnergy() {
      if (!this.enabled || !this.analyser || !this.freqData) return 0;
      this.analyser.getByteFrequencyData(this.freqData);
      let sum = 0;
      const bins = Math.min(12, this.freqData.length);
      for (let i = 0; i < bins; i++) sum += this.freqData[i];
      return Math.min(1, sum / (bins * 180));
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
          this.analyser = this.ctx.createAnalyser();
          this.analyser.fftSize = 64;
          this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
          this.analyser.connect(this.ctx.destination);
        }
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    setEnabled(shouldEnable) {
      const next = Boolean(shouldEnable);
      if (next === this.enabled) return this.enabled;
      if (next) this.ensureContext();
      this.enabled = next;
      if (this.enabled) {
        this.startAmbientPad();
        this.startGenerativeSymphony();
      } else {
        this.stopAmbientPad();
        this.stopGenerativeSymphony();
      }
      return this.enabled;
    }

    toggle() {
      return this.setEnabled(!this.enabled);
    }

    startAmbientPad() {
      if (!this.ctx || this.ambientNodes.length > 0) return;
      const now = this.ctx.currentTime;
      const master = this.ctx.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.exponentialRampToValueAtTime(0.04, now + 3.0);

      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(240, now);

      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.setValueAtTime(0.09, now);
      lfoGain.gain.setValueAtTime(110, now);
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start(now);
      this.ambientNodes.push(lfo);

      filter.connect(master);
      master.connect(this.analyser || this.ctx.destination);

      const voices = [
        { freq: 73.42, type: "sine" },
        { freq: 110.0, type: "triangle" },
        { freq: 164.81, type: "sine" },
        { freq: 185.0, type: "sine" }
      ];
      voices.forEach(({ freq, type }) => {
        const osc = this.ctx.createOscillator();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        osc.connect(filter);
        osc.start(now);
        this.ambientNodes.push(osc);
      });
      this.ambientGain = master;
    }

    playTone(freq, { type = "sine", gainVal = 0.05, duration = 0.8 } = {}) {
      if (!this.ctx || !this.enabled) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.analyser || this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.05);
    }

    startGenerativeSymphony() {
      if (this.seqTimer) return;
      const HARP = [293.66, 349.23, 440.0, 523.25, 659.25, 880.0]; // D minor 9
      const CRYSTAL = [587.33, 659.25, 880.0, 1174.66];
      const STRINGS = [174.61, 220.0, 261.63];
      const BASS = [73.42, 58.27, 49.0, 55.0];

      this.seqTimer = setInterval(() => {
        if (!this.enabled || !this.ctx) return;
        const step = this.seqStep++;
        const c = this.colorCounts;

        // Amarillo: Arpegio celestial
        if (c.gold > 0 || step % 4 === 0) {
          const vol = Math.min(0.065, 0.018 + c.gold * 0.006);
          this.playTone(HARP[step % HARP.length], { type: "triangle", gainVal: vol, duration: 0.9 });
        }
        // Calipso: Destellos cristalinos agudos
        if (c.cyan > 0 && step % 2 === 1) {
          const vol = Math.min(0.045, 0.015 + c.cyan * 0.005);
          this.playTone(CRYSTAL[(step * 3) % CRYSTAL.length], { type: "sine", gainVal: vol, duration: 1.2 });
        }
        // Morado: Cuerdas cálidas cada 4 tiempos
        if (c.purple > 0 && step % 4 === 0) {
          const vol = Math.min(0.04, 0.015 + c.purple * 0.005);
          this.playTone(STRINGS[(step / 4) % STRINGS.length], { type: "sine", gainVal: vol, duration: 1.8 });
        }
        // Verde: Bajo armónico cada 4 tiempos
        if (c.green > 0 && step % 4 === 0) {
          const vol = Math.min(0.08, 0.03 + c.green * 0.008);
          this.playTone(BASS[(step / 4) % BASS.length], { type: "triangle", gainVal: vol, duration: 1.5 });
        }
        // Rojo: Pulso rítmico suave cada 2 tiempos
        if (c.red > 0 && step % 2 === 0) {
          const vol = Math.min(0.09, 0.035 + c.red * 0.008);
          this.playTone(146.83, { type: "sine", gainVal: vol, duration: 0.25 });
        }
      }, 440);
    }

    stopGenerativeSymphony() {
      if (this.seqTimer) {
        clearInterval(this.seqTimer);
        this.seqTimer = null;
      }
    }

    stopAmbientPad() {
      if (!this.ctx || !this.ambientGain) return;
      const now = this.ctx.currentTime;
      this.ambientGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
      const nodesToStop = [...this.ambientNodes];
      this.ambientNodes = [];
      this.ambientGain = null;
      setTimeout(() => {
        nodesToStop.forEach((osc) => {
          try { osc.stop(); } catch {}
        });
      }, 600);
    }

    playChime() {
      if (!this.enabled) return;
      if (this.customChime) {
        this.customChime.currentTime = 0;
        this.customChime.play().catch(() => {});
        return;
      }
      if (!this.ctx) return;

      const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
      const now = this.ctx.currentTime;

      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.075);

        gain.gain.setValueAtTime(0.0001, now + idx * 0.075);
        gain.gain.exponentialRampToValueAtTime(0.09, now + idx * 0.075 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.075 + 1.1);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + idx * 0.075);
        osc.stop(now + idx * 0.075 + 1.15);
      });
    }

    playFirework() {
      if (!this.enabled) return;
      if (this.customFirework) {
        this.customFirework.currentTime = 0;
        this.customFirework.play().catch(() => {});
        return;
      }
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const bufferSize = this.ctx.sampleRate * 0.5;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.12));
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(950, now);
      filter.frequency.exponentialRampToValueAtTime(160, now + 0.45);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      noise.start(now);
    }

    speakWish(wish) {
      if (!this.enabled || !("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(`${wish.author} desea: ${wish.message}`);
      utter.lang = "es-CL";
      utter.rate = 0.96;
      utter.pitch = 1.02;
      window.speechSynthesis.speak(utter);
    }
  }

  // --------------------------------------------------------------------------
  // 2. Estado de Escenario y DOM
  // --------------------------------------------------------------------------
  const els = {
    canvas: document.getElementById("stageCanvas"),
    milestoneBanner: document.getElementById("milestoneBanner"),
    connectionBadge: document.getElementById("connectionBadge"),
    connectionLabel: document.getElementById("connectionLabel"),
    audioToggleBtn: document.getElementById("audioToggleBtn"),
    audioIcon: document.getElementById("audioIcon"),
    audioLabel: document.getElementById("audioLabel"),
    wishTotalCount: document.getElementById("wishTotalCount"),
    thermoBarFill: document.getElementById("thermoBarFill"),
    thermoNextText: document.getElementById("thermoNextText"),
    thermoPercent: document.getElementById("thermoPercent"),
    spotlightCard: document.getElementById("spotlightCard"),
    spotlightBatchGrid: document.getElementById("spotlightBatchGrid"),
    starSpriteVideo: document.getElementById("starSpriteVideo"),
    lensFlareVideo: document.getElementById("lensFlareVideo"),
    finaleOverlay: document.getElementById("finaleOverlay"),
    finaleHeadline: document.getElementById("finaleHeadline"),
    finaleSubline: document.getElementById("finaleSubline"),
    spotlightAvatar: document.getElementById("spotlightAvatar"),
    floatingReactionsLayer: document.getElementById("floatingReactionsLayer"),
    spotlightOrbDot: document.getElementById("spotlightOrbDot"),
    spotlightBadgeText: document.getElementById("spotlightBadgeText"),
    spotlightMessage: document.getElementById("spotlightMessage"),
    spotlightAuthor: document.getElementById("spotlightAuthor"),
    colorBreakdownBar: document.getElementById("colorBreakdownBar"),
    qrCodeBox: document.getElementById("qrCodeBox")
  };

  const sound = new SoundEngine();

  let approvedWishes = [];
  const knownApprovedIds = new Set();
  let initialLoadDone = false;

  const wishQueue = [];
  let activeSpotlight = null; // { wish, isIdle }
  let spotlightTimer = null;
  let lastActivityTime = Date.now();
  let idleIndex = 0;

  let fireworksThreshold = 10;
  let lastFireworksMilestone = 0;
  let ttsEnabled = false;
  let revelationStarted = false;
  let isGrandFinaleActive = false;
  const revealedWishIds = new Set();
  const activeFlareBursts = [];
  const shockwaves = [];

  // Cordillera Rinconada silhouette
  const cordilleraImg = new Image();
  cordilleraImg.src = "assets/bg/cordillera-rinconada.png";

  // Cache de sprites de estrellas 100% transparentes (sin bordes cuadrados, óptimo para 300+ estrellas)
  const starSpriteCache = {};
  function getStarSprite(colorKey) {
    const key = COLOR_MAP[colorKey] ? colorKey : "gold";
    if (starSpriteCache[key]) return starSpriteCache[key];

    const size = 128;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const g = c.getContext("2d");
    const cx = size / 2;
    const rgb = COLOR_MAP[key].rgb;

    // Halo radial suave que llega a alpha = 0 antes del borde
    const glow = g.createRadialGradient(cx, cx, 1, cx, cx, cx - 4);
    glow.addColorStop(0, "rgba(255, 253, 245, 0.98)");
    glow.addColorStop(0.14, `rgba(${rgb}, 0.85)`);
    glow.addColorStop(0.42, `rgba(${rgb}, 0.28)`);
    glow.addColorStop(0.75, `rgba(${rgb}, 0.06)`);
    glow.addColorStop(1, `rgba(${rgb}, 0)`);
    g.fillStyle = glow;
    g.beginPath();
    g.arc(cx, cx, cx - 4, 0, Math.PI * 2);
    g.fill();

    // Destello óptico de 4 puntas
    g.save();
    g.translate(cx, cx);
    for (let rot = 0; rot < 2; rot++) {
      g.rotate(rot * (Math.PI / 2));
      const ray = g.createLinearGradient(-44, 0, 44, 0);
      ray.addColorStop(0, `rgba(${rgb}, 0)`);
      ray.addColorStop(0.38, `rgba(${rgb}, 0.55)`);
      ray.addColorStop(0.5, "rgba(255, 255, 255, 0.95)");
      ray.addColorStop(0.62, `rgba(${rgb}, 0.55)`);
      ray.addColorStop(1, `rgba(${rgb}, 0)`);
      g.fillStyle = ray;
      g.beginPath();
      g.ellipse(0, 0, 44, 2.2, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();

    starSpriteCache[key] = c;
    return c;
  }

  // Cache de sprites bokeh difusos para polvo estelar central (sin círculos duros)
  const bokehSpriteCache = {};
  function getBokehSprite(rgb) {
    if (bokehSpriteCache[rgb]) return bokehSpriteCache[rgb];
    const size = 32;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const g = c.getContext("2d");
    const cx = size / 2;
    const grad = g.createRadialGradient(cx, cx, 0, cx, cx, cx - 1);
    grad.addColorStop(0, "rgba(255, 252, 240, 0.95)");
    grad.addColorStop(0.28, `rgba(${rgb}, 0.68)`);
    grad.addColorStop(0.65, `rgba(${rgb}, 0.14)`);
    grad.addColorStop(1, `rgba(${rgb}, 0)`);
    g.fillStyle = grad;
    g.beginPath();
    g.arc(cx, cx, cx - 1, 0, Math.PI * 2);
    g.fill();
    bokehSpriteCache[rgb] = c;
    return c;
  }
  let skyFlashAlpha = 0;
  let treePulseBoost = 0;
  let finaleSpinBoost = 0;
  let snowGustBoost = 0;
  let warpBoost = 0;
  let finaleImplode = 0;
  let veltisMorph = 0;
  let audioEnergy = 0;
  let lastProjectedOrbs = [];

  // --------------------------------------------------------------------------
  // 3. Motor Visual Canvas 60FPS
  // --------------------------------------------------------------------------
  const ctx = els.canvas.getContext("2d");
  let W = 0;
  let H = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  const stars = [];
  const snowFlakes = [];
  const treeParticles = [];
  const burstParticles = [];
  const fireworks = [];
  const comets = [];
  const risingSparks = [];
  const shootingStars = [];
  const colorResonances = [];
  const ornamentPositions = new Map();

  function resizeCanvas() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    els.canvas.width = W * dpr;
    els.canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function initParticles() {
    stars.length = 0;
    for (let i = 0; i < 120; i++) {
      stars.push({
        x: Math.random(),
        y: Math.random() * 0.78,
        r: 0.6 + Math.random() * 1.5,
        phase: Math.random() * Math.PI * 2,
        speed: 0.015 + Math.random() * 0.03
      });
    }

    // Polvo cósmico flotante en el espacio profundo (sin nieve)
    snowFlakes.length = 0;
    for (let i = 0; i < 110; i++) {
      const layer = i % 3;
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.08 + layer * 0.08;
      snowFlakes.push({
        x: Math.random() * W,
        y: Math.random() * H,
        layer,
        r: 0.6 + layer * 0.55 + Math.random() * 0.5,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        phase: Math.random() * Math.PI * 2
      });
    }

    // Brazos espirales de la Galaxia Hilos de Oro (sin partículas multicolores)
    treeParticles.length = 0;
    const TOTAL_GUIDE_STARS = 520;
    const ARMS = 3;
    const GOLDEN_SPARKS = [
      "255, 248, 225", // Blanco estelar
      "255, 224, 140", // Oro luminoso
      "245, 184, 46",  // Hilo de oro
      "214, 138, 22"   // Ámbar galáctico
    ];
    for (let i = 0; i < TOTAL_GUIDE_STARS; i++) {
      const arm = i % ARMS;
      const distFactor = Math.pow((i / TOTAL_GUIDE_STARS), 0.75);
      const radiusFactor = 0.08 + distFactor * 0.96;
      const spiralTwist = radiusFactor * 3.6;
      const scatter = (Math.random() - 0.5) * (0.45 + radiusFactor * 0.55);
      const theta = (arm / ARMS) * Math.PI * 2 + spiralTwist + scatter;
      treeParticles.push({
        theta,
        phi: (Math.random() - 0.5) * 0.35,
        radiusFactor,
        size: 0.9 + Math.random() * 1.9,
        color: GOLDEN_SPARKS[i % GOLDEN_SPARKS.length],
        twinkleOffset: Math.random() * Math.PI * 2
      });
    }
  }

  // Puntos exactos del isotipo original de Veltis muestreados de assets/logo-veltis.png
  const veltisLogoPoints = [];
  const veltisMarkImg = new Image();
  veltisMarkImg.src = "assets/logo-veltis.png";
  veltisMarkImg.onload = () => {
    try {
      const c = document.createElement("canvas");
      c.width = veltisMarkImg.naturalWidth;
      c.height = veltisMarkImg.naturalHeight;
      const g = c.getContext("2d");
      g.drawImage(veltisMarkImg, 0, 0);
      const imgData = g.getImageData(0, 0, c.width, c.height).data;
      const markMaxX = Math.floor(c.width * 0.42);
      const rawPts = [];
      let minX = markMaxX, maxX = 0, minY = c.height, maxY = 0;
      for (let y = 0; y < c.height; y += 2) {
        for (let x = 0; x < markMaxX; x += 2) {
          const i = (y * c.width + x) * 4;
          const a = imgData[i + 3];
          const r = imgData[i];
          if (a > 120 && r > 170) {
            rawPts.push({ x, y });
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      const cx = (minX + maxX) * 0.5;
      const cy = (minY + maxY) * 0.5;
      const halfSpan = Math.max(1, Math.max(maxX - minX, maxY - minY) * 0.5);
      // Ordenar por ángulo/radio para distribución uniforme
      rawPts.sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
      for (const p of rawPts) {
        veltisLogoPoints.push({
          nx: (p.x - cx) / halfSpan,
          ny: (p.y - cy) / halfSpan
        });
      }
    } catch {
      // Fallback al trazo geométrico
    }
  };

  function getVeltisTargetPoint(idx, total) {
    const { centerX, centerY, maxRadius } = getTreeGeometry();
    const scale = Math.min(maxRadius * 0.72, H * 0.34);

    if (veltisLogoPoints.length > 0) {
      const sampleIdx = Math.floor(((idx % Math.max(1, total)) / Math.max(1, total)) * veltisLogoPoints.length);
      const pt = veltisLogoPoints[Math.min(veltisLogoPoints.length - 1, sampleIdx)];
      return {
        x: centerX + pt.nx * scale,
        y: centerY + pt.ny * scale,
        depth: 0.8
      };
    }
    const t = (idx % Math.max(1, total)) / Math.max(1, total);
    // 60% en el triángulo invertido exterior, 40% en la V interior
    let vx = 0;
    let vy = 0;
    if (t < 0.6) {
      const p = t / 0.6;
      if (p < 0.333) {
        const s = p / 0.333;
        vx = -1 + s * 2;
        vy = -0.82;
      } else if (p < 0.666) {
        const s = (p - 0.333) / 0.333;
        vx = 1 - s;
        vy = -0.82 + s * 1.72;
      } else {
        const s = (p - 0.666) / 0.334;
        vx = -s;
        vy = 0.9 - s * 1.72;
      }
    } else {
      const p = (t - 0.6) / 0.4;
      if (p < 0.5) {
        const s = p / 0.5;
        vx = -0.45 + s * 0.45;
        vy = -0.38 + s * 0.78;
      } else {
        const s = (p - 0.5) / 0.5;
        vx = s * 0.45;
        vy = 0.4 - s * 0.78;
      }
    }
    return { x: centerX + vx * scale, y: centerY + vy * scale, depth: 0.6 };
  }

  function getTreeGeometry() {
    const isPortrait = H > W;
    const centerX = W * 0.5;
    const centerY = isPortrait ? H * 0.37 : H * 0.43;
    const topY = centerY;
    const bottomY = H * 0.84;
    const baseRadius = isPortrait ? Math.min(W * 0.42, H * 0.32) : Math.min(W * 0.38, H * 0.46);
    const maxRadius = baseRadius * 1.35;
    return { centerX, centerY, topY, bottomY, maxRadius };
  }

  function projectConstellationPoint(theta, phi, radiusFactor, rotation) {
    const { centerX, centerY, maxRadius } = getTreeGeometry();
    const r = maxRadius * radiusFactor * (1 + treePulseBoost * 0.05 + warpBoost * 0.08) * (1 - finaleImplode);
    const angle = theta + rotation;
    // Órbita elíptica inclinada estilo KV Hilos de Oro
    const x = centerX + Math.cos(angle) * r;
    const depth = Math.sin(angle);
    const y = centerY + Math.sin(phi) * (r * 0.52) + depth * (r * 0.22) - Math.cos(angle) * (r * 0.08);
    return { x, y, depth };
  }

  function getOrAssignOrnamentPos(wishId, indexHint = 0) {
    if (ornamentPositions.has(wishId)) {
      return ornamentPositions.get(wishId);
    }
    const idx = ornamentPositions.size + indexHint + 1;
    const goldenAngle = 2.399963229728653;
    const theta = idx * goldenAngle;
    const phi = Math.sin(idx * 1.73) * 0.85;
    const radiusFactor = 0.24 + ((idx * 0.61803398875) % 0.74);
    const pos = { theta, phi, radiusFactor };
    ornamentPositions.set(wishId, pos);
    return pos;
  }

  function spawnBurst(x, y, rgb, count = 48) {
    const allowed = Math.max(0, Math.min(count, 350 - burstParticles.length));
    for (let i = 0; i < allowed; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.2 + Math.random() * 5.2;
      burstParticles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        decay: 0.015 + Math.random() * 0.02,
        r: 1.5 + Math.random() * 2.8,
        rgb
      });
    }
  }

  const sparkTimestamps = [];
  let lastOvationAt = 0;

  function spawnApplauseSparks(colorKey = "gold") {
    const colorCfg = COLOR_MAP[colorKey] || COLOR_MAP.gold;
    const { centerX, bottomY } = getTreeGeometry();
    const sparkRoom = Math.max(0, 150 - risingSparks.length);
    const count = Math.min(18, sparkRoom);
    for (let i = 0; i < count; i++) {
      risingSparks.push({
        x: centerX + (Math.random() - 0.5) * 160,
        y: bottomY + 10,
        vx: (Math.random() - 0.5) * 1.4,
        vy: -(2.5 + Math.random() * 3.8),
        life: 1,
        decay: 0.012 + Math.random() * 0.01,
        r: 2 + Math.random() * 2.6,
        rgb: colorCfg.rgb
      });
    }
    treePulseBoost = Math.min(1, treePulseBoost + 0.35);

    // Detectar Ovación Masiva (>= 5 chispas en 5 segundos)
    const now = Date.now();
    sparkTimestamps.push(now);
    while (sparkTimestamps.length > 0 && now - sparkTimestamps[0] > 5000) {
      sparkTimestamps.shift();
    }
    if (sparkTimestamps.length >= 5 && now - lastOvationAt > 10000) {
      lastOvationAt = now;
      skyFlashAlpha = 0.2;
      treePulseBoost = 1;
      showMilestoneBanner("✦ ¡Ovación del Público! ✦", 3500);
      for (let i = 0; i < 55; i++) {
        risingSparks.push({
          x: centerX + (Math.random() - 0.5) * 280,
          y: bottomY + 15,
          vx: (Math.random() - 0.5) * 2.2,
          vy: -(3.2 + Math.random() * 4.5),
          life: 1,
          decay: 0.01 + Math.random() * 0.008,
          r: 2.4 + Math.random() * 3,
          rgb: COLOR_MAP.gold.rgb
        });
      }
    }
  }

  function showMilestoneBanner(text, durationMs = 4500) {
    const banner = els.milestoneBanner;
    if (!banner) return;
    banner.textContent = text;
    gsap.killTweensOf(banner);
    gsap.fromTo(
      banner,
      { opacity: 0, y: -24, scale: 0.92 },
      { opacity: 1, y: 0, scale: 1, duration: 0.5, ease: "back.out(1.6)" }
    );
    gsap.to(banner, {
      opacity: 0,
      y: -16,
      duration: 0.5,
      delay: durationMs / 1000,
      ease: "power2.in"
    });
  }

  function launchCosmicFinaleSequence() {
    sound.playFirework();
    skyFlashAlpha = 0.28;
    treePulseBoost = 1.4;
    const cosmicColors = [
      COLOR_MAP.gold.rgb,
      COLOR_MAP.cyan.rgb,
      COLOR_MAP.purple.rgb,
      "255, 245, 210"
    ];

    // 1. Ondas de choque cósmicas + púlsares estelares durante 8 segundos
    for (let step = 0; step < 12; step++) {
      setTimeout(() => {
        const { centerX, centerY } = getTreeGeometry();
        const rgb = cosmicColors[step % cosmicColors.length];
        const maxR = Math.max(W, H) * (0.55 + (step % 3) * 0.18);
        shockwaves.push({
          x: centerX,
          y: centerY,
          r: 14,
          maxR,
          speed: 14 + (step % 3) * 3.5,
          lineWidth: step % 2 === 0 ? 3.2 : 1.8,
          alpha: 0.78
        });

        // Púlsares luminosos en puntos del cosmos
        const px = W * (0.18 + Math.random() * 0.64);
        const py = H * (0.14 + Math.random() * 0.48);
        spawnBurst(px, py, rgb, 38);
        skyFlashAlpha = Math.max(skyFlashAlpha, 0.16);
        treePulseBoost = Math.max(treePulseBoost, 0.85);
        if (step % 3 === 0) sound.playFirework();

        // Lluvia de cometas/estrellas fugaces cruzando el firmamento
        for (let m = 0; m < 2; m++) {
          const fromLeft = Math.random() < 0.5;
          shootingStars.push({
            x: fromLeft ? -20 : W + 20,
            y: H * (0.08 + Math.random() * 0.42),
            vx: (fromLeft ? 1 : -1) * (13 + Math.random() * 8),
            vy: 2.2 + Math.random() * 4.5,
            life: 1,
            decay: 0.018
          });
        }
      }, step * 680);
    }
  }

  function launchFireworksSequence(bursts = 7) {
    sound.playFirework();
    skyFlashAlpha = 0.22;
    treePulseBoost = 1;

    for (let b = 0; b < bursts; b++) {
      setTimeout(() => {
        const fx = W * (0.16 + Math.random() * 0.68);
        const fy = H * (0.12 + Math.random() * 0.38);
        const palette = b % 2 === 0 ? COLOR_MAP.gold.rgb : COLOR_MAP.red.rgb;
        skyFlashAlpha = Math.max(skyFlashAlpha, 0.14);
        treePulseBoost = Math.max(treePulseBoost, 0.65);
        if (b > 0 && b % 2 === 0) sound.playFirework();

        for (let i = 0; i < 78; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 1.5 + Math.random() * 6.8;
          fireworks.push({
            x: fx,
            y: fy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 1,
            decay: 0.011 + Math.random() * 0.012,
            r: 1.8 + Math.random() * 2.5,
            rgb: i % 5 === 0 ? "255, 255, 255" : palette
          });
        }
      }, b * 340);
    }
  }

  function triggerGrandFinaleSequence(customMessage) {
    // Bloquear nuevos mensajes, limpiar pantalla e incluir TODAS las estrellas aprobadas en el Gran Final
    isGrandFinaleActive = true;
    revelationStarted = true;
    approvedWishes.forEach((w) => revealedWishIds.add(w.id));
    wishQueue.length = 0;
    clearTimeout(spotlightTimer);
    activeSpotlight = null;
    if (els.spotlightBatchGrid) {
      const existingCards = els.spotlightBatchGrid.querySelectorAll(".wish-spotlight-card");
      if (existingCards.length > 0) gsap.killTweensOf(existingCards);
      els.spotlightBatchGrid.innerHTML = "";
    }

    finaleSpinBoost = 0.025;
    // Fase 1: Todas las estrellas forman el isotipo original de Veltis
    const morphState = { val: 0 };
    gsap.to(morphState, {
      val: 1,
      duration: 2.0,
      ease: "power2.inOut",
      onUpdate: () => {
        veltisMorph = morphState.val;
        treePulseBoost = morphState.val * 0.85;
      },
      onComplete: () => {
        // Fase 2: Sostener el logo Veltis brillante y pulsar energía
        skyFlashAlpha = 0.22;
        setTimeout(() => {
          // Fase 3: Colapso gravitacional en espiral hacia el núcleo
          const implodeState = { val: 0 };
          gsap.to(implodeState, {
            val: 0.96,
            duration: 1.35,
            ease: "power3.in",
            onUpdate: () => {
              finaleImplode = implodeState.val;
              finaleSpinBoost = 0.025 + implodeState.val * 0.095;
              treePulseBoost = 0.85 + implodeState.val * 1.1;
              skyFlashAlpha = Math.max(skyFlashAlpha, implodeState.val * 0.35);
            },
            onComplete: () => {
              // Fase 4: Supernova + Doble Shockwave + Lluvia Dorada + Gran Mensaje + Fuegos
              veltisMorph = 0;
              finaleImplode = 0;
              treePulseBoost = 2.0;
              skyFlashAlpha = 0.75;
              warpBoost = 1.8;
              const { centerX, centerY } = getTreeGeometry();
              spawnBurst(centerX, centerY, "255, 240, 180", 190);
              const maxR = Math.max(W, H) * 0.82;
              shockwaves.push(
                { x: centerX, y: centerY, r: 12, maxR, speed: 20, lineWidth: 5.5, alpha: 0.95 },
                { x: centerX, y: centerY, r: 4, maxR: maxR * 0.9, speed: 13.5, lineWidth: 2.8, alpha: 0.72 }
              );
              launchCosmicFinaleSequence();

              if (els.finaleOverlay && els.finaleSubline) {
                els.finaleSubline.textContent = `${approvedWishes.length} deseos brillando`;
                els.finaleOverlay.classList.remove("is-hidden");
                gsap.killTweensOf([els.finaleOverlay, els.finaleSubline]);
                gsap.fromTo(
                  els.finaleOverlay,
                  { opacity: 0, scale: 0.92 },
                  { opacity: 1, scale: 1, duration: 1.3, delay: 0.35, ease: "power3.out" }
                );
                gsap.fromTo(
                  els.finaleSubline,
                  { letterSpacing: "0.34em", opacity: 0 },
                  { letterSpacing: "0.24em", opacity: 1, duration: 1.5, delay: 0.45, ease: "power2.out" }
                );
              }
            }
          });
        }, 2200);
      }
    });

    const card = els.spotlightCard;
    clearTimeout(spotlightTimer);
    activeSpotlight = { wish: { id: "__finale__" }, isIdle: false };

    const fadeOutFinaleOverlay = () => {
      if (!els.finaleOverlay || els.finaleOverlay.classList.contains("is-hidden")) return;
      gsap.killTweensOf(els.finaleOverlay);
      gsap.to(els.finaleOverlay, {
        opacity: 0,
        scale: 0.96,
        duration: 1.1,
        ease: "power2.inOut",
        onComplete: () => {
          els.finaleOverlay.classList.add("is-hidden");
        }
      });
    };

    if (!card) {
      spotlightTimer = setTimeout(() => {
        finaleSpinBoost = 0;
        fadeOutFinaleOverlay();
        activeSpotlight = null;
        lastActivityTime = Date.now();
      }, 10000);
      return;
    }

    card.classList.remove("is-idle-mode");
    card.classList.add("is-finale-mode");
    els.spotlightOrbDot.className = "spotlight-orb-dot color-gold";
    els.spotlightBadgeText.textContent = "✦ Gran Final ✦";
    els.spotlightMessage.textContent = customMessage || "¡Feliz Navidad y Próspero Año Nuevo!";
    els.spotlightAuthor.textContent = `Con ${approvedWishes.length} deseos iluminando nuestra noche`;

    gsap.killTweensOf(card);
    gsap.fromTo(
      card,
      { opacity: 0, y: 34, scale: 0.92 },
      { opacity: 1, y: 0, scale: 1, duration: 0.7, ease: "power3.out" }
    );

    spotlightTimer = setTimeout(() => {
      finaleSpinBoost = 0;
      fadeOutFinaleOverlay();
      card.classList.remove("is-finale-mode");
      gsap.to(card, {
        opacity: 0,
        duration: 0.9,
        onComplete: () => {
          activeSpotlight = null;
          lastActivityTime = Date.now();
        }
      });
    }, 10000);
  }

  function launchCometForWish(wish, onImpact) {
    warpBoost = 1;
    const colorCfg = COLOR_MAP[wish.color] || COLOR_MAP.gold;
    const pos = getOrAssignOrnamentPos(wish.id);
    comets.push({
      wish,
      pos,
      colorKey: wish.color || "gold",
      rgb: colorCfg.rgb,
      progress: 0,
      speed: 0.016,
      startX: W * 0.5,
      startY: H + 20,
      ctrlX: W * (0.3 + Math.random() * 0.4),
      ctrlY: H * 0.55,
      onImpact
    });
  }

  let treeRotation = 0;
  let frameTick = 0;

  function renderFrame() {
    frameTick += 1;
    treeRotation += 0.0038 + finaleSpinBoost + warpBoost * 0.009;
    skyFlashAlpha *= 0.93;
    treePulseBoost *= 0.94;
    snowGustBoost *= 0.985;
    warpBoost *= 0.955;
    if (finaleSpinBoost > 0) finaleSpinBoost *= 0.996;

    // Limpiar canvas para dejar ver el video de nebulosa detrás con velo atmosférico
    ctx.clearRect(0, 0, W, H);
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, "rgba(4, 4, 5, 0.38)");
    grad.addColorStop(0.62, "rgba(11, 8, 5, 0.34)");
    grad.addColorStop(0.86, "rgba(36, 20, 5, 0.32)");
    grad.addColorStop(1, "rgba(9, 7, 5, 0.55)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Resplandor solar/ámbar en el horizonte central (KV Volver al Origen)
    const horizonGlow = ctx.createRadialGradient(W * 0.5, H * 0.86, 12, W * 0.5, H * 0.86, W * 0.46);
    horizonGlow.addColorStop(0, "rgba(245, 184, 46, 0.28)");
    horizonGlow.addColorStop(0.45, "rgba(196, 112, 18, 0.12)");
    horizonGlow.addColorStop(1, "rgba(4, 4, 5, 0)");
    ctx.fillStyle = horizonGlow;
    ctx.fillRect(0, 0, W, H);

    // Silueta arquitectónica en el horizonte inferior
    if (cordilleraImg.complete && cordilleraImg.naturalWidth > 0) {
      const ratio = cordilleraImg.naturalHeight / cordilleraImg.naturalWidth;
      const drawH = Math.min(H * 0.20, W * ratio);
      ctx.save();
      ctx.globalAlpha = 0.94;
      ctx.drawImage(cordilleraImg, 0, H - drawH, W, drawH);
      ctx.restore();
    }

    // Hilos de Oro fluidos cruzando el escenario
    for (let tIdx = 0; tIdx < 3; tIdx++) {
      ctx.beginPath();
      const baseY = H * (0.77 + tIdx * 0.045);
      const amp = 18 + tIdx * 10;
      const phase = frameTick * (0.008 + tIdx * 0.003) + tIdx * 1.6;
      for (let x = 0; x <= W; x += 28) {
        const y = baseY + Math.sin(x * 0.0045 + phase) * amp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `rgba(245, 184, 46, ${0.18 - tIdx * 0.04})`;
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }

    // Flash cálido durante fuegos artificiales
    if (skyFlashAlpha > 0.005) {
      ctx.fillStyle = `rgba(245, 184, 46, ${skyFlashAlpha})`;
      ctx.fillRect(0, 0, W, H);
    }

    const { centerX, topY, bottomY, maxRadius } = getTreeGeometry();

    // Reflejo dorado en el suelo debajo del árbol
    const floorGlow = ctx.createRadialGradient(centerX, bottomY + 14, 10, centerX, bottomY + 14, maxRadius * 1.45);
    floorGlow.addColorStop(0, "rgba(245, 184, 46, 0.22)");
    floorGlow.addColorStop(0.45, "rgba(196, 118, 18, 0.1)");
    floorGlow.addColorStop(1, "rgba(4, 4, 5, 0)");
    ctx.save();
    ctx.translate(centerX, bottomY + 14);
    ctx.scale(1.35, 0.25);
    ctx.translate(-centerX, -(bottomY + 14));
    ctx.fillStyle = floorGlow;
    ctx.beginPath();
    ctx.arc(centerX, bottomY + 14, maxRadius * 1.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Resplandor ambiental detrás del árbol dorado
    const glow = ctx.createRadialGradient(centerX, (topY + bottomY) * 0.52, 10, centerX, (topY + bottomY) * 0.52, H * 0.45);
    glow.addColorStop(0, "rgba(245, 184, 46, 0.14)");
    glow.addColorStop(0.5, "rgba(214, 138, 22, 0.06)");
    glow.addColorStop(1, "rgba(4, 4, 5, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Estrellas (con efecto warp radial suave al llegar un mensaje)
    for (const s of stars) {
      s.phase += s.speed;
      const alpha = 0.25 + (Math.sin(s.phase) + 1) * 0.35;
      const sx = s.x * W;
      const sy = s.y * H;
      if (warpBoost > 0.03) {
        const dx = sx - centerX;
        const dy = sy - (H * 0.43);
        const len = warpBoost * 0.08;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + dx * len, sy + dy * len);
        ctx.strokeStyle = `rgba(255, 240, 200, ${alpha * 0.85})`;
        ctx.lineWidth = s.r;
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(248, 249, 250, ${alpha})`;
        ctx.fill();
      }
    }

    // Nebulosa Vía Láctea sutil detrás de la constelación (KV Portada)
    ctx.save();
    ctx.translate(W * 0.5, H * 0.42);
    ctx.rotate(-0.28);
    const milkyGrad = ctx.createRadialGradient(0, 0, 20, 0, 0, W * 0.48);
    milkyGrad.addColorStop(0, "rgba(245, 184, 46, 0.09)");
    milkyGrad.addColorStop(0.45, "rgba(168, 85, 247, 0.04)");
    milkyGrad.addColorStop(1, "rgba(4, 4, 5, 0)");
    ctx.scale(1.6, 0.42);
    ctx.fillStyle = milkyGrad;
    ctx.beginPath();
    ctx.arc(0, 0, W * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Polvo cósmico flotante en el espacio profundo (sin nieve)
    const driftMult = 1 + snowGustBoost * 4.5;
    for (let idx = 0; idx < snowFlakes.length; idx++) {
      const f = snowFlakes[idx];
      f.x += f.vx * driftMult;
      f.y += f.vy * driftMult;
      f.phase += 0.025;
      if (f.y > H + 8) f.y = -8;
      if (f.y < -8) f.y = H + 8;
      if (f.x > W + 8) f.x = -8;
      if (f.x < -8) f.x = W + 8;

      const alpha = 0.18 + (Math.sin(f.phase) + 1) * 0.28;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 236, 188, ${alpha})`;
      ctx.fill();
    }

    // Estrellas fugaces ambientales automáticas
    if (frameTick % 420 === 120 && shootingStars.length < 2) {
      const fromLeft = Math.random() < 0.5;
      shootingStars.push({
        x: fromLeft ? W * (0.05 + Math.random() * 0.35) : W * (0.6 + Math.random() * 0.35),
        y: H * (0.04 + Math.random() * 0.25),
        vx: (fromLeft ? 1 : -1) * (10 + Math.random() * 6),
        vy: 3.5 + Math.random() * 3,
        life: 1,
        decay: 0.022
      });
    }
    for (let i = shootingStars.length - 1; i >= 0; i--) {
      const st = shootingStars[i];
      const prevX = st.x;
      const prevY = st.y;
      st.x += st.vx;
      st.y += st.vy;
      st.life -= st.decay;
      if (st.life <= 0) {
        shootingStars.splice(i, 1);
        continue;
      }
      const tailGrad = ctx.createLinearGradient(prevX - st.vx * 5, prevY - st.vy * 5, st.x, st.y);
      tailGrad.addColorStop(0, "rgba(255, 240, 190, 0)");
      tailGrad.addColorStop(1, `rgba(255, 248, 225, ${st.life * 0.9})`);
      ctx.beginPath();
      ctx.moveTo(prevX - st.vx * 5, prevY - st.vy * 5);
      ctx.lineTo(st.x, st.y);
      ctx.strokeStyle = tailGrad;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    // Energía audio-reactiva en tiempo real (o pulso suave si el audio está en mute)
    audioEnergy = sound.enabled ? sound.getAudioEnergy() : (Math.sin(frameTick * 0.04) + 1) * 0.14;

    // Disco volumétrico suave en el centro (sin líneas vectoriales rígidas)
    const { centerY: cY, maxRadius: mR } = getTreeGeometry();
    const orbitScale = (1 - finaleImplode) * (1 + audioEnergy * 0.045);
    ctx.save();
    ctx.translate(centerX, cY);
    ctx.rotate(-0.18);
    ctx.scale(1.35, 0.48);
    ctx.globalCompositeOperation = "lighter";
    const diskGrad = ctx.createRadialGradient(0, 0, 8, 0, 0, mR * 1.05 * orbitScale);
    diskGrad.addColorStop(0, `rgba(255, 236, 179, ${0.14 + audioEnergy * 0.1})`);
    diskGrad.addColorStop(0.38, `rgba(245, 184, 46, ${0.08 + treePulseBoost * 0.08})`);
    diskGrad.addColorStop(0.75, "rgba(196, 112, 18, 0.03)");
    diskGrad.addColorStop(1, "rgba(4, 4, 5, 0)");
    ctx.fillStyle = diskGrad;
    ctx.beginPath();
    ctx.arc(0, 0, mR * 1.05 * orbitScale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Polvo estelar bokeh de los brazos espirales (suave y con profundidad)
    const totalGuide = treeParticles.length;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let idx = 0; idx < totalGuide; idx++) {
      const p = treeParticles[idx];
      let proj = projectConstellationPoint(p.theta, p.phi, p.radiusFactor, treeRotation);
      let particleRgb = p.color;
      if (veltisMorph > 0.005) {
        const vt = getVeltisTargetPoint(idx, totalGuide);
        if (vt.brandRgb && veltisMorph > 0.35) particleRgb = vt.brandRgb;
        proj = {
          x: proj.x + (vt.x - proj.x) * veltisMorph,
          y: proj.y + (vt.y - proj.y) * veltisMorph,
          depth: proj.depth + (vt.depth - proj.depth) * veltisMorph
        };
      }
      if (finaleImplode > 0.005) {
        const swirlAngle = finaleImplode * 3.2;
        const dx = proj.x - centerX;
        const dy = proj.y - cY;
        const cosA = Math.cos(swirlAngle);
        const sinA = Math.sin(swirlAngle);
        const shrink = 1 - finaleImplode;
        proj = {
          x: centerX + (dx * cosA - dy * sinA) * shrink,
          y: cY + (dx * sinA + dy * cosA) * shrink,
          depth: proj.depth
        };
      }
      const depthScale = 0.72 + (proj.depth + 1) * 0.22;
      const twinkle = 0.35 + (Math.sin(frameTick * 0.045 + p.twinkleOffset) + 1) * 0.32;
      const alpha = Math.min(0.95, twinkle * depthScale + treePulseBoost * 0.22 + audioEnergy * 0.16);
      const bSize = p.size * 4.4 * depthScale * (1 + audioEnergy * 0.25);

      ctx.globalAlpha = alpha;
      ctx.drawImage(getBokehSprite(particleRgb), proj.x - bSize * 0.5, proj.y - bSize * 0.5, bSize, bSize);
    }
    ctx.restore();

    // Proyectar solo estrellas ya reveladas en la constelación (vacía hasta que el admin revele)
    const visibleWishes = !revelationStarted
      ? []
      : approvedWishes.filter((w) => revealedWishIds.has(w.id));
    const totalWishes = visibleWishes.length;
    const projectedOrbs = visibleWishes.map((wish, idx) => {
      const pos = getOrAssignOrnamentPos(wish.id);
      let proj = projectConstellationPoint(pos.theta, pos.phi, pos.radiusFactor, treeRotation);
      if (veltisMorph > 0.005) {
        const vt = getVeltisTargetPoint(idx, totalWishes);
        proj = {
          x: proj.x + (vt.x - proj.x) * veltisMorph,
          y: proj.y + (vt.y - proj.y) * veltisMorph,
          depth: proj.depth + (vt.depth - proj.depth) * veltisMorph
        };
      }
      if (finaleImplode > 0.005) {
        const swirlAngle = finaleImplode * 3.2;
        const dx = proj.x - centerX;
        const dy = proj.y - cY;
        const cosA = Math.cos(swirlAngle);
        const sinA = Math.sin(swirlAngle);
        const shrink = 1 - finaleImplode;
        proj = {
          x: centerX + (dx * cosA - dy * sinA) * shrink,
          y: cY + (dx * sinA + dy * cosA) * shrink,
          depth: proj.depth
        };
      }
      return { wish, proj };
    });
    lastProjectedOrbs = projectedOrbs;

    // Actualizar resonancias de color al nacer estrellas
    for (let i = colorResonances.length - 1; i >= 0; i--) {
      colorResonances[i].life -= 0.008;
      if (colorResonances[i].life <= 0) colorResonances.splice(i, 1);
    }

    // Hilos de Oro conectando estrellas cercanas (optimizado para 300+ estrellas)
    const maxNeighbors = totalWishes > 150 ? 6 : 14;
    const maxLineDist = totalWishes > 150 ? 130 : 185;
    const baseLineAlpha = totalWishes > 150 ? 0.22 : 0.34;
    ctx.lineWidth = totalWishes > 150 ? 0.85 : 1.05;
    for (let i = 0; i < projectedOrbs.length; i++) {
      const a = projectedOrbs[i].proj;
      if (i % (totalWishes > 150 ? 5 : 3) === 0) {
        const distCenter = Math.hypot(a.x - centerX, a.y - cY);
        if (distCenter < mR * 0.85) {
          ctx.beginPath();
          ctx.moveTo(centerX, cY);
          ctx.lineTo(a.x, a.y);
          ctx.strokeStyle = `rgba(245, 184, 46, ${0.12 + treePulseBoost * 0.15})`;
          ctx.stroke();
        }
      }
      const limit = Math.min(projectedOrbs.length, i + maxNeighbors);
      for (let j = i + 1; j < limit; j++) {
        const b = projectedOrbs[j].proj;
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (dist < maxLineDist) {
          let lineRgb = "245, 184, 46";
          let lineAlpha = (1 - dist / maxLineDist) * (baseLineAlpha + treePulseBoost * 0.2);
          if (colorResonances.length > 0) {
            const midX = (a.x + b.x) * 0.5;
            const midY = (a.y + b.y) * 0.5;
            for (const res of colorResonances) {
              if (Math.hypot(midX - res.x, midY - res.y) < 240) {
                lineRgb = res.rgb;
                lineAlpha = Math.max(lineAlpha, res.life * 0.72);
                break;
              }
            }
          }
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = `rgba(${lineRgb}, ${lineAlpha})`;
          ctx.stroke();
        }
      }
    }

    // Estrellas brillantes de cada deseo revelado (sprite cacheado 100% transparente, apto para 300+ estrellas)
    const densityScale = totalWishes > 120 ? Math.max(0.66, 1 - (totalWishes - 120) * 0.0015) : 1;

    for (const { wish, proj } of projectedOrbs) {
      const colorCfg = COLOR_MAP[wish.color] || COLOR_MAP.gold;
      const isHighlighted = activeSpotlight && activeSpotlight.wishIds && activeSpotlight.wishIds.has(wish.id);
      const baseR = isHighlighted
        ? 18 + Math.sin(frameTick * 0.14) * 3.4
        : (10 + Math.sin(frameTick * 0.05 + proj.x) * 1.3) * densityScale;
      const depthAlpha = proj.depth < -0.25 ? 0.65 : 0.98;

      // Haz de luz hacia el recuadro inferior si está destacada
      if (isHighlighted) {
        const beamGrad = ctx.createLinearGradient(proj.x, proj.y, W * 0.5, H * 0.78);
        beamGrad.addColorStop(0, `rgba(${colorCfg.rgb}, 0.45)`);
        beamGrad.addColorStop(1, `rgba(${colorCfg.rgb}, 0)`);
        ctx.beginPath();
        ctx.moveTo(proj.x, proj.y);
        ctx.lineTo(W * 0.5, H * 0.78);
        ctx.strokeStyle = beamGrad;
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }

      const spriteCanvas = getStarSprite(wish.color);
      const spriteSize = baseR * (isHighlighted ? 5.8 : 4.2);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = isHighlighted ? 1 : depthAlpha * 0.92;
      ctx.drawImage(spriteCanvas, proj.x - spriteSize * 0.5, proj.y - spriteSize * 0.5, spriteSize, spriteSize);
      ctx.restore();
    }

    // Destellos anamórficos 100% transparentes al integrarse estrellas
    const nowMs = Date.now();
    for (let i = activeFlareBursts.length - 1; i >= 0; i--) {
      const burst = activeFlareBursts[i];
      const elapsed = nowMs - burst.createdAt;
      if (elapsed >= burst.duration) {
        activeFlareBursts.splice(i, 1);
        continue;
      }
      const targetOrb = projectedOrbs.find((o) => o.wish.id === burst.wishId);
      if (!targetOrb) continue;
      const t = elapsed / burst.duration;
      const alpha = t < 0.18 ? t / 0.18 : 1 - (t - 0.18) / 0.82;
      const px = targetOrb.proj.x;
      const py = targetOrb.proj.y;
      const streakW = Math.min(W, H) * (0.24 + t * 0.12);

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      const hStreak = ctx.createLinearGradient(px - streakW, py, px + streakW, py);
      hStreak.addColorStop(0, "rgba(245, 184, 46, 0)");
      hStreak.addColorStop(0.35, "rgba(255, 217, 125, 0.55)");
      hStreak.addColorStop(0.5, "rgba(255, 255, 255, 0.95)");
      hStreak.addColorStop(0.65, "rgba(255, 217, 125, 0.55)");
      hStreak.addColorStop(1, "rgba(245, 184, 46, 0)");
      ctx.fillStyle = hStreak;
      ctx.beginPath();
      ctx.ellipse(px, py, streakW, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();

      const flareGlow = ctx.createRadialGradient(px, py, 2, px, py, streakW * 0.45);
      flareGlow.addColorStop(0, "rgba(255, 250, 230, 0.9)");
      flareGlow.addColorStop(0.35, "rgba(245, 184, 46, 0.35)");
      flareGlow.addColorStop(1, "rgba(245, 184, 46, 0)");
      ctx.fillStyle = flareGlow;
      ctx.beginPath();
      ctx.arc(px, py, streakW * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Doble Onda de Choque (Shockwave) de Supernova
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.r += sw.speed;
      const progress = sw.r / sw.maxR;
      if (progress >= 1) {
        shockwaves.splice(i, 1);
        continue;
      }
      const a = sw.alpha * (1 - progress);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 224, 140, ${a})`;
      ctx.lineWidth = sw.lineWidth * (1 - progress * 0.5);
      ctx.stroke();
      ctx.restore();
    }

    // Núcleo Galáctico Espiral (sin sol; nebulosa luminosa audio-reactiva)
    const wishScale = 1 + Math.min(0.55, approvedWishes.length * 0.012);
    const corePulse = (1 + audioEnergy * 0.32 + treePulseBoost * 0.2) * wishScale * (1 - veltisMorph * 0.45);
    const coreRadius = 92 * corePulse;

    const galaxyCore = ctx.createRadialGradient(centerX, cY, 2, centerX, cY, coreRadius);
    galaxyCore.addColorStop(0, "rgba(255, 252, 240, 0.85)");
    galaxyCore.addColorStop(0.18, "rgba(255, 224, 140, 0.42)");
    galaxyCore.addColorStop(0.45, "rgba(245, 184, 46, 0.14)");
    galaxyCore.addColorStop(0.75, "rgba(168, 85, 247, 0.05)");
    galaxyCore.addColorStop(1, "rgba(4, 4, 5, 0)");
    ctx.fillStyle = galaxyCore;
    ctx.beginPath();
    ctx.arc(centerX, cY, coreRadius, 0, Math.PI * 2);
    ctx.fill();

    // Chispas ascendentes de aplauso móvil
    for (let i = risingSparks.length - 1; i >= 0; i--) {
      const rs = risingSparks[i];
      rs.x += rs.vx + Math.sin(frameTick * 0.1 + i) * 0.6;
      rs.y += rs.vy;
      rs.life -= rs.decay;
      if (rs.life <= 0) {
        risingSparks.splice(i, 1);
        continue;
      }
      ctx.beginPath();
      ctx.arc(rs.x, rs.y, rs.r * rs.life, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${rs.rgb}, ${rs.life})`;
      ctx.fill();
    }

    // Cometas / estrellas fugaces entrantes
    for (let i = comets.length - 1; i >= 0; i--) {
      const c = comets[i];
      c.progress += c.speed;
      const t = Math.min(1, c.progress);
      const target = projectConstellationPoint(c.pos.theta, c.pos.phi, c.pos.radiusFactor, treeRotation);

      const inv = 1 - t;
      const cx = inv * inv * c.startX + 2 * inv * t * c.ctrlX + t * t * target.x;
      const cy = inv * inv * c.startY + 2 * inv * t * c.ctrlY + t * t * target.y;

      const tPrev = Math.max(0, t - 0.085);
      const invPrev = 1 - tPrev;
      const tailX = invPrev * invPrev * c.startX + 2 * invPrev * tPrev * c.ctrlX + tPrev * tPrev * target.x;
      const tailY = invPrev * invPrev * c.startY + 2 * invPrev * tPrev * c.ctrlY + tPrev * tPrev * target.y;

      burstParticles.push({
        x: cx + (Math.random() - 0.5) * 6,
        y: cy + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 0.9,
        vy: 0.35 + Math.random() * 0.85,
        life: 0.95,
        decay: 0.036,
        r: 2.2 + Math.random() * 2.6,
        rgb: c.rgb
      });

      // Estela luminosa + Sprite óptico con el mismo glow que las estrellas en órbita
      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      const tailGrad = ctx.createLinearGradient(tailX, tailY, cx, cy);
      tailGrad.addColorStop(0, `rgba(${c.rgb}, 0)`);
      tailGrad.addColorStop(0.5, `rgba(${c.rgb}, 0.55)`);
      tailGrad.addColorStop(1, "rgba(255, 255, 255, 0.95)");
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(cx, cy);
      ctx.strokeStyle = tailGrad;
      ctx.lineWidth = 4.2;
      ctx.lineCap = "round";
      ctx.stroke();

      const cometSprite = getStarSprite(c.colorKey);
      const cometSize = 54 + Math.sin(frameTick * 0.25) * 6;
      ctx.globalAlpha = 0.98;
      ctx.drawImage(cometSprite, cx - cometSize * 0.5, cy - cometSize * 0.5, cometSize, cometSize);
      ctx.restore();

      if (t >= 1) {
        spawnBurst(target.x, target.y, c.rgb, 56);
        shockwaves.push({ x: target.x, y: target.y, r: 4, maxR: 56, speed: 3.2, lineWidth: 2, alpha: 0.72 });
        colorResonances.push({ x: target.x, y: target.y, rgb: c.rgb, life: 1 });
        comets.splice(i, 1);
        if (typeof c.onImpact === "function") c.onImpact();
      }
    }

    // Partículas de explosión y estelas
    for (let i = burstParticles.length - 1; i >= 0; i--) {
      const bp = burstParticles[i];
      bp.x += bp.vx;
      bp.y += bp.vy;
      bp.vx *= 0.97;
      bp.vy *= 0.97;
      bp.life -= bp.decay;
      if (bp.life <= 0) {
        burstParticles.splice(i, 1);
        continue;
      }
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, bp.r * bp.life, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${bp.rgb}, ${bp.life})`;
      ctx.fill();
    }

    // Fuegos Artificiales
    for (let i = fireworks.length - 1; i >= 0; i--) {
      const fw = fireworks[i];
      fw.x += fw.vx;
      fw.y += fw.vy;
      fw.vy += 0.055;
      fw.vx *= 0.985;
      fw.life -= fw.decay;
      if (fw.life <= 0) {
        fireworks.splice(i, 1);
        continue;
      }
      ctx.beginPath();
      ctx.arc(fw.x, fw.y, fw.r * fw.life, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${fw.rgb}, ${fw.life})`;
      ctx.fill();
    }

    requestAnimationFrame(renderFrame);
  }

  function drawStar(cx, cy, spikes, outerRadius, innerRadius, fillColor = "#FFF5CC") {
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerRadius);
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerRadius, cy + Math.sin(rot) * outerRadius);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerRadius, cy + Math.sin(rot) * innerRadius);
      rot += step;
    }
    ctx.closePath();
    ctx.fillStyle = fillColor;
    ctx.fill();
  }

  // --------------------------------------------------------------------------
  // 4. Sistema de Cola, Spotlight (8s) y Modo Idle (15s)
  // --------------------------------------------------------------------------
  function getAdaptiveDurationMs() {
    if (wishQueue.length > 15) return 2400;
    if (wishQueue.length >= 8) return 3500;
    if (wishQueue.length >= 3) return 5000;
    return 8000;
  }

  function triggerLensFlareForWish(wishId) {
    activeFlareBursts.push({ wishId, createdAt: Date.now(), duration: 1900 });
    if (els.lensFlareVideo) {
      try {
        els.lensFlareVideo.currentTime = 0;
        els.lensFlareVideo.play().catch(() => {});
      } catch {
        // Ignore autoplay restrictions
      }
    }
  }

  function showSpotlightBatch(wishes, { isIdle = false } = {}) {
    if (isGrandFinaleActive) return;
    const list = Array.isArray(wishes) ? wishes.filter(Boolean) : [wishes].filter(Boolean);
    if (list.length === 0) return;

    const wishIds = new Set(list.map((w) => w.id));
    activeSpotlight = { wish: list[0], wishIds, isIdle };
    lastActivityTime = Date.now();
    window.NocheDeseosDB.setActiveStageState({
      activeWishId: list[0].id,
      activeWishAuthor: list[0].author,
      queueLength: wishQueue.length
    });

    if (ttsEnabled && !isIdle && list.length === 1) {
      sound.speakWish(list[0]);
    }

    clearTimeout(spotlightTimer);
    const displayDuration = isIdle ? 7500 : (list.length > 5 ? 8500 : (list.length > 1 ? 6000 : getAdaptiveDurationMs()));
    const grid = els.spotlightBatchGrid;

    if (!grid) {
      spotlightTimer = setTimeout(() => {
        activeSpotlight = null;
        window.NocheDeseosDB.setActiveStageState({
          activeWishId: null,
          activeWishAuthor: null,
          queueLength: wishQueue.length
        });
        lastActivityTime = Date.now();
        processNextInQueue();
      }, displayDuration);
      return;
    }

    grid.classList.toggle("is-lateral-10", list.length > 5);
    grid.innerHTML = "";
    const cards = list.map((w) => {
      const card = document.createElement("article");
      card.className = "wish-spotlight-card";
      if (isIdle) card.classList.add("is-idle-mode");

      const header = document.createElement("div");
      header.className = "spotlight-header";

      const dot = document.createElement("span");
      dot.className = `spotlight-orb-dot color-${w.color || "gold"}`;

      const authorEl = document.createElement("p");
      authorEl.className = "spotlight-author";
      authorEl.textContent = w.author;

      header.appendChild(dot);
      header.appendChild(authorEl);

      const msgEl = document.createElement("blockquote");
      msgEl.className = "spotlight-message";
      msgEl.textContent = `“${w.message}”`;

      card.appendChild(header);
      card.appendChild(msgEl);
      grid.appendChild(card);
      return card;
    });

    gsap.killTweensOf(cards);
    gsap.fromTo(
      cards,
      { opacity: 0, y: 28, scale: 0.95 },
      { opacity: 1, y: 0, scale: 1, duration: 0.55, stagger: 0.12, ease: "power3.out" }
    );

    spotlightTimer = setTimeout(() => {
      gsap.to(cards, {
        opacity: 0,
        y: -14,
        scale: 0.97,
        duration: 0.42,
        ease: "power2.in",
        onComplete: () => {
          grid.innerHTML = "";
          activeSpotlight = null;
          window.NocheDeseosDB.setActiveStageState({
            activeWishId: null,
            activeWishAuthor: null,
            queueLength: wishQueue.length
          });
          lastActivityTime = Date.now();
          processNextInQueue();
        }
      });
    }, displayDuration);
  }

  function showSpotlightCard(wish, opts = {}) {
    showSpotlightBatch([wish], opts);
  }

  function processNextInQueue() {
    if (isGrandFinaleActive || activeSpotlight || wishQueue.length === 0) return;
    const item = wishQueue.shift();
    const batch = item.wishes || (item.wish ? [item.wish] : []);
    if (batch.length === 0) {
      processNextInQueue();
      return;
    }

    lastActivityTime = Date.now();
    activeSpotlight = {
      wish: batch[0],
      wishIds: new Set(batch.map((w) => w.id)),
      isIdle: item.isIdle
    };

    sound.playChime();
    let completed = 0;
    batch.forEach((w, idx) => {
      setTimeout(() => {
        launchCometForWish(w, () => {
          if (!revelationStarted) {
            completed += 1;
            if (completed === batch.length) {
              activeSpotlight = null;
              lastActivityTime = Date.now();
              processNextInQueue();
            }
            return;
          }
          revealedWishIds.add(w.id);
          triggerLensFlareForWish(w.id);
          completed += 1;
          if (completed === batch.length) {
            showSpotlightBatch(batch, { isIdle: item.isIdle });
          }
        });
      }, idx * 240);
    });
  }

  function startIdleMonitor() {
    setInterval(() => {
      if (!revelationStarted || isGrandFinaleActive || activeSpotlight || wishQueue.length > 0) return;
      const revealedList = approvedWishes.filter((w) => revealedWishIds.has(w.id));
      if (revealedList.length === 0) return;
      if (Date.now() - lastActivityTime >= 15000) {
        const wish = revealedList[idleIndex % revealedList.length];
        idleIndex += 1;
        showSpotlightCard(wish, {
          isIdle: true,
          badgeLabel: "Constelación"
        });
      }
    }, 1000);
  }

  // --------------------------------------------------------------------------
  // 5. Termómetro de Espíritu Navideño & QR
  // --------------------------------------------------------------------------
  function updateThermometer(totalCount) {
    const threshold = Math.max(1, fireworksThreshold);
    const remainder = totalCount % threshold;
    const progress = totalCount > 0 && remainder === 0 ? 100 : Math.round((remainder / threshold) * 100);
    const nextGoal = Math.floor(totalCount / threshold) * threshold + threshold;

    if (els.wishTotalCount) els.wishTotalCount.textContent = totalCount;
    if (els.thermoBarFill) els.thermoBarFill.style.width = `${progress}%`;
    if (els.thermoPercent) els.thermoPercent.textContent = `${progress}%`;
    if (els.thermoNextText) els.thermoNextText.textContent = `Próximos fuegos: ${nextGoal} estrellas`;

    const counts = { gold: 0, purple: 0, red: 0, green: 0, cyan: 0 };
    approvedWishes.forEach((w) => {
      const key = w.color === "emerald" ? "cyan" : (counts[w.color] !== undefined ? w.color : "gold");
      counts[key] += 1;
    });
    sound.setColorCounts(counts);

    if (els.colorBreakdownBar) {
      if (totalCount === 0) {
        els.colorBreakdownBar.innerHTML = "";
      } else {
        els.colorBreakdownBar.innerHTML = Object.entries(counts)
          .filter(([, count]) => count > 0)
          .map(([key, count]) => {
            const pct = (count / totalCount) * 100;
            return `<span style="width:${pct.toFixed(1)}%;background:${COLOR_MAP[key].hex}" title="${COLOR_MAP[key].meaning}: ${count}"></span>`;
          })
          .join("");
      }
    }

    const currentMilestone = Math.floor(totalCount / threshold);
    if (initialLoadDone && totalCount > 0 && currentMilestone > lastFireworksMilestone) {
      lastFireworksMilestone = currentMilestone;
      launchFireworksSequence(9, `✦ ¡${totalCount} Deseos Iluminando la Noche! ✦`);
    } else if (!initialLoadDone) {
      lastFireworksMilestone = currentMilestone;
    }
  }

  function initQRCode() {
    if (typeof QRCode === "undefined" || !els.qrCodeBox) return;
    const mobileUrl = new URL("index.html", window.location.href).href;
    els.qrCodeBox.innerHTML = "";
    new QRCode(els.qrCodeBox, {
      text: mobileUrl,
      width: 96,
      height: 96,
      colorDark: "#060B19",
      colorLight: "#FFFFFF",
      correctLevel: QRCode.CorrectLevel.M
    });
  }

  // --------------------------------------------------------------------------
  // 6. Inicialización y Suscripciones en Tiempo Real
  // --------------------------------------------------------------------------
  async function init() {
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);
    initParticles();
    initQRCode();
    requestAnimationFrame(renderFrame);
    startIdleMonitor();

    // Auto-ocultar controles tras 5s de inactividad para pantalla LED limpia
    let hudHideTimer = null;
    function showHudTemporarily() {
      document.body.classList.remove("is-hud-hidden");
      clearTimeout(hudHideTimer);
      hudHideTimer = setTimeout(() => {
        document.body.classList.add("is-hud-hidden");
      }, 5000);
    }
    window.addEventListener("mousemove", showHudTemporarily);
    window.addEventListener("touchstart", showHudTemporarily);
    showHudTemporarily();

    if (els.audioToggleBtn) {
      els.audioToggleBtn.addEventListener("click", () => {
        const enabled = sound.toggle();
        els.audioToggleBtn.classList.toggle("is-active", enabled);
        els.audioIcon.textContent = enabled ? "🔊" : "🔇";
        els.audioLabel.textContent = enabled ? "Audio" : "Audio";
        if (enabled) sound.playChime();
      });
    }

    const { isDemoMode } = await window.NocheDeseosDB.init();
    if (els.connectionBadge && els.connectionLabel) {
      if (isDemoMode) {
        els.connectionLabel.textContent = "Modo Demo";
      } else {
        els.connectionBadge.classList.add("is-live");
        els.connectionLabel.textContent = "Conectado";
      }
    }

    // Desbloquear AudioContext en la primera interacción en la pantalla de proyección
    const unlockAudioOnce = () => {
      if (sound.enabled) sound.ensureContext();
    };
    document.addEventListener("pointerdown", unlockAudioOnce, { once: true });
    document.addEventListener("keydown", unlockAudioOnce, { once: true });

    window.NocheDeseosDB.subscribeSettings((settings) => {
      if (settings) {
        if (settings.fireworksThreshold) fireworksThreshold = settings.fireworksThreshold;
        ttsEnabled = Boolean(settings.ttsEnabled);
        if (typeof settings.audioEnabled === "boolean") {
          sound.setEnabled(settings.audioEnabled);
        }
      }
    });

    window.NocheDeseosDB.subscribeWishes((allWishes) => {
      const nextApproved = allWishes.filter((w) => w.status === "approved");

      if (!initialLoadDone) {
        approvedWishes = nextApproved;
        nextApproved.forEach((w, idx) => {
          knownApprovedIds.add(w.id);
          getOrAssignOrnamentPos(w.id, idx);
        });
        updateThermometer(approvedWishes.length);
        initialLoadDone = true;
        return;
      }

      const newlyApproved = nextApproved.filter((w) => !knownApprovedIds.has(w.id));
      approvedWishes = nextApproved;
      newlyApproved.forEach((w) => {
        knownApprovedIds.add(w.id);
        getOrAssignOrnamentPos(w.id);
        if (revelationStarted) {
          wishQueue.push({ wish: w, isIdle: false, badgeLabel: "Constelación" });
        }
      });

      updateThermometer(approvedWishes.length);
      if (revelationStarted) processNextInQueue();
    });

    function spawnFloatingReaction(emoji) {
      if (!els.floatingReactionsLayer) return;
      if (els.floatingReactionsLayer.childElementCount >= 18) return;
      const el = document.createElement("span");
      el.className = "floating-reaction";
      el.textContent = emoji;
      const leftPct = 25 + Math.random() * 50;
      el.style.left = `${leftPct}%`;
      els.floatingReactionsLayer.appendChild(el);
      gsap.fromTo(
        el,
        { y: 0, scale: 0.6, opacity: 0 },
        {
          y: -(220 + Math.random() * 140),
          x: (Math.random() - 0.5) * 90,
          scale: 1.25,
          opacity: 1,
          duration: 1.8,
          ease: "power2.out",
          onComplete: () => {
            gsap.to(el, { opacity: 0, duration: 0.4, onComplete: () => el.remove() });
          }
        }
      );
    }

    function triggerGoldenTicketSequence(wish, code) {
      launchFireworksSequence(8, `🎟 ¡ESFERA DORADA GANADORA · ${code || "ND-2026"}! ✦`);
      sound.playChime();
      showSpotlightCard(wish, {
        isIdle: false,
        badgeLabel: `🎟 Ganador Esfera Dorada · ${code || ""}`
      });
    }

    // Modo Explorar Árbol: clic/hover sobre cualquier esfera en pantalla
    els.canvas.addEventListener("mousemove", (e) => {
      const rect = els.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const hovered = lastProjectedOrbs.some(({ proj }) => Math.hypot(proj.x - mx, proj.y - my) < 16);
      els.canvas.style.cursor = hovered ? "pointer" : "default";
    });

    els.canvas.addEventListener("click", (e) => {
      const rect = els.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const hit = lastProjectedOrbs.find(({ proj }) => Math.hypot(proj.x - mx, proj.y - my) < 18);
      if (hit) {
        sound.playChime();
        showSpotlightCard(hit.wish, { isIdle: false, badgeLabel: "Estrella de la Constelación" });
      }
    });

    window.NocheDeseosDB.subscribeCommands((cmd) => {
      if (cmd.type === "fireworks") {
        launchFireworksSequence(9);
      } else if (cmd.type === "spark") {
        spawnApplauseSparks(cmd.color || "gold");
      } else if (cmd.type === "reaction") {
        spawnFloatingReaction(cmd.emoji || "♥");
      } else if (cmd.type === "snowGust") {
        snowGustBoost = 1;
        treePulseBoost = 1;
        skyFlashAlpha = 0.16;
      } else if (cmd.type === "goldenTicket" && cmd.wishId) {
        const winnerWish = approvedWishes.find((w) => w.id === cmd.wishId);
        if (winnerWish) triggerGoldenTicketSequence(winnerWish, cmd.code);
      } else if (cmd.type === "revelation") {
        isGrandFinaleActive = false;
        revelationStarted = true;
        wishQueue.length = 0;
        const unrevealed = approvedWishes.filter((w) => !revealedWishIds.has(w.id));
        const batchSize = Math.max(1, Number(cmd.batchSize) || 1);
        for (let i = 0; i < unrevealed.length; i += batchSize) {
          wishQueue.push({
            wishes: unrevealed.slice(i, i + batchSize),
            isIdle: false
          });
        }
        processNextInQueue();
      } else if (cmd.type === "grandFinale") {
        triggerGrandFinaleSequence(cmd.message);
      } else if (cmd.type === "highlight" && cmd.wishId) {
        const targetWish = approvedWishes.find((w) => w.id === cmd.wishId);
        if (targetWish) {
          revelationStarted = true;
          revealedWishIds.add(targetWish.id);
          wishQueue.unshift({ wish: targetWish, isIdle: false, badgeLabel: "Constelación" });
          processNextInQueue();
        }
      } else if (cmd.type === "reset") {
        approvedWishes = [];
        knownApprovedIds.clear();
        revealedWishIds.clear();
        revelationStarted = false;
        isGrandFinaleActive = false;
        shockwaves.length = 0;
        if (els.finaleOverlay) els.finaleOverlay.classList.add("is-hidden");
        ornamentPositions.clear();
        wishQueue.length = 0;
        clearTimeout(spotlightTimer);
        activeSpotlight = null;
        lastFireworksMilestone = 0;
        finaleSpinBoost = 0;
        if (els.spotlightCard) gsap.set(els.spotlightCard, { opacity: 0 });
        updateThermometer(0);
      }
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
