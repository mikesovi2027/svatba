(() => {
  const game = document.querySelector("#kontakty");
  const panel = game.querySelector("#runner-panel");
  if (typeof panel.showModal !== "function") return;
  const triggers = game.querySelectorAll(".contact-trigger");
  const intro = game.querySelector("#contact-intro");
  const scene = panel.querySelector(".runner-scene");
  const action = game.querySelector("#runner-action");
  const exit = game.querySelector("#runner-exit");
  const status = game.querySelector("#runner-status");
  const count = game.querySelector("#runner-count");
  const hiker = game.querySelector("#runner-hiker");
  const obstacle = game.querySelector("#runner-obstacle");
  const obstacleShapes = obstacle.querySelectorAll("[data-obstacle]");
  const trailWidth = 480, groundY = 108, hikerX = 68;
  const obstacles = [
    {name: "rock", width: 20, height: 14},
    {name: "stones", width: 36, height: 16},
    {name: "tree", width: 22, height: 28}
  ];
  const startPace = 180, gravity = 480;
  const goal = 3, storageKey = "hana-marek.contacts-unlocked";
  let state = "closed", frame, previousTime;
  let obstacleX, currentObstacle, height, velocity, pace, openedRow, rowTop;
  let clears = 0, unlocked = false;

  function syncContacts(save = false) {
    try {
      if (save) sessionStorage.setItem(storageKey, "1");
      else if (sessionStorage.getItem(storageKey) === "1") unlocked = true;
    } catch (error) {
      if (!(error instanceof DOMException) || !["SecurityError", "QuotaExceededError"].includes(error.name)) throw error;
      game.querySelector("#contact-storage").hidden = false;
    }
    game.classList.toggle("is-unlocked", unlocked);
    if (unlocked) intro.textContent = intro.dataset.unlocked;
    for (const trigger of triggers) trigger.hidden = unlocked;
    for (const number of game.querySelectorAll(".contact-number")) number.setAttribute("aria-hidden", String(!unlocked));
  }

  function clearedObstacle() {
    if (unlocked) return;
    count.textContent = `${++clears}/${goal}`;
    if (clears === goal) {
      unlocked = true;
      syncContacts(true);
      panel.querySelector("#runner-win").hidden = false;
      exit.textContent = exit.dataset.return;
    }
  }

  function draw() {
    hiker.setAttribute("transform", `translate(${hikerX} ${groundY - height})`);
    obstacle.setAttribute("transform", `translate(${obstacleX} ${groundY})`);
  }

  function chooseObstacle() {
    const choices = obstacles.filter(item => item !== currentObstacle);
    currentObstacle = choices[Math.floor(Math.random() * choices.length)];
    for (const shape of obstacleShapes) shape.toggleAttribute("hidden", shape.dataset.obstacle !== currentObstacle.name);
  }

  function advance(dt) {
    const previousRight = obstacleX + currentObstacle.width;
    obstacleX -= pace * dt;
    height = Math.max(0, height + (velocity - gravity * dt / 2) * dt);
    velocity = height > 0 ? velocity - gravity * dt : 0;
    const overlaps = obstacleX < hikerX + 18 && obstacleX + currentObstacle.width > hikerX + 2;
    if (overlaps && height < currentObstacle.height) {
      state = "crashed";
      status.textContent = status.dataset.crash;
      action.textContent = action.dataset.retry;
    } else if (previousRight > hikerX + 2 && obstacleX + currentObstacle.width <= hikerX + 2) {
      clearedObstacle();
    }
    if (obstacleX < -currentObstacle.width) {
      obstacleX = trailWidth + Math.random() * 100;
      chooseObstacle();
      pace = Math.min(380, pace * 1.24);
    }
  }

  function tick(now) {
    // Small physics steps keep a slow frame from skipping over a collision.
    let remaining = previousTime === null ? 0 : Math.min((now - previousTime) / 1000, .1);
    previousTime = now;
    while (remaining > 0 && state === "running") {
      const step = Math.min(remaining, 1 / 120);
      advance(step);
      remaining -= step;
    }
    draw();
    if (state === "running") frame = requestAnimationFrame(tick);
  }

  function run() {
    state = "running";
    previousTime = null;
    status.textContent = "";
    action.textContent = action.dataset.jump;
    frame = requestAnimationFrame(tick);
  }

  function newRun() {
    obstacleX = trailWidth;
    currentObstacle = null;
    chooseObstacle();
    height = velocity = 0;
    pace = startPace;
    draw();
    run();
  }

  function pause() {
    if (state !== "running") return;
    cancelAnimationFrame(frame);
    state = "paused";
    status.textContent = status.dataset.paused;
    action.textContent = action.dataset.resume;
  }

  function openGame(trigger) {
    openedRow = trigger.closest(".contact-row");
    rowTop = openedRow.getBoundingClientRect().top;
    clears = 0;
    count.textContent = `0/${goal}`;
    document.documentElement.classList.add("runner-open");
    panel.showModal();
    newRun();
  }

  function play() {
    if (state === "crashed") newRun();
    else if (state === "paused") run();
    else if (state === "running" && height === 0 && velocity === 0) velocity = 215;
  }

  function closeGame() {
    if (!panel.open) return;
    cancelAnimationFrame(frame);
    state = "closed";
    panel.close();
    document.documentElement.classList.remove("runner-open");
    // Rotation can move the page behind the dialog; return to the same contact.
    const bounds = openedRow.getBoundingClientRect();
    window.scrollBy(0, bounds.top - Math.min(rowTop, window.innerHeight - bounds.height));
    openedRow.querySelector(unlocked ? ".contact-name" : ".contact-trigger").focus({preventScroll: true});
  }

  for (const trigger of triggers) trigger.addEventListener("click", () => openGame(trigger));
  scene.addEventListener("click", play);
  action.addEventListener("click", play);
  exit.addEventListener("click", closeGame);
  panel.addEventListener("keydown", event => {
    if (event.key !== " " || event.target === exit) return;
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
})();
