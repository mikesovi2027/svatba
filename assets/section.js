// Static links work without JavaScript; keep the reader's place when changing language.
const switcher = document.querySelector("a[data-language]");
const chapters = Array.from(document.querySelectorAll("main section[id]"));

if (switcher && chapters.length) {
  const destination = new URL(switcher.href);
  const markSection = () => {
    const readingLine = Math.min(window.innerHeight * 0.35, 200);
    let active = chapters[0];
    for (const chapter of chapters) {
      if (chapter.getBoundingClientRect().top > readingLine) break;
      active = chapter;
    }
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
      active = chapters[chapters.length - 1];
    }
    destination.hash = active.id === "pozvanka" ? "" : active.id;
    switcher.href = destination.href;
  };
  markSection();
  switcher.addEventListener("click", markSection);
  window.addEventListener("scroll", markSection, { passive: true });
  window.addEventListener("hashchange", markSection);
  window.addEventListener("pageshow", markSection);
  window.addEventListener("resize", markSection);
}

const venueMap = document.querySelector(".venue-map");
if (venueMap) {
  venueMap.addEventListener("toggle", () => {
    const template = venueMap.querySelector("template");
    if (venueMap.open && template) template.replaceWith(template.content);
  });
  venueMap.hidden = false;
}

const countdown = document.querySelector("#countdown");
if (countdown && countdown.dataset.enabled === "true") {
  const start = Date.parse(countdown.dataset.start);
  const units = ["day", "hour", "minute"].map(unit =>
    new Intl.NumberFormat(document.documentElement.lang, {style: "unit", unit, unitDisplay: "long"}));
  let timer;
  const refresh = () => {
    clearTimeout(timer);
    if (document.hidden) return;
    const remaining = start - Date.now();
    if (remaining > 0) {
      const minutes = Math.ceil(remaining / 60000);
      const days = Math.floor(minutes / 1440);
      const hours = Math.floor(minutes / 60) % 24;
      const parts = [days, hours, days ? 0 : minutes % 60].flatMap((value, i) =>
        value ? [units[i].format(value)] : []);
      countdown.textContent = `${countdown.dataset.label} ${parts.join(" · ")}`;
      timer = setTimeout(refresh, remaining % 60000 || 60000);
    } else {
      countdown.textContent = countdown.dataset.finished;
    }
    countdown.hidden = false;
  };
  document.addEventListener("visibilitychange", refresh);
  window.addEventListener("pageshow", refresh);
  refresh();
}
