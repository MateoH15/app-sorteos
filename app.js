(() => {
  const makeAvatarSvg = (bg, letter) =>
    `data:image/svg+xml;utf8,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" rx="60" fill="${bg}"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#fff" font-family="sans-serif" font-size="52" font-weight="700">${letter}</text></svg>`,
    )}`;

  const SAMPLE_CSV = `username,comment,avatar,date
@sofia.mendez,"Participo! @lucas.gomez @camila_r","${makeAvatarSvg("#dd2a7b", "S")}",2026-12-10 14:22
@martindev,"Quiero ganar! @ana.perez @juan_c #participo","${makeAvatarSvg("#8134af", "M")}",2026-12-10 14:25
@sofia.mendez,"Dejo otro comentario por las dudas @lucas.gomez","${makeAvatarSvg("#dd2a7b", "S")}",2026-12-10 14:27
@valentina.ok,"Ojalá tenga suerte @mili.s @rodrigo.f #participo","${makeAvatarSvg("#f58529", "V")}",2026-12-10 14:30
@mateo_99,"Vamos!! @nacho.v","${makeAvatarSvg("#515bd4", "M")}",2026-12-10 14:33
@camila_r,"Me encanta el premio @sofia.mendez @valen.k #participo","${makeAvatarSvg("#e1306c", "C")}",2026-12-10 14:40
@nico.fotografia,"Participando desde Córdoba @luli.m @tomas.b","${makeAvatarSvg("#405de6", "N")}",2026-12-10 14:44
@julieta.paz,"Suerte para todos!","${makeAvatarSvg("#c13584", "J")}",2026-12-10 14:50
@federico.l,"Quiero!! @mati.g @pau.s #participo","${makeAvatarSvg("#833ab4", "F")}",2026-12-10 15:01
@carla.fitness,"Anotada @agus.r @fer.m","${makeAvatarSvg("#fd1d1d", "C")}",2026-12-10 15:10`;

  const state = {
    headers: [],
    rows: [],
    validEntries: [],
    winners: [],
    isDrawing: false,
  };

  const $ = (id) => document.getElementById(id);

  const els = {
    tabConfig: $("tab-config"),
    tabDraw: $("tab-draw"),
    tabsTrack: $("tabs-track"),
    panelConfig: $("panel-config"),
    stepUpload: $("step-upload"),
    stepConfig: $("step-config"),
    stepResult: $("step-result"),
    btnReset: $("btn-reset"),
    dropZone: $("drop-zone"),
    csvInput: $("csv-input"),
    btnDemo: $("btn-demo"),
    uploadError: $("upload-error"),
    fileName: $("file-name"),
    fileStats: $("file-stats"),
    btnChangeFile: $("btn-change-file"),
    colUser: $("col-user"),
    colComment: $("col-comment"),
    colAvatar: $("col-avatar"),
    optUnique: $("opt-unique"),
    optMentions: $("opt-mentions"),
    optWinnersCount: $("opt-winners-count"),
    optKeyword: $("opt-keyword"),
    optExclude: $("opt-exclude"),
    validCount: $("valid-count"),
    btnToggleList: $("btn-toggle-list"),
    participantsDrawer: $("participants-drawer"),
    searchParticipant: $("search-participant"),
    participantsList: $("participants-list"),
    btnGoDraw: $("btn-go-draw"),
    drawReadyBox: $("draw-ready-box"),
    readySubtitle: $("ready-subtitle"),
    btnDraw: $("btn-draw"),
    rouletteCard: $("roulette-card"),
    rouletteStatus: $("roulette-status"),
    rouletteAvatar: $("roulette-avatar"),
    rouletteUser: $("roulette-user"),
    rouletteComment: $("roulette-comment"),
    winnersContainer: $("winners-container"),
    resultActions: $("result-actions"),
    btnDrawAlternate: $("btn-draw-alternate"),
    btnCopy: $("btn-copy"),
    btnBackConfig: $("btn-back-config"),
    confettiCanvas: $("confetti-canvas"),
  };

  // ==========================================
  // CSV / TSV PARSER
  // ==========================================

  function detectDelimiter(text) {
    const firstLine = text.split(/\r?\n/)[0] || "";
    const commas = (firstLine.match(/,/g) || []).length;
    const semis = (firstLine.match(/;/g) || []).length;

    return semis > commas ? ";" : ",";
  }

  function parseCSV(rawText, forcedDelimiter = null) {
    const text = rawText.replace(/^\uFEFF/, "").trim();

    if (!text) return [];

    const delimiter = forcedDelimiter || detectDelimiter(text);

    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      const next = text[i + 1];

      if (inQuotes) {
        if (char === '"' && next === '"') {
          field += '"';
          i++;
        } else if (char === '"') {
          inQuotes = false;
        } else {
          field += char;
        }
      } else {
        if (char === '"') {
          inQuotes = true;
        } else if (char === delimiter) {
          row.push(field.trim());
          field = "";
        } else if (char === "\r" && next === "\n") {
          row.push(field.trim());
          rows.push(row);
          row = [];
          field = "";
          i++;
        } else if (char === "\n" || char === "\r") {
          row.push(field.trim());
          rows.push(row);
          row = [];
          field = "";
        } else {
          field += char;
        }
      }
    }

    if (field.length > 0 || row.length > 0) {
      row.push(field.trim());
      rows.push(row);
    }

    return rows.filter((r) => r.some((cell) => cell !== ""));
  }

  // ==========================================
  // DETECCIÓN DE COLUMNAS
  // ==========================================

  function detectColumn(headers, candidates, fallback = 0) {
    const lower = headers.map((h) => h.toLowerCase());

    for (const candidate of candidates) {
      const idx = lower.findIndex((h) => h.includes(candidate));

      if (idx !== -1) return idx;
    }

    return fallback;
  }

  function normalizeUser(raw) {
    const cleaned = (raw || "").trim().replace(/^@+/, "");

    return cleaned ? `@${cleaned}` : "";
  }

  function countMentions(text) {
    const matches = (text || "").match(/@[a-zA-Z0-9._]+/g);

    return matches ? matches.length : 0;
  }

  // ==========================================
  // ALEATORIEDAD
  // ==========================================

  function secureRandomIndex(max) {
    const array = new Uint32Array(1);
    const limit = Math.floor(0xffffffff / max) * max;

    let rand;

    do {
      crypto.getRandomValues(array);
      rand = array[0];
    } while (rand >= limit);

    return rand % max;
  }

  // ==========================================
  // CARGA Y PROCESAMIENTO DE ARCHIVOS
  // ==========================================

  function loadCSVContent(text, fileName, forcedDelimiter = null) {
    const parsed = parseCSV(text, forcedDelimiter);

    loadParsedRows(parsed, fileName);
  }

  function loadParsedRows(parsed, fileName) {
    els.uploadError.hidden = true;

    const cleanRows = parsed
      .filter(
        (row) =>
          Array.isArray(row) &&
          row.some((cell) => String(cell ?? "").trim() !== ""),
      )
      .map((row) => row.map((cell) => String(cell ?? "").trim()));

    if (cleanRows.length < 2) {
      throw new Error(
        "El archivo no contiene suficientes filas. Se necesita una fila de encabezados y al menos un participante.",
      );
    }

    state.headers = cleanRows[0].map(
      (header, i) => header || `Columna ${i + 1}`,
    );

    state.rows = cleanRows.slice(1);
    state.winners = [];

    els.fileName.textContent = fileName;
    els.fileStats.textContent = `${state.rows.length} registros cargados`;

    populateColumnSelectors();
    applyFilters();

    els.stepUpload.hidden = true;
    els.stepConfig.hidden = false;
    els.btnReset.hidden = false;

    switchTab("config");
  }

  // ==========================================
  // LECTOR DE EXCEL
  // Requiere SheetJS en el HTML
  // ==========================================

  function parseExcelFile(arrayBuffer) {
    if (typeof XLSX === "undefined") {
      throw new Error(
        "No se encontró la biblioteca XLSX. Agregá el script de SheetJS en tu HTML antes de app.js.",
      );
    }

    const workbook = XLSX.read(arrayBuffer, {
      type: "array",
      cellDates: true,
    });

    if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
      throw new Error("El archivo de Excel no contiene hojas para importar.");
    }

    // Se importa la primera hoja del libro.
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];

    return XLSX.utils.sheet_to_json(firstSheet, {
      header: 1,
      defval: "",
      raw: false,
      blankrows: false,
    });
  }

  // ==========================================
  // SELECTORES DE COLUMNAS
  // ==========================================

  function populateColumnSelectors() {
    els.colUser.innerHTML = "";
    els.colComment.innerHTML = "";
    els.colAvatar.innerHTML = "";

    els.colAvatar.add(new Option("(Ninguna)", ""));

    state.headers.forEach((header, idx) => {
      els.colUser.add(new Option(header, idx));
      els.colComment.add(new Option(header, idx));
      els.colAvatar.add(new Option(header, idx));
    });

    const userIdx = detectColumn(state.headers, [
      "username",
      "usuario",
      "user",
      "author",
      "handle",
      "nombre",
      "cuenta",
    ]);

    let commentIdx = detectColumn(state.headers, [
      "comment",
      "comentario",
      "text",
      "texto",
      "mensaje",
      "body",
    ]);

    const avatarIdx = detectColumn(
      state.headers,
      [
        "avatar",
        "profile_pic",
        "profile_picture",
        "picture",
        "photo",
        "foto",
        "imagen",
        "image",
        "pic",
      ],
      -1,
    );

    if (commentIdx === userIdx && state.headers.length > 1) {
      commentIdx = userIdx === 0 ? 1 : 0;
    }

    els.colUser.value = String(userIdx);
    els.colComment.value = String(commentIdx);
    els.colAvatar.value = avatarIdx >= 0 ? String(avatarIdx) : "";
  }

  function sanitizeAvatarUrl(raw) {
    const url = (raw || "").trim();

    if (/^(https?:\/\/|data:image\/)/i.test(url)) {
      return url;
    }

    return "";
  }

  // ==========================================
  // FILTROS DE PARTICIPANTES
  // ==========================================

  function applyFilters() {
    const userCol = Number(els.colUser.value);
    const commentCol = Number(els.colComment.value);

    const avatarCol =
      els.colAvatar.value === "" ? -1 : Number(els.colAvatar.value);

    const uniqueOnly = els.optUnique.checked;
    const minMentions = Number(els.optMentions.value);

    const keyword = els.optKeyword.value.trim().toLowerCase();

    const excluded = new Set(
      els.optExclude.value
        .split(",")
        .map((s) => normalizeUser(s).toLowerCase())
        .filter(Boolean),
    );

    const filtered = [];
    const seenUsers = new Set();

    for (const row of state.rows) {
      const user = normalizeUser(row[userCol]);
      const comment = (row[commentCol] || "").trim();

      const avatar = avatarCol >= 0 ? sanitizeAvatarUrl(row[avatarCol]) : "";

      if (!user) continue;

      const userKey = user.toLowerCase();

      if (excluded.has(userKey)) continue;

      if (minMentions > 0 && countMentions(comment) < minMentions) {
        continue;
      }

      if (keyword && !comment.toLowerCase().includes(keyword)) {
        continue;
      }

      if (uniqueOnly) {
        if (seenUsers.has(userKey)) continue;

        seenUsers.add(userKey);
      }

      filtered.push({
        user,
        comment,
        avatar,
      });
    }

    state.validEntries = filtered;

    els.validCount.textContent = filtered.length;

    els.btnGoDraw.disabled = filtered.length === 0;
    els.tabDraw.disabled = filtered.length === 0;
    els.btnDraw.disabled = filtered.length === 0;

    els.readySubtitle.textContent = `${filtered.length} ${
      filtered.length === 1 ? "participante válido" : "participantes válidos"
    }`;

    renderParticipantsList();
  }

  // ==========================================
  // LISTA DE PARTICIPANTES
  // ==========================================

  function renderParticipantsList() {
    if (els.participantsDrawer.hidden) return;

    const query = els.searchParticipant.value.trim().toLowerCase();

    const list = state.validEntries.filter(
      (entry) =>
        !query ||
        entry.user.toLowerCase().includes(query) ||
        entry.comment.toLowerCase().includes(query),
    );

    els.participantsList.innerHTML = "";

    const slice = list.slice(0, 120);

    if (slice.length === 0) {
      const li = document.createElement("li");

      li.className = "participant-item";
      li.textContent = "No hay participantes que coincidan.";

      els.participantsList.appendChild(li);

      return;
    }

    for (const item of slice) {
      const li = document.createElement("li");
      li.className = "participant-item";

      const strong = document.createElement("strong");
      strong.textContent = item.user;

      const span = document.createElement("span");
      span.textContent = item.comment || "(sin texto)";

      li.append(strong, span);

      els.participantsList.appendChild(li);
    }
  }

  // ==========================================
  // SORTEO Y GANADORES
  // ==========================================

  function pickRandomEntry(pool) {
    return pool[secureRandomIndex(pool.length)];
  }

  function getRemainingPool() {
    const wonUsers = new Set(state.winners.map((w) => w.user.toLowerCase()));

    return state.validEntries.filter(
      (e) => !wonUsers.has(e.user.toLowerCase()),
    );
  }

  function renderAvatar(container, user, avatarUrl) {
    const fallback = user.replace("@", "").charAt(0).toUpperCase() || "@";

    container.innerHTML = "";

    if (!avatarUrl) {
      container.textContent = fallback;
      return;
    }

    const img = document.createElement("img");

    img.src = avatarUrl;
    img.alt = `Foto de perfil de ${user}`;
    img.referrerPolicy = "no-referrer";

    img.onerror = () => {
      container.innerHTML = "";
      container.textContent = fallback;
    };

    container.appendChild(img);
  }

  // ==========================================
  // ANIMACIÓN DE RULETA
  // ==========================================

  function runRouletteAnimation(pool, finalWinner) {
    return new Promise((resolve) => {
      const totalSteps = 26;
      let step = 0;

      els.rouletteStatus.textContent = "SORTEANDO...";
      els.rouletteCard.hidden = false;

      function tick() {
        step++;

        const sample = step < totalSteps ? pickRandomEntry(pool) : finalWinner;

        renderAvatar(els.rouletteAvatar, sample.user, sample.avatar);

        els.rouletteUser.textContent = sample.user;

        els.rouletteComment.textContent = sample.comment || "(sin comentario)";

        if (step < totalSteps) {
          const delay = 45 + Math.pow(step / totalSteps, 2) * 170;

          setTimeout(tick, delay);
        } else {
          els.rouletteStatus.textContent = "¡GANADOR!";

          resolve();
        }
      }

      tick();
    });
  }

  // ==========================================
  // CAMBIO DE PANTALLAS
  // ==========================================

  function switchTab(tab) {
    const isDraw = tab === "draw";

    els.tabConfig.classList.toggle("active", !isDraw);
    els.tabDraw.classList.toggle("active", isDraw);

    els.tabConfig.setAttribute("aria-selected", String(!isDraw));

    els.tabDraw.setAttribute("aria-selected", String(isDraw));

    els.tabsTrack.classList.toggle("is-draw", isDraw);

    els.panelConfig.inert = isDraw;
    els.stepResult.inert = !isDraw;

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  }

  function openCleanDrawScreen() {
    if (state.validEntries.length === 0) return;

    if (!state.isDrawing && state.winners.length === 0) {
      els.winnersContainer.innerHTML = "";
      els.winnersContainer.hidden = true;
      els.resultActions.hidden = true;
      els.rouletteCard.hidden = true;
      els.drawReadyBox.hidden = false;
    }

    switchTab("draw");
  }

  // ==========================================
  // EJECUTAR SORTEO
  // ==========================================

  async function startDraw(isAlternate = false) {
    if (state.isDrawing) return;

    if (!isAlternate) {
      state.winners = [];
      els.winnersContainer.innerHTML = "";
    }

    const pool = getRemainingPool();

    if (pool.length === 0) return;

    state.isDrawing = true;

    switchTab("draw");

    els.drawReadyBox.hidden = true;
    els.resultActions.hidden = true;

    els.winnersContainer.hidden = state.winners.length === 0;

    const targetCount = isAlternate
      ? 1
      : Math.min(Number(els.optWinnersCount.value), pool.length);

    for (let i = 0; i < targetCount; i++) {
      const currentPool = getRemainingPool();

      if (currentPool.length === 0) break;

      const winner = pickRandomEntry(currentPool);

      await runRouletteAnimation(currentPool, winner);

      state.winners.push({
        ...winner,
        isAlternate,
      });

      appendWinnerCard(winner, state.winners.length, isAlternate);

      launchConfetti();

      if (i < targetCount - 1) {
        await new Promise((r) => setTimeout(r, 900));
      }
    }

    els.winnersContainer.hidden = false;
    els.resultActions.hidden = false;

    els.btnDrawAlternate.disabled = getRemainingPool().length === 0;

    state.isDrawing = false;
  }

  // ==========================================
  // TARJETAS DE GANADORES
  // ==========================================

  function appendWinnerCard(winner, index, isAlternate) {
    const card = document.createElement("div");

    card.className = "card winner-card";

    const header = document.createElement("div");
    header.className = "winner-header";

    const tag = document.createElement("span");
    tag.className = "winner-tag";

    tag.textContent = isAlternate ? `Suplente #${index}` : `Ganador #${index}`;

    const profile = document.createElement("div");
    profile.className = "winner-profile";

    const avatar = document.createElement("div");
    avatar.className = "winner-avatar";

    renderAvatar(avatar, winner.user, winner.avatar);

    const handle = document.createElement("div");
    handle.className = "winner-handle";
    handle.textContent = winner.user;

    profile.append(avatar, handle);

    const comment = document.createElement("p");

    comment.className = "winner-comment";
    comment.textContent = winner.comment || "(sin comentario)";

    header.appendChild(tag);

    card.append(header, profile, comment);

    els.winnersContainer.appendChild(card);
  }

  // ==========================================
  // CONFETI
  // ==========================================

  function launchConfetti() {
    const canvas = els.confettiCanvas;
    const ctx = canvas.getContext("2d");

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ["#f58529", "#dd2a7b", "#8134af", "#22c55e", "#facc15"];

    const particles = Array.from({ length: 70 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * 120,
      w: 6 + Math.random() * 6,
      h: 8 + Math.random() * 6,
      vx: (Math.random() - 0.5) * 4,
      vy: 3 + Math.random() * 4,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.2,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));

    let frame = 0;

    function draw() {
      frame++;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vRot;

        ctx.save();

        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);

        ctx.fillStyle = p.color;

        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);

        ctx.restore();
      });

      if (frame < 120) {
        requestAnimationFrame(draw);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }

    requestAnimationFrame(draw);
  }

  // ==========================================
  // IMPORTACIÓN DE ARCHIVOS
  // CSV / TSV / TXT / XLSX / XLS
  // ==========================================

  async function handleFile(file) {
    if (!file) return;

    els.uploadError.hidden = true;

    const extension = file.name.split(".").pop().toLowerCase();

    try {
      if (extension === "csv") {
        const text = await file.text();

        loadCSVContent(text, file.name);
      } else if (extension === "tsv" || extension === "txt") {
        const text = await file.text();

        loadCSVContent(text, file.name, "\t");
      } else if (extension === "xlsx" || extension === "xls") {
        const buffer = await file.arrayBuffer();

        const rows = parseExcelFile(buffer);

        loadParsedRows(rows, file.name);
      } else {
        throw new Error(
          "Formato no compatible. Seleccioná un archivo CSV, TSV, XLSX o XLS.",
        );
      }
    } catch (error) {
      console.error("Error al importar el archivo:", error);

      els.uploadError.textContent =
        error instanceof Error
          ? error.message
          : "No se pudo procesar el archivo seleccionado.";

      els.uploadError.hidden = false;
    }
  }

  // ==========================================
  // EVENTOS
  // ==========================================

  els.csvInput.addEventListener("change", (e) => {
    handleFile(e.target.files[0]);
  });

  els.dropZone.addEventListener("dragover", (e) => {
    e.preventDefault();

    els.dropZone.classList.add("dragover");
  });

  els.dropZone.addEventListener("dragleave", () => {
    els.dropZone.classList.remove("dragover");
  });

  els.dropZone.addEventListener("drop", (e) => {
    e.preventDefault();

    els.dropZone.classList.remove("dragover");

    handleFile(e.dataTransfer.files[0]);
  });

  // Cargar archivo de demostración

  els.btnDemo.addEventListener("click", () => {
    loadCSVContent(SAMPLE_CSV, "ejemplo-comentarios.csv");
  });

  // Actualizar filtros automáticamente

  [
    els.colUser,
    els.colComment,
    els.colAvatar,
    els.optUnique,
    els.optMentions,
    els.optKeyword,
    els.optExclude,
  ].forEach((el) => {
    el.addEventListener("input", applyFilters);
  });

  // Mostrar / ocultar participantes

  els.btnToggleList.addEventListener("click", () => {
    const isHidden = els.participantsDrawer.hidden;

    els.participantsDrawer.hidden = !isHidden;

    els.btnToggleList.textContent = isHidden ? "Ocultar" : "Ver lista";

    if (isHidden) {
      renderParticipantsList();
    }
  });

  // Buscar participantes

  els.searchParticipant.addEventListener("input", renderParticipantsList);

  // Navegación

  els.tabConfig.addEventListener("click", () => {
    switchTab("config");
  });

  els.tabDraw.addEventListener("click", openCleanDrawScreen);

  els.btnGoDraw.addEventListener("click", openCleanDrawScreen);

  // Iniciar sorteos

  els.btnDraw.addEventListener("click", () => {
    startDraw(false);
  });

  // Elegir suplente

  els.btnDrawAlternate.addEventListener("click", () => {
    startDraw(true);
  });

  // Copiar resultados

  els.btnCopy.addEventListener("click", async () => {
    const text = state.winners
      .map(
        (w, i) =>
          `${w.isAlternate ? "Suplente" : "Ganador"} #${i + 1}: ${w.user} — "${w.comment}"`,
      )
      .join("\n");

    try {
      await navigator.clipboard.writeText(text);

      els.btnCopy.textContent = "¡Copiado!";

      setTimeout(() => {
        els.btnCopy.textContent = "Copiar resultado";
      }, 1800);
    } catch {
      els.btnCopy.textContent = "Error al copiar";
    }
  });

  // Volver a configuración

  els.btnBackConfig.addEventListener("click", () => {
    switchTab("config");
  });

  // ==========================================
  // REINICIAR APLICACIÓN
  // ==========================================

  function resetAll() {
    state.headers = [];
    state.rows = [];
    state.validEntries = [];
    state.winners = [];

    els.csvInput.value = "";

    els.participantsDrawer.hidden = true;

    els.btnToggleList.textContent = "Ver lista";

    els.tabDraw.disabled = true;

    els.stepConfig.hidden = true;
    els.stepUpload.hidden = false;

    els.btnReset.hidden = true;

    switchTab("config");
  }

  els.btnChangeFile.addEventListener("click", resetAll);

  els.btnReset.addEventListener("click", resetAll);

  // Estado inicial

  switchTab("config");
})();
