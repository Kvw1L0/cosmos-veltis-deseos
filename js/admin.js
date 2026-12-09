/**
 * ============================================================================
 * Noche de Deseos — Panel de Moderación y Control Remoto (admin.html)
 * ============================================================================
 */

(function () {
  "use strict";

  const SAMPLE_WISHES = [
    { author: "Equipo Faena", message: "En 2027 seguiremos tejiendo vínculos reales y creciendo juntos. ¡Lo que hacemos importa!", color: "gold", symbol: "✦" },
    { author: "Operaciones Veltis", message: "Gracias por cada jornada compartida. Que el próximo año nos encuentre más unidos.", color: "red", symbol: "♥" },
    { author: "Sofía & Lucas", message: "Volver al origen es recordar que cada persona es un hilo de oro en esta historia.", color: "cyan", symbol: "✦" },
    { author: "Área de Personas", message: "Brindemos por un 2027 lleno de salud, propósito y grandes metas cumplidas.", color: "purple", symbol: "🥂" },
    { author: "Ingeniería & Futuro", message: "Cada estrella que sumamos hoy ilumina el camino que construiremos juntos.", color: "green", symbol: "✦" }
  ];

  const STATUS_LABELS = {
    pending: "Pendiente",
    approved: "Aprobado",
    rejected: "Rechazado"
  };

  const els = {
    connectionBadge: document.getElementById("connectionBadge"),
    connectionLabel: document.getElementById("connectionLabel"),
    cocktailSealedToggle: document.getElementById("cocktailSealedToggle"),
    cocktailLabel: document.getElementById("cocktailLabel"),
    audioEnabledToggle: document.getElementById("audioEnabledToggle"),
    audioLabel: document.getElementById("audioLabel"),
    ttsToggle: document.getElementById("ttsToggle"),
    ttsLabel: document.getElementById("ttsLabel"),
    moderationModeToggle: document.getElementById("moderationModeToggle"),
    modeLabel: document.getElementById("modeLabel"),
    metricTotal: document.getElementById("metricTotal"),
    metricPending: document.getElementById("metricPending"),
    metricApproved: document.getElementById("metricApproved"),
    metricRejected: document.getElementById("metricRejected"),
    sendTestBtn: document.getElementById("sendTestBtn"),
    simulate100Btn: document.getElementById("simulate100Btn"),
    fireworksBtn: document.getElementById("fireworksBtn"),
    goldenTicketBtn: document.getElementById("goldenTicketBtn"),
    revelationBtn: document.getElementById("revelationBtn"),
    revelationBatchBtn: document.getElementById("revelationBatchBtn"),
    revelationBatch5Btn: document.getElementById("revelationBatch5Btn"),
    revelationBatch10Btn: document.getElementById("revelationBatch10Btn"),
    grandFinaleBtn: document.getElementById("grandFinaleBtn"),
    exportCsvBtn: document.getElementById("exportCsvBtn"),
    resetTreeBtn: document.getElementById("resetTreeBtn"),
    filterTabs: document.getElementById("filterTabs"),
    wishesList: document.getElementById("wishesList")
  };

  let allWishes = [];
  let activeFilter = "all";
  let sampleIdx = 0;

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  function formatTime(ts) {
    if (!ts) return "";
    return new Date(ts).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  }

  function updateMetrics(wishes) {
    const pending = wishes.filter((w) => w.status === "pending").length;
    const approved = wishes.filter((w) => w.status === "approved").length;
    const rejected = wishes.filter((w) => w.status === "rejected").length;

    els.metricTotal.textContent = wishes.length;
    els.metricPending.textContent = pending;
    els.metricApproved.textContent = approved;
    els.metricRejected.textContent = rejected;
  }

  function renderWishes() {
    let list = [...allWishes];
    if (activeFilter !== "all") {
      list = list.filter((w) => w.status === activeFilter);
    }

    list.sort((a, b) => {
      if (a.status === "pending" && b.status !== "pending") return -1;
      if (b.status === "pending" && a.status !== "pending") return 1;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });

    if (list.length === 0) {
      els.wishesList.innerHTML = `<div class="wish-empty">No hay deseos en esta vista.</div>`;
      return;
    }

    const MAX_RENDER = 120;
    const visibleList = list.slice(0, MAX_RENDER);
    const extraCount = list.length - visibleList.length;

    els.wishesList.innerHTML =
      visibleList
        .map((wish) => {
        const status = wish.status || "pending";
        const canApprove = status !== "approved";
        const canReject = status !== "rejected";
        const canHighlight = status === "approved";

        return `
          <article class="wish-row status-${status}" data-id="${escapeHtml(wish.id)}">
            <div class="wish-row-main">
              <div class="wish-meta">
                <span class="wish-orb-dot ${escapeHtml(wish.color || "gold")}"></span>
                <span class="wish-author">${escapeHtml(wish.author)}</span>
                <span class="status-pill ${status}">${STATUS_LABELS[status] || status}</span>
                ${wish.flagged ? `<span class="flagged-pill">⚠ Filtro</span>` : ""}
                <span class="wish-time">${formatTime(wish.createdAt)}</span>
              </div>
              <p class="wish-text">${escapeHtml(wish.message)}</p>
            </div>
            <div class="wish-actions">
              <button type="button" class="btn btn-ghost" data-action="edit">✎ Editar</button>
              ${canApprove ? `<button type="button" class="btn btn-emerald" data-action="approve">✓ Aprobar</button>` : ""}
              ${canReject ? `<button type="button" class="btn btn-danger" data-action="reject">✕ Rechazar</button>` : ""}
              ${canHighlight ? `<button type="button" class="btn btn-gold" data-action="highlight">★ Destacar ahora</button>` : ""}
            </div>
          </article>
        `;
      })
        .join("") +
      (extraCount > 0 ? `<div class="wish-empty">Mostrando los ${MAX_RENDER} deseos más recientes/pendientes (${extraCount} anteriores ocultos para mantener fluidez).</div>` : "");
  }

  async function init() {
    const { isDemoMode } = await window.NocheDeseosDB.init();
    if (isDemoMode) {
      els.connectionLabel.textContent = "Modo Demo";
    } else {
      els.connectionBadge.classList.add("is-live");
      els.connectionLabel.textContent = "Conectado";
    }

    window.NocheDeseosDB.subscribeSettings((settings) => {
      const isManual = settings.moderationMode === "manual";
      els.moderationModeToggle.checked = isManual;
      els.modeLabel.textContent = isManual ? "Moderación Manual" : "Automático";

      if (els.audioEnabledToggle && els.audioLabel) {
        const audioOn = Boolean(settings.audioEnabled);
        els.audioEnabledToggle.checked = audioOn;
        els.audioLabel.textContent = audioOn ? "On" : "Off";
      }

      const ttsOn = Boolean(settings.ttsEnabled);
      els.ttsToggle.checked = ttsOn;
      els.ttsLabel.textContent = ttsOn ? "On" : "Off";

      if (els.cocktailSealedToggle && els.cocktailLabel) {
        const sealedOn = Boolean(settings.cocktailSealed);
        els.cocktailSealedToggle.checked = sealedOn;
        els.cocktailLabel.textContent = sealedOn ? "On" : "Off";
      }
    });

    window.NocheDeseosDB.subscribeWishes((wishes) => {
      allWishes = wishes;
      updateMetrics(wishes);
      renderWishes();
    });

    // Switch de Cóctel Sellado (si existe)
    if (els.cocktailSealedToggle) {
      els.cocktailSealedToggle.addEventListener("change", async (e) => {
        await window.NocheDeseosDB.setCocktailSealed(e.target.checked);
      });
    }

    // Switch de Audio Escenario
    if (els.audioEnabledToggle) {
      els.audioEnabledToggle.addEventListener("change", async (e) => {
        await window.NocheDeseosDB.setAudioEnabled(e.target.checked);
      });
    }

    // Switch de Voz (TTS)
    els.ttsToggle.addEventListener("change", async (e) => {
      await window.NocheDeseosDB.setTtsEnabled(e.target.checked);
    });

    // Switch de Modo (Automático vs Manual)
    els.moderationModeToggle.addEventListener("change", async (e) => {
      const mode = e.target.checked ? "manual" : "auto";
      await window.NocheDeseosDB.setModerationMode(mode);
    });

    // Filtros
    els.filterTabs.addEventListener("click", (e) => {
      const tab = e.target.closest(".filter-tab");
      if (!tab) return;
      els.filterTabs.querySelectorAll(".filter-tab").forEach((t) => t.classList.remove("is-active"));
      tab.classList.add("is-active");
      activeFilter = tab.dataset.filter || "all";
      renderWishes();
    });

    // Acciones por deseo
    els.wishesList.addEventListener("click", async (e) => {
      const btn = e.target.closest("button[data-action]");
      if (!btn) return;
      const row = btn.closest(".wish-row");
      const id = row?.dataset.id;
      if (!id) return;

      const action = btn.dataset.action;
      if (action === "approve") {
        await window.NocheDeseosDB.updateWishStatus(id, "approved");
      } else if (action === "reject") {
        await window.NocheDeseosDB.updateWishStatus(id, "rejected");
      } else if (action === "highlight") {
        await window.NocheDeseosDB.triggerHighlight(id);
      } else if (action === "edit") {
        const wish = allWishes.find((w) => w.id === id);
        if (!wish) return;
        const updated = await window.NDModal.editWish(wish);
        if (updated) {
          await window.NocheDeseosDB.updateWishContent(id, updated);
        }
      }
    });

    // Control de Escenario: Mensaje de Prueba
    els.sendTestBtn.addEventListener("click", async () => {
      const sample = SAMPLE_WISHES[sampleIdx % SAMPLE_WISHES.length];
      sampleIdx += 1;
      await window.NocheDeseosDB.addWish(sample);
    });

    // Stress Test: Simular 100 deseos
    if (els.simulate100Btn) {
      els.simulate100Btn.addEventListener("click", async () => {
        els.simulate100Btn.disabled = true;
        const originalText = els.simulate100Btn.textContent;
        els.simulate100Btn.textContent = "⏳ Generando 100...";
        const colors = ["gold", "purple", "red", "green", "cyan", "emerald"];
        const firstNames = [
          "Camila", "Matías", "Sofía", "Lucas", "Valentina", "Sebastián", "Martina", "Diego",
          "Francisca", "Joaquín", "Antonia", "Nicolás", "Constanza", "Tomás", "Isidora", "Benjamín"
        ];
        try {
          const items = Array.from({ length: 100 }, (_, i) => {
            const base = SAMPLE_WISHES[i % SAMPLE_WISHES.length];
            const name = firstNames[i % firstNames.length];
            return {
              author: `${name} #${i + 1}`,
              message: base.message,
              color: colors[i % colors.length]
            };
          });
          for (let i = 0; i < items.length; i += 20) {
            await Promise.all(items.slice(i, i + 20).map((item) => window.NocheDeseosDB.addWish(item)));
          }
          window.NDModal.alert("Se cargaron 100 deseos de prueba correctamente.", {
            title: "Stress Test Listo",
            icon: "⚡",
            variant: "success"
          });
        } finally {
          els.simulate100Btn.disabled = false;
          els.simulate100Btn.textContent = originalText;
        }
      });
    }

    // Control de Escenario: Fuegos Artificiales
    els.fireworksBtn.addEventListener("click", async () => {
      await window.NocheDeseosDB.triggerFireworks();
    });

    // Sorteo Esfera Dorada (Golden Ticket)
    els.goldenTicketBtn.addEventListener("click", async () => {
      const approved = allWishes.filter((w) => w.status === "approved");
      if (approved.length === 0) {
        window.NDModal.alert("Aún no hay deseos aprobados para realizar el sorteo.", {
          title: "Sin participantes",
          icon: "🎟"
        });
        return;
      }
      const winner = approved[Math.floor(Math.random() * approved.length)];
      const code = "ND-" + Math.floor(1000 + Math.random() * 9000);
      await window.NocheDeseosDB.triggerGoldenTicket(winner.id, code);
      window.NDModal.alert(
        `Ganador: ${winner.author}\nCódigo: ${code}\n"${winner.message}"`,
        {
          title: "¡Esfera Dorada Sorteada!",
          icon: "🎟",
          variant: "success"
        }
      );
    });

    // Iniciar Revelación (1 a 1 o de a 3)
    async function startRevelation(batchSize) {
      const approvedCount = allWishes.filter((w) => w.status === "approved").length;
      if (approvedCount === 0) {
        window.NDModal.alert("No hay estrellas aprobadas para revelar.", { title: "Sin estrellas", icon: "✨" });
        return;
      }
      await window.NocheDeseosDB.triggerRevelation(batchSize);
      window.NDModal.alert(
        batchSize > 1
          ? `Se desbloquearon ${approvedCount} estrellas para proyectarse en grupos de ${batchSize}.`
          : `Se desbloquearon ${approvedCount} estrellas para proyectarse una a una.`,
        { title: "¡Revelación Iniciada!", icon: "✨", variant: "success" }
      );
    }

    els.revelationBtn.addEventListener("click", () => startRevelation(1));
    if (els.revelationBatchBtn) {
      els.revelationBatchBtn.addEventListener("click", () => startRevelation(3));
    }
    if (els.revelationBatch5Btn) {
      els.revelationBatch5Btn.addEventListener("click", () => startRevelation(5));
    }
    if (els.revelationBatch10Btn) {
      els.revelationBatch10Btn.addEventListener("click", () => startRevelation(10));
    }

    // Control de Escenario: Gran Final
    els.grandFinaleBtn.addEventListener("click", async () => {
      const msg = await window.NDModal.promptInput(
        "Se lanzarán 10 segundos de fuegos artificiales continuos, giro dorado de la constelación y el mensaje de cierre:",
        {
          title: "Disparar Gran Final",
          icon: "🌟",
          defaultValue: "¡Constelación de Deseos!",
          placeholder: "Mensaje de cierre...",
          confirmText: "¡Lanzar Gran Final!",
          cancelText: "Cancelar"
        }
      );
      if (msg !== null) {
        await window.NocheDeseosDB.triggerGrandFinale(msg.trim() || "¡Constelación de Deseos!");
      }
    });

    // Exportar Cápsula del Tiempo 2027 (CSV UTF-8 con BOM)
    els.exportCsvBtn.addEventListener("click", () => {
      if (allWishes.length === 0) {
        window.NDModal.alert("Aún no hay mensajes para exportar.", { title: "Cápsula vacía", icon: "📥" });
        return;
      }
      const MEANINGS = {
        gold: "Amarillo (Propósito)",
        purple: "Morado (Inspiración)",
        red: "Rojo (Pasión)",
        green: "Verde (Cuidado)",
        cyan: "Calipso (Innovación)",
        emerald: "Calipso (Innovación)"
      };
      const csvEscape = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const header = ["Fecha", "Autor", "Color y Propósito", "Símbolo", "Mensaje", "Estado"];
      const rows = allWishes.map((w) => [
        w.createdAt ? new Date(w.createdAt).toLocaleString("es-CL") : "",
        w.author,
        MEANINGS[w.color] || w.color,
        w.symbol || "✦",
        w.message,
        STATUS_LABELS[w.status] || w.status
      ]);
      const csvContent = "\uFEFF" + [header, ...rows].map((r) => r.map(csvEscape).join(",")).join("\r\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "constelacion-de-deseos.csv";
      link.click();
      URL.revokeObjectURL(url);
    });

    // Control de Escenario: Limpiar Pantalla / Reiniciar Constelación
    els.resetTreeBtn.addEventListener("click", async () => {
      const confirmed = await window.NDModal.confirm(
        "Se eliminarán todos los mensajes acumulados y se reiniciará la constelación en la pantalla gigante. Esta acción no se puede deshacer.",
        {
          title: "¿Reiniciar Constelación?",
          icon: "⚠",
          variant: "danger",
          confirmText: "Sí, reiniciar",
          cancelText: "Cancelar",
          confirmClass: "btn-danger"
        }
      );
      if (confirmed) {
        await window.NocheDeseosDB.resetAll();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
