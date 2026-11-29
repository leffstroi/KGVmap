document.addEventListener("DOMContentLoaded", () => {
  const savedTheme = localStorage.getItem("kgvmap_theme") || "dark";
  document.documentElement.setAttribute("data-theme", savedTheme);

  document.getElementById("btn-theme").addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("kgvmap_theme", next);
  });

  initMap();

  let currentType = "all", currentStatus = "all", currentRadius = 600;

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
    renderNearbyList(filtered, getUserPosition(), currentRadius);
  }
  window.refreshNearby = refresh;
  refresh();

  document.getElementById("btn-locate").addEventListener("click", locateUser);
  setTimeout(locateUser, 600);

  // Navigation
  document.querySelectorAll(".nav-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      if (btn.id === "nav-report") {
        openReport();
        return;
      }
      if (btn.dataset.view) showView(btn.dataset.view);
    });
  });

  document.querySelectorAll(".section-card").forEach(card => {
    card.addEventListener("click", () => renderSection(card.dataset.section));
  });

  document.getElementById("btn-back-sections").addEventListener("click", () => showView("sections"));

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
  slider.addEventListener("input", () => {
    currentRadius = Number(slider.value);
    document.getElementById("radius-value").textContent = currentRadius;
    refresh();
  });

  // Report
  function openReport() {
    closeAllPanels();
    showView("map");
    const pos = getReportPosition() || getUserPosition();
    const locEl = document.getElementById("report-location");
    if (pos) {
      setReportLocation(pos.lat, pos.lng);
    } else {
      locEl.textContent = "Место не выбрано. Нажмите «Моё местоположение» или «Выбрать на карте».";
    }
    openPanel("report-panel");
  }

  document.getElementById("btn-report").addEventListener("click", openReport);

  document.getElementById("btn-use-my-location").addEventListener("click", () => {
    const pos = getUserPosition();
    if (pos) {
      setReportLocation(pos.lat, pos.lng);
      showToast("Используется ваше местоположение");
    } else {
      locateUser();
      showToast("Сначала определим ваше местоположение");
    }
  });

  document.getElementById("btn-pick-on-map").addEventListener("click", () => {
    enterPickMode();
  });

  document.getElementById("report-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const pos = getReportPosition();
    if (!pos) {
      showToast("Сначала выберите местоположение");
      return;
    }
    const type = document.getElementById("report-type").value;
    const desc = document.getElementById("report-desc").value.trim();
    if (!desc) { showToast("Напишите описание"); return; }

    const titleMap = {
      wheelchair: "Проблема для коляски",
      vision: "Проблема для слабовидящих",
      hearing: "Проблема для слабослышащих",
      general: "Общий барьер",
      good: "Удобное место"
    };

    addReport({
      id: "u" + Date.now(),
      lat: pos.lat,
      lng: pos.lng,
      type,
      title: titleMap[type] || "Сообщение",
      description: desc,
      status: "open",
      created: new Date().toISOString().slice(0, 10),
      source: "user"
    });

    refresh();
    document.getElementById("report-form").reset();
    closePanel("report-panel");
    showToast("Сообщение добавлено");
    map.setView([pos.lat, pos.lng], 17);
  });

  document.querySelectorAll("[data-close]").forEach(btn => {
    btn.addEventListener("click", () => closePanel(btn.dataset.close));
  });

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
});
