document.addEventListener("DOMContentLoaded", () => {
  // Theme
  const savedTheme = localStorage.getItem("kgvmap_theme") || "dark";
  document.documentElement.setAttribute("data-theme", savedTheme);

  document.getElementById("btn-theme").addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("kgvmap_theme", next);
  });

  // Init map
  initMap();

  // State
  let currentType = "all";
  let currentStatus = "all";
  let currentRadius = 600;

  function getFiltered() {
    return getAllBarriers().filter(b => {
      if (currentType !== "all" && b.type !== currentType) return false;
      if (currentStatus !== "all" && b.status !== currentStatus) return false;
      return true;
    });
  }

  function refresh() {
    const filtered = getFiltered();
    renderMarkers(filtered);
    const pos = getUserPosition();
    renderNearbyList(filtered, pos, currentRadius);
  }

  window.refreshNearby = refresh;

  // Initial render
  refresh();

  // Locate
  document.getElementById("btn-locate").addEventListener("click", locateUser);

  // Try locate on start
  setTimeout(locateUser, 800);

  // Filters
  document.getElementById("btn-filters").addEventListener("click", () => {
    closeAllPanels();
    openPanel("filters-panel");
  });

  document.querySelectorAll("#type-filters .chip").forEach(chip => {
    chip.addEventListener("click", () => {
      document.querySelectorAll("#type-filters .chip").forEach(c => c.classList.remove("active"));
      chip.classList.add("active");
      currentType = chip.dataset.type;
      refresh();
    });
  });

  document.querySelectorAll("#status-filters .chip").forEach(chip => {
    chip.addEventListener("click", () => {
      document.querySelectorAll("#status-filters .chip").forEach(c => c.classList.remove("active"));
      chip.classList.add("active");
      currentStatus = chip.dataset.status;
      refresh();
    });
  });

  const slider = document.getElementById("radius-slider");
  const radiusValue = document.getElementById("radius-value");
  slider.addEventListener("input", () => {
    currentRadius = Number(slider.value);
    radiusValue.textContent = currentRadius;
    refresh();
  });

  // Report
  document.getElementById("btn-report").addEventListener("click", () => {
    closeAllPanels();
    const pos = getUserPosition();
    const locEl = document.getElementById("report-location");
    if (pos) {
      locEl.textContent = `Широта: ${pos.lat.toFixed(5)}, Долгота: ${pos.lng.toFixed(5)}`;
    } else {
      locEl.textContent = "Местоположение ещё не определено. Нажмите 📍 сверху.";
    }
    openPanel("report-panel");
  });

  document.getElementById("report-form").addEventListener("submit", (e) => {
    e.preventDefault();

    const pos = getUserPosition();
    if (!pos) {
      showToast("Сначала определите местоположение");
      return;
    }

    const typeSelect = document.getElementById("report-type");
    const type = typeSelect.value;
    const desc = document.getElementById("report-desc").value.trim();

    if (!desc) {
      showToast("Напишите описание");
      return;
    }

    const titleMap = {
      wheelchair: "Проблема с доступностью для коляски",
      vision: "Проблема для слабовидящих",
      hearing: "Проблема для слабослышащих",
      general: "Общий барьер",
      good: "Удобное место"
    };

    const report = {
      id: "u" + Date.now(),
      lat: pos.lat,
      lng: pos.lng,
      type: type,
      title: titleMap[type] || "Сообщение",
      description: desc,
      status: "open",
      created: new Date().toISOString().slice(0, 10),
      source: "user"
    };

    addReport(report);
    refresh();

    document.getElementById("report-form").reset();
    closePanel("report-panel");
    showToast("Сообщение добавлено");

    // Center on new report
    map.setView([report.lat, report.lng], 17);
  });

  // Close buttons
  document.querySelectorAll("[data-close]").forEach(btn => {
    btn.addEventListener("click", () => {
      closePanel(btn.dataset.close);
    });
  });

  // Register service worker
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
});
