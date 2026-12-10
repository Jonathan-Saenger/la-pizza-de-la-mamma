(() => {
  const params = new URLSearchParams(window.location.search);
  const isScreenshot = params.get("screenshot") === "1";
  const forcedP = params.has("p") ? clamp(parseFloat(params.get("p")), 0, 1) : null;
  const reducedMotionParam = params.get("reducedMotion") === "1";
  const prefersReduced = reducedMotionParam || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;

  if (isScreenshot) {
    document.body.classList.add("screenshot-mode");
  }

  const loader = document.getElementById("stage-loader");
  const header = document.getElementById("site-header");
  const btnScrollTop = document.getElementById("btn-scroll-top");

  const scenes = {
    1: document.getElementById("scene-1"),
    2: document.getElementById("scene-2"),
    3: document.getElementById("scene-3"),
    4: document.getElementById("scene-4"),
    5: document.getElementById("scene-5"),
  };

  const layers = {
    s1Scene: document.getElementById("s1-scene"),
    s1Title: document.getElementById("s1-title"),
    s1Mid: document.getElementById("s1-mid"),
    s1Near: document.getElementById("s1-near"),
    s2Scene: document.getElementById("s2-scene"),
    s2Mid: document.getElementById("s2-mid"),
    s3Scene: document.getElementById("s3-scene"),
    s3Mid: document.getElementById("s3-mid"),
    s4Scene: document.getElementById("s4-scene"),
    s4Mid: document.getElementById("s4-mid"),
    s5Scene: document.getElementById("s5-scene"),
    s5Near: document.getElementById("s5-near"),
  };

  const beats = {
    2: document.getElementById("beat-2"),
    3: document.getElementById("beat-3"),
    4: document.getElementById("beat-4"),
    5: document.getElementById("beat-5"),
  };

  function clamp(v, min, max) {
    if (Number.isNaN(v)) return min;
    return Math.min(max, Math.max(min, v));
  }

  function invLerp(a, b, v) {
    if (a === b) return 0;
    return clamp((v - a) / (b - a), 0, 1);
  }

  function smoothstep(t) {
    const x = clamp(t, 0, 1);
    return x * x * (3 - 2 * x);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  // Transition windows:
  // S1 -> S2: 0.16 .. 0.22 (bottom-to-top wipe)
  // S2 -> S3: 0.37 .. 0.43 (right-to-left wipe)
  // S3 -> S4: 0.58 .. 0.64 (left-to-right wipe)
  // S4 -> S5: 0.79 .. 0.85 (bottom-to-top wipe)
  const T12 = [0.16, 0.22];
  const T23 = [0.37, 0.43];
  const T34 = [0.58, 0.64];
  const T45 = [0.79, 0.85];

  let targetP = forcedP !== null ? forcedP : 0;
  let currentP = targetP;
  let pointerX = 0;
  let pointerY = 0;
  let smoothPX = 0;
  let smoothPY = 0;

  function getScrollProgress() {
    if (forcedP !== null) return forcedP;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    return clamp(window.scrollY / maxScroll, 0, 1);
  }

  function setSceneState(sceneEl, active, clipValue) {
    if (active) {
      sceneEl.classList.add("is-active");
      sceneEl.style.clipPath = clipValue || "none";
    } else {
      sceneEl.classList.remove("is-active");
      sceneEl.style.clipPath = "none";
    }
  }

  function setBeatState(el, opacity, dy) {
    if (opacity > 0.01) {
      el.classList.add("is-visible");
      el.style.opacity = opacity.toFixed(3);
      if (el.classList.contains("beat-finale")) {
        el.style.transform = `translate3d(-50%, ${dy.toFixed(1)}px, 0)`;
      } else {
        el.style.transform = `translate3d(0, ${dy.toFixed(1)}px, 0)`;
      }
    } else {
      el.classList.remove("is-visible");
      el.style.opacity = "0";
    }
  }

  function render(p) {
    const px = prefersReduced || isCoarsePointer || isScreenshot ? 0 : smoothPX;
    const py = prefersReduced || isCoarsePointer || isScreenshot ? 0 : smoothPY;
    const motionScale = prefersReduced ? 0.15 : 1;

    // Header hidden strictly at p = 0, revealed once scrolling starts
    const showHeader = p > 0.035;
    if (showHeader) {
      header.classList.add("is-visible");
      header.removeAttribute("inert");
    } else {
      header.classList.remove("is-visible");
      header.setAttribute("inert", "");
    }

    // Strict non-overlapping wipe activations (zero pre-wipe boundary flash)
    const w12 = smoothstep(invLerp(T12[0], T12[1], p));
    const w23 = smoothstep(invLerp(T23[0], T23[1], p));
    const w34 = smoothstep(invLerp(T34[0], T34[1], p));
    const w45 = smoothstep(invLerp(T45[0], T45[1], p));

    // SCENE 1 (active until w12 completes)
    const s1Active = p < T12[1];
    setSceneState(scenes[1], s1Active, "none");
    if (s1Active) {
      const local = invLerp(0, T12[1], p);
      const s1Zoom = lerp(1.0, 1.07, local * motionScale);
      layers.s1Scene.style.transform = `translate3d(${(-px * 8).toFixed(1)}px, ${(-py * 5 - local * 18 * motionScale).toFixed(1)}px, 0) scale(${s1Zoom.toFixed(4)})`;

      // Cover title drifts upward and fades out before transition
      const titleFade = 1 - smoothstep(invLerp(0.06, 0.15, p));
      const titleY = -local * 75 * motionScale;
      layers.s1Title.style.opacity = titleFade.toFixed(3);
      layers.s1Title.style.transform = `translate3d(${(px * 6).toFixed(1)}px, ${(titleY + py * 4).toFixed(1)}px, 0)`;

      // z-mid pizza peel drifts faster downward/leftward out of frame as you scroll in
      const midX = lerp(0, -4.5, local * motionScale);
      const midY = lerp(2.2, 16, local * motionScale);
      layers.s1Mid.style.transform = `translate3d(calc(${midX.toFixed(2)}% + ${(px * 16).toFixed(1)}px), calc(${midY.toFixed(2)}% + ${(py * 10).toFixed(1)}px), 0) scale(${lerp(1.0, 1.09, local * motionScale).toFixed(4)})`;

      // z-near firewood logs anchored bottom-right drift fastest outward
      const nearX = lerp(0, 12, local * motionScale);
      const nearY = lerp(1.5, 18, local * motionScale);
      layers.s1Near.style.transform = `translate3d(calc(${nearX.toFixed(2)}% + ${(px * 24).toFixed(1)}px), calc(${nearY.toFixed(2)}% + ${(py * 14).toFixed(1)}px), 0) scale(${lerp(1.0, 1.12, local * motionScale).toFixed(4)})`;
    }

    // SCENE 2 (enters strictly when p >= T12[0], culled when p >= T23[1])
    const s2Active = p >= T12[0] && p < T23[1];
    const s2Clip = p < T12[1] ? `inset(${((1 - w12) * 100).toFixed(3)}% 0 0 0)` : "none";
    setSceneState(scenes[2], s2Active, s2Clip);
    if (s2Active) {
      const local = invLerp(T12[0], T23[1], p);
      layers.s2Scene.style.transform = `translate3d(${(-px * 8 + lerp(1.2, -1.6, local * motionScale)).toFixed(2)}%, ${(-py * 5).toFixed(1)}px, 0) scale(${lerp(1.02, 1.08, local * motionScale).toFixed(4)})`;
      layers.s2Mid.style.transform = `translate3d(calc(${lerp(-1.5, -9, local * motionScale).toFixed(2)}% + ${(px * 18).toFixed(1)}px), calc(${lerp(3, 12, local * motionScale).toFixed(2)}% + ${(py * 10).toFixed(1)}px), 0) scale(${lerp(1.0, 1.07, local * motionScale).toFixed(4)})`;
    }

    // Beat 2 copy
    const b2In = smoothstep(invLerp(0.20, 0.24, p));
    const b2Out = 1 - smoothstep(invLerp(0.34, 0.38, p));
    setBeatState(beats[2], b2In * b2Out, lerp(18, 0, b2In) - lerp(0, 14, 1 - b2Out));

    // SCENE 3 (enters strictly when p >= T23[0], culled when p >= T34[1])
    const s3Active = p >= T23[0] && p < T34[1];
    const s3Clip = p < T23[1] ? `inset(0 0 0 ${((1 - w23) * 100).toFixed(3)}%)` : "none";
    setSceneState(scenes[3], s3Active, s3Clip);
    if (s3Active) {
      const local = invLerp(T23[0], T34[1], p);
      layers.s3Scene.style.transform = `translate3d(${(-px * 8 + lerp(-1.2, 1.5, local * motionScale)).toFixed(2)}%, ${(-py * 5).toFixed(1)}px, 0) scale(${lerp(1.02, 1.08, local * motionScale).toFixed(4)})`;
      layers.s3Mid.style.transform = `translate3d(calc(${lerp(1.5, 9.5, local * motionScale).toFixed(2)}% + ${(px * 18).toFixed(1)}px), calc(${lerp(3, 12, local * motionScale).toFixed(2)}% + ${(py * 10).toFixed(1)}px), 0) scale(${lerp(1.0, 1.08, local * motionScale).toFixed(4)})`;
    }

    // Beat 3 copy
    const b3In = smoothstep(invLerp(0.41, 0.45, p));
    const b3Out = 1 - smoothstep(invLerp(0.55, 0.59, p));
    setBeatState(beats[3], b3In * b3Out, lerp(18, 0, b3In) - lerp(0, 14, 1 - b3Out));

    // SCENE 4 (enters strictly when p >= T34[0], culled when p >= T45[1])
    const s4Active = p >= T34[0] && p < T45[1];
    const s4Clip = p < T34[1] ? `inset(0 ${((1 - w34) * 100).toFixed(3)}% 0 0)` : "none";
    setSceneState(scenes[4], s4Active, s4Clip);
    if (s4Active) {
      const local = invLerp(T34[0], T45[1], p);
      layers.s4Scene.style.transform = `translate3d(${(-px * 8 + lerp(1.0, -1.5, local * motionScale)).toFixed(2)}%, ${(-py * 5).toFixed(1)}px, 0) scale(${lerp(1.01, 1.09, local * motionScale).toFixed(4)})`;
      layers.s4Mid.style.transform = `translate3d(calc(${lerp(-1, -10, local * motionScale).toFixed(2)}% + ${(px * 18).toFixed(1)}px), calc(${lerp(2.5, 11, local * motionScale).toFixed(2)}% + ${(py * 10).toFixed(1)}px), 0) scale(${lerp(1.0, 1.09, local * motionScale).toFixed(4)})`;
    }

    // Beat 4 copy
    const b4In = smoothstep(invLerp(0.62, 0.66, p));
    const b4Out = 1 - smoothstep(invLerp(0.76, 0.80, p));
    setBeatState(beats[4], b4In * b4Out, lerp(18, 0, b4In) - lerp(0, 14, 1 - b4Out));

    // SCENE 5 FINALE (enters strictly when p >= T45[0])
    const s5Active = p >= T45[0];
    const s5Clip = p < T45[1] ? `inset(${((1 - w45) * 100).toFixed(3)}% 0 0 0)` : "none";
    setSceneState(scenes[5], s5Active, s5Clip);
    if (s5Active) {
      const local = invLerp(T45[0], 1, p);
      layers.s5Scene.style.transform = `translate3d(${(-px * 7).toFixed(1)}px, ${(-py * 4 + lerp(1.5, 0, local * motionScale)).toFixed(2)}%, 0) scale(${lerp(1.05, 1.0, local * motionScale).toFixed(4)})`;
      layers.s5Near.style.transform = `translate3d(calc(${lerp(6, 1.2, local * motionScale).toFixed(2)}% + ${(px * 20).toFixed(1)}px), calc(${lerp(8, 2.2, local * motionScale).toFixed(2)}% + ${(py * 12).toFixed(1)}px), 0) scale(${lerp(1.08, 1.0, local * motionScale).toFixed(4)})`;
    }

    // Beat 5 Finale copy
    const b5In = smoothstep(invLerp(0.84, 0.89, p));
    setBeatState(beats[5], b5In, lerp(20, 0, b5In));
  }

  function tick() {
    if (!isScreenshot) {
      targetP = getScrollProgress();
      const ease = prefersReduced ? 1 : 0.14;
      currentP += (targetP - currentP) * ease;
      if (Math.abs(targetP - currentP) < 0.0001) currentP = targetP;

      smoothPX += (pointerX - smoothPX) * 0.08;
      smoothPY += (pointerY - smoothPY) * 0.08;
      render(currentP);
      requestAnimationFrame(tick);
    }
  }

  if (!isCoarsePointer && !prefersReduced && !isScreenshot) {
    window.addEventListener("pointermove", (e) => {
      pointerX = (e.clientX / window.innerWidth - 0.5) * 2;
      pointerY = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });
  }

  btnScrollTop.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: prefersReduced ? "auto" : "smooth" });
  });

  // Modals wiring
  function openModal(id) {
    const dlg = document.getElementById(id);
    if (dlg && typeof dlg.showModal === "function") {
      dlg.showModal();
    }
  }

  document.querySelectorAll("[data-open-modal]").forEach((btn) => {
    btn.addEventListener("click", () => openModal(btn.dataset.openModal));
  });

  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => btn.closest("dialog")?.close());
  });

  document.querySelectorAll("dialog.sheet-dialog").forEach((dlg) => {
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg) dlg.close();
    });
  });

  const menuToReserve = document.getElementById("menu-to-reserve");
  if (menuToReserve) {
    menuToReserve.addEventListener("click", () => {
      document.getElementById("modal-menu")?.close();
      openModal("modal-reserve");
    });
  }

  // Reserve / Takeaway toggle & live total
  let currentMode = "table";
  const panelTable = document.getElementById("panel-table");
  const panelTakeaway = document.getElementById("panel-takeaway");
  const submitBtn = document.getElementById("btn-submit-reserve");
  const feedback = document.getElementById("form-feedback");
  const totalEl = document.getElementById("order-total");

  const dateInput = document.getElementById("res-date");
  if (dateInput && !dateInput.value) {
    const d = new Date();
    dateInput.value = d.toISOString().slice(0, 10);
  }

  function updateOrderTotal() {
    let sum = 0;
    document.querySelectorAll("#order-items .order-row").forEach((row) => {
      const price = parseFloat(row.dataset.price || "0");
      const qty = parseInt(row.querySelector(".qty-val")?.textContent || "0", 10);
      sum += price * qty;
    });
    if (totalEl) {
      totalEl.textContent = `${sum.toFixed(2).replace(".", ",")} €`;
    }
    return sum;
  }

  document.querySelectorAll(".mode-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      currentMode = tab.dataset.mode;
      document.querySelectorAll(".mode-tab").forEach((t) => {
        const active = t === tab;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-selected", active ? "true" : "false");
      });
      panelTable.classList.toggle("is-hidden", currentMode !== "table");
      panelTakeaway.classList.toggle("is-hidden", currentMode !== "takeaway");
      submitBtn.textContent = currentMode === "table" ? "Confirmer la réservation" : "Valider la commande";
      feedback.textContent = "";
    });
  });

  document.querySelectorAll("#order-items .qty-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const row = btn.closest(".order-row");
      const out = row.querySelector(".qty-val");
      const delta = parseInt(btn.dataset.delta, 10);
      const next = Math.max(0, Math.min(10, parseInt(out.textContent, 10) + delta));
      out.textContent = String(next);
      updateOrderTotal();
    });
  });

  const reserveForm = document.getElementById("reserve-form");
  if (reserveForm) {
    reserveForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("res-name").value.trim();
      const phone = document.getElementById("res-phone").value.trim();
      if (!name || !phone) {
        feedback.style.color = "#f2b8a2";
        feedback.textContent = "Merci d'indiquer votre nom et votre numéro de téléphone.";
        return;
      }
      feedback.style.color = "#b7e1a1";
      if (currentMode === "table") {
        const guests = document.getElementById("res-guests").value;
        const service = document.getElementById("res-service").value;
        feedback.textContent = `Merci ${name} ! Votre table pour ${guests} personnes (${service}) est pré-réservée. Confirmation par SMS au ${phone}.`;
      } else {
        const sum = updateOrderTotal();
        if (sum <= 0) {
          feedback.style.color = "#f2b8a2";
          feedback.textContent = "Ajoutez au moins une pizza ou un dessert à votre commande.";
          return;
        }
        const pickup = document.getElementById("res-pickup").value;
        feedback.textContent = `Merci ${name} ! Commande enregistrée (${sum.toFixed(2).replace(".", ",")} €), retrait prévu : ${pickup}.`;
      }
    });
  }

  // Boot loader strictly gated on Beat-0 images (load + error + timeout)
  const beat0Imgs = [layers.s1Scene, layers.s1Mid, layers.s1Near];
  function waitImg(img) {
    if (img.complete && img.naturalWidth > 0) return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => resolve();
      img.addEventListener("load", done, { once: true });
      img.addEventListener("error", done, { once: true });
      setTimeout(done, 4000);
    });
  }

  function warmDecodeRemaining() {
    const rest = [
      layers.s2Scene, layers.s2Mid,
      layers.s3Scene, layers.s3Mid,
      layers.s4Scene, layers.s4Mid,
      layers.s5Scene, layers.s5Near,
    ];
    rest.forEach((img) => {
      if (img && typeof img.decode === "function") {
        img.decode().catch(() => {});
      }
    });
  }

  if (isScreenshot) {
    render(currentP);
    const allImgs = Array.from(document.querySelectorAll("img.layer"));
    Promise.all([
      ...allImgs.map(waitImg),
      document.fonts ? document.fonts.ready.catch(() => {}) : Promise.resolve(),
    ]).then(() => {
      render(currentP);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          document.body.id = "screenshot-ready";
        });
      });
    });
  } else {
    render(currentP);
    Promise.all(beat0Imgs.map(waitImg)).then(() => {
      loader.classList.add("is-ready");
      warmDecodeRemaining();
      requestAnimationFrame(tick);
    });
  }
})();
