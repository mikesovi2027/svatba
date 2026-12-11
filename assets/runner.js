(() => {
  const game = document.querySelector("#kontakty");
  const panel = game.querySelector("#runner-panel");
  if (typeof panel.showModal !== "function") return;
  const detail = game.querySelector("#contact-detail");
  const start = game.querySelector("#runner-start");
  const intro = game.querySelector("#contact-intro");
  const scene = panel.querySelector(".runner-scene");
  const action = game.querySelector("#runner-action");
  const exit = game.querySelector("#runner-exit");
  const status = game.querySelector("#runner-status");
  const count = game.querySelector("#runner-count");
  const scoreLabel = panel.querySelector("#runner-score");
  const bestLabel = panel.querySelector("#runner-best");
  const bestStorageNote = panel.querySelector("#runner-best-storage");
  const scenery = panel.querySelectorAll("#runner-scenery > g");
  const hiker = game.querySelector("#runner-hiker");
  const obstacle = game.querySelector("#runner-obstacle");
  const obstacleShapes = obstacle.querySelectorAll("[data-obstacle]");
  const rules = globalThis.TrailRules;
  const results = panel.querySelector("#runner-results");
  const entry = panel.querySelector("#runner-entry");
  const nickname = panel.querySelector("#runner-name");
  const saveButton = entry.querySelector("button");
  const saveStatus = panel.querySelector("#runner-save-status");
  const boardStatus = panel.querySelector("#runner-board-status");
  const entries = panel.querySelector("#runner-entries");
  const localPreview = location.origin === "http://127.0.0.1:18743" && new URLSearchParams(location.search).has("ranked");
  const api = localPreview ? "http://127.0.0.1:8787" : panel.dataset.api;
  const goal = 3, storageKey = "hana-marek.contacts-unlocked";
  const bestKey = "hana-marek.runner-best";
  let state = "closed", frame, previousTime;
  let model, attempt, remainder, returnAnchor, returnTop;
  let clears = 0, unlocked = false;
  let best = 0;

  function isStorageDenied(error) {
    return error instanceof DOMException && ["SecurityError", "QuotaExceededError"].includes(error.name);
  }

  function syncContacts(save = false) {
    try {
      if (save) sessionStorage.setItem(storageKey, "1");
      else if (sessionStorage.getItem(storageKey) === "1") unlocked = true;
    } catch (error) {
      if (!isStorageDenied(error)) throw error;
      game.querySelector("#contact-storage").hidden = false;
    }
    game.classList.toggle("is-unlocked", unlocked);
    if (unlocked) {
      intro.textContent = intro.dataset.unlocked;
      panel.querySelector("#runner-win").hidden = false;
      exit.textContent = exit.dataset.return;
    }
    for (const trigger of game.querySelectorAll(".contact-trigger")) trigger.hidden = unlocked;
    for (const number of game.querySelectorAll(".contact-number")) {
      if (unlocked) number.href = `tel:${number.textContent}`;
      number.setAttribute("aria-hidden", String(!unlocked));
    }
  }

  function syncBest() {
    best = Math.max(best, model.score);
    try {
      const saved = Number(localStorage.getItem(bestKey));
      if (Number.isSafeInteger(saved) && saved >= 0) best = Math.max(best, saved);
      else console.warn("Ignoring invalid runner record:", saved);
      if (best !== saved) localStorage.setItem(bestKey, String(best));
      bestStorageNote.hidden = true;
    } catch (error) {
      if (!isStorageDenied(error)) throw error;
      bestStorageNote.hidden = false;
    }
    bestLabel.textContent = String(best);
  }

  function clearedObstacle() {
    scoreLabel.textContent = String(model.score);
    if (model.score > best) syncBest();
    if (unlocked) return;
    count.textContent = `${++clears}/${goal}`;
    if (clears === goal) {
      unlocked = true;
      syncContacts(true);
    }
  }

  function draw() {
    hiker.setAttribute("transform", `translate(68 ${108 - model.height})`);
    obstacle.setAttribute("transform", `translate(${model.x} 108) scale(${model.scaleX} ${model.scaleY})`);
  }

  function drawShape() {
    for (const shape of obstacleShapes) shape.toggleAttribute("hidden", shape.dataset.obstacle !== model.name);
    const landmark = model.score % 2 ? Math.floor(model.score / 2) % scenery.length : -1;
    scenery.forEach((shape, i) => shape.toggleAttribute("hidden", i !== landmark));
  }

  async function request(path, method = "GET", data, timeout = 6000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(api + path, {method, signal: controller.signal, credentials: "omit",
        cache: "no-store", referrerPolicy: "no-referrer",
        ...(data && {headers: {"Content-Type": "application/json"}, body: JSON.stringify(data)})});
      if (!response.ok) {
        const error = new Error(`Leaderboard HTTP ${response.status}`);
        error.status = response.status;
        throw error;
      }
      return await response.json();
    } finally {
      clearTimeout(timer);
    }
  }

  function renderEntries(rows) {
    if (!Array.isArray(rows) || rows.length > 10 || rows.some(row =>
      typeof row?.name !== "string" || !Number.isSafeInteger(row.score) || row.score < 0)) {
      throw new Error("Invalid leaderboard response");
    }
    entries.replaceChildren(...rows.map(row => {
      const item = document.createElement("li"), points = document.createElement("b");
      points.textContent = String(row.score);
      item.append(row.name, " ", points);
      return item;
    }));
    boardStatus.textContent = rows.length ? "" : boardStatus.dataset.empty;
  }

  async function showResults(current) {
    results.hidden = false;
    entries.replaceChildren();
    entry.hidden = !current.ticket;
    nickname.disabled = saveButton.disabled = false;
    nickname.setCustomValidity("");
    saveStatus.textContent = current.ticket ? "" : saveStatus.dataset.unranked;
    boardStatus.textContent = api ? boardStatus.dataset.loading : boardStatus.dataset.error;
    if (!api) return;
    try {
      const response = await request("/scores");
      if (attempt === current && !current.saved) renderEntries(response.entries);
    } catch (error) {
      if (attempt !== current || current.saved) return;
      console.warn("Leaderboard read failed:", error.message);
      boardStatus.textContent = boardStatus.dataset.error;
    }
  }

  function tick(now) {
    if (previousTime !== null) remainder += Math.min((now - previousTime) / 1000, .1) * rules.hz;
    previousTime = now;
    while (remainder >= 1 && !model.crashed) {
      const oldScore = model.score, oldShape = model.shape;
      rules.step(model);
      if (model.score !== oldScore) clearedObstacle();
      if (model.shape !== oldShape) drawShape();
      if (model.tick > rules.maxTicks && attempt.ticket) {
        attempt.ticket = null;
        attempt.jumps.length = 0;
        status.textContent = status.dataset.practice;
      }
      --remainder;
    }
    draw();
    if (model.crashed) {
      state = "crashed";
      status.textContent = status.dataset.crash;
      action.textContent = action.dataset.retry;
      showResults(attempt);
    } else frame = requestAnimationFrame(tick);
  }

  function run() {
    state = "running";
    previousTime = null;
    status.textContent = attempt.ticket ? "" : status.dataset.practice;
    action.textContent = action.dataset.jump;
    frame = requestAnimationFrame(tick);
  }

  async function newRun() {
    const current = attempt = {ticket: null, jumps: [], saved: false};
    results.hidden = true;
    state = "starting";
    if (document.activeElement === action) scene.focus({preventScroll: true});
    panel.scrollTop = 0;
    action.disabled = true;
    scoreLabel.textContent = "0";
    model = rules.create(Math.floor(Math.random() * 4294967296));
    syncBest();
    drawShape();
    draw();
    if (api) {
      status.textContent = status.dataset.starting;
      try {
        const data = await request("/runs", "POST", null, 1800);
        if (attempt !== current) return;
        if (!Number.isInteger(data.seed) || data.seed < 0 || data.seed > 4294967295 ||
            data.version !== rules.version || typeof data.ticket !== "string" || !data.ticket) {
          throw new Error("Incompatible ranked run");
        }
        current.ticket = data.ticket;
        model = rules.create(data.seed);
      } catch (error) {
        if (attempt !== current) return;
        console.warn("Starting an unranked run:", error.message);
      }
    }
    remainder = 0;
    action.disabled = false;
    drawShape();
    draw();
    run();
    if (document.hidden) pause();
  }

  function pause() {
    if (state !== "running") return;
    cancelAnimationFrame(frame);
    state = "paused";
    status.textContent = status.dataset.paused;
    action.textContent = action.dataset.resume;
  }

  function openGame(trigger) {
    returnAnchor = trigger.closest(".contact-row, #contact-detail") || trigger;
    returnTop = returnAnchor.getBoundingClientRect().top;
    clears = unlocked ? goal : 0;
    count.textContent = `${clears}/${goal}`;
    document.documentElement.classList.add("runner-open");
    panel.showModal();
    newRun();
  }

  function play() {
    if (state === "crashed") newRun();
    else if (state === "paused") run();
    else if (state === "running" && rules.jump(model) && attempt.ticket) attempt.jumps.push(model.tick);
  }

  function closeGame() {
    if (!panel.open) return;
    cancelAnimationFrame(frame);
    state = "closed";
    attempt = null;
    panel.close();
    document.documentElement.classList.remove("runner-open");
    if (returnAnchor !== detail) {
      const bounds = returnAnchor.getBoundingClientRect();
      window.scrollBy(0, bounds.top - Math.min(returnTop, window.innerHeight - bounds.height));
    }
    const focusTarget = returnAnchor === start ? start : returnAnchor.querySelector(unlocked ? ".contact-number" : ".contact-trigger");
    focusTarget.focus({preventScroll: true});
  }

  for (const profile of game.querySelectorAll(".contact-profile")) {
    profile.disabled = false;
    profile.addEventListener("click", () => {
      detail.querySelector(".contact-photo").src = profile.querySelector("img").src;
      detail.querySelector("#detail-name").textContent = profile.textContent;
      const phone = profile.closest(".contact-row").querySelector(".contact-phone");
      detail.querySelector(".detail-phone").replaceChildren(phone.cloneNode(true));
      detail.showModal();
    });
  }
  detail.addEventListener("click", event => {
    if (event.target === detail) detail.close();
  });
  game.addEventListener("click", event => {
    const trigger = event.target.closest(".contact-trigger");
    if (trigger && !unlocked) openGame(trigger);
  });
  start.addEventListener("click", () => openGame(start));
  scene.addEventListener("click", play);
  action.addEventListener("click", play);
  exit.addEventListener("click", closeGame);
  nickname.addEventListener("input", () => nickname.setCustomValidity(""));
  entry.addEventListener("submit", async event => {
    event.preventDefault();
    const current = attempt;
    if (state !== "crashed" || !current?.ticket || saveButton.disabled) return;
    const name = nickname.value.trim().normalize("NFC");
    if (!name || [...name].length > 24 || /[\p{Cc}\p{Cf}\p{Cs}]/u.test(name)) {
      nickname.setCustomValidity(saveStatus.dataset.invalid);
      nickname.reportValidity();
      return;
    }
    nickname.disabled = saveButton.disabled = true;
    saveStatus.textContent = saveStatus.dataset.saving;
    try {
      const data = await request("/scores", "POST", {ticket: current.ticket, name, jumps: current.jumps, endTick: model.tick});
      if (attempt !== current) return;
      if (data.rank !== null && !(Number.isInteger(data.rank) && data.rank >= 1 && data.rank <= 10)) {
        throw new Error("Invalid leaderboard rank");
      }
      renderEntries(data.entries);
      current.saved = true;
      entry.hidden = true;
      saveStatus.textContent = data.rank === null ? saveStatus.dataset.outside : `${saveStatus.dataset.ranked} ${data.rank}.`;
      action.focus({preventScroll: true});
    } catch (error) {
      if (attempt !== current) return;
      console.warn("Score submission failed:", error.message);
      const rejected = [403, 409, 410, 422].includes(error.status);
      entry.hidden = rejected;
      saveStatus.textContent = rejected ? saveStatus.dataset.rejected : saveStatus.dataset.error;
      // On an ambiguous network error the original save may have succeeded. Retry the same entry.
      nickname.disabled = error.status !== 400;
      saveButton.disabled = false;
    }
  });
  panel.addEventListener("keydown", event => {
    if (event.key !== " " || (event.target !== scene && event.target !== action && event.target !== panel)) return;
    event.preventDefault();
    if (!event.repeat) play();
  });
  panel.addEventListener("cancel", event => {
    event.preventDefault();
    closeGame();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause();
  });
  window.addEventListener("pagehide", closeGame);
  window.addEventListener("pageshow", event => {
    if (event.persisted) syncContacts();
  });
  syncContacts();
  game.querySelector("#contact-fallback").hidden = true;
  intro.hidden = false;
  start.hidden = false;
  document.querySelector("#runner-nav").hidden = false;
})();
