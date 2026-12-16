(function () {
  const root = document.documentElement;
  const toggle = document.getElementById("theme-toggle");
  const media = window.matchMedia("(prefers-color-scheme: dark)");

  function readStoredTheme() {
    try {
      const value = localStorage.getItem("theme");
      return value === "dark" || value === "light" ? value : null;
    } catch (error) {
      return null;
    }
  }

  function storeTheme(theme) {
    try {
      localStorage.setItem("theme", theme);
    } catch (error) {
      // The active theme still works when storage is unavailable.
    }
  }

  function updateThemeControl(theme) {
    if (!toggle) return;
    const isDark = theme === "dark";
    toggle.setAttribute("aria-pressed", String(isDark));
    toggle.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
  }

  function applyTheme(theme, persist) {
    root.setAttribute("data-theme", theme);
    const schemeMeta = document.querySelector('meta[name="color-scheme"]');
    if (schemeMeta) {
      schemeMeta.setAttribute("content", persist ? theme : "light dark");
    }
    updateThemeControl(theme);
    if (persist) storeTheme(theme);
  }

  updateThemeControl(root.getAttribute("data-theme") || "light");

  toggle?.addEventListener("click", () => {
    const nextTheme = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    applyTheme(nextTheme, true);
  });

  media.addEventListener?.("change", (event) => {
    if (!readStoredTheme()) applyTheme(event.matches ? "dark" : "light", false);
  });

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

  document.querySelectorAll("img[data-animation]").forEach((image) => {
    const poster = image.getAttribute("src");
    if (!motion.matches) image.src = image.dataset.animation;
    motion.addEventListener?.("change", (event) => {
      image.src = event.matches ? poster : image.dataset.animation;
    });
  });

  const areas = document.querySelector(".area-grid");
  if (areas) {
    const previous = document.querySelector(".area-prev");
    const next = document.querySelector(".area-next");

    function updateAreaButtons() {
      const end = areas.scrollWidth - areas.clientWidth;
      previous.hidden = next.hidden = end <= 1;
      previous.disabled = areas.scrollLeft <= 1;
      next.disabled = areas.scrollLeft >= end - 1;
    }

    function moveArea(direction) {
      const [first, second] = areas.children;
      if (!second) return;
      areas.scrollBy({
        left: direction * (second.offsetLeft - first.offsetLeft),
        behavior: motion.matches ? "instant" : "smooth"
      });
    }

    previous.addEventListener("click", () => moveArea(-1));
    next.addEventListener("click", () => moveArea(1));
    areas.addEventListener("scroll", updateAreaButtons);
    new ResizeObserver(updateAreaButtons).observe(areas);
    updateAreaButtons();
  }

  document.querySelectorAll(".research-more").forEach((button) => {
    const groups = document.getElementById(button.getAttribute("aria-controls"));
    button.addEventListener("click", () => {
      groups.hidden = !groups.hidden;
      button.setAttribute("aria-expanded", String(!groups.hidden));
    });
    groups.hidden = true;
    button.hidden = false;
  });

  const revealItems = document.querySelectorAll(".scroll-reveal");
  if (!motion.matches && revealItems.length > 0 && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    }, { rootMargin: "0px 0px 48px" });

    root.classList.add("animations-ready");
    revealItems.forEach((item) => observer.observe(item));
  }
})();

