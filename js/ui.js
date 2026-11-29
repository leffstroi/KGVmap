function showToast(msg, duration = 2500) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.add("hidden"), duration);
}

function openPanel(id) {
  document.getElementById(id).classList.remove("hidden");
}

function closePanel(id) {
  document.getElementById(id).classList.add("hidden");
}

function closeAllPanels() {
  document.querySelectorAll(".panel").forEach(p => p.classList.add("hidden"));
}

function showView(name) {
  document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
  const view = document.getElementById("view-" + name);
  if (view) view.classList.add("active");

  document.querySelectorAll(".nav-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.view === name || (name === "section-detail" && btn.dataset.view === "sections"));
  });

  if (name === "map" && map) {
    setTimeout(() => map.invalidateSize(), 100);
  }
}

function renderNearbyList(barriers, userPos, radius) {
  const list = document.getElementById("nearby-list");
  const countEl = document.getElementById("nearby-count");
  let items = barriers;

  if (userPos) {
    items = barriers.map(b => ({ ...b, distance: haversine(userPos.lat, userPos.lng, b.lat, b.lng) }))
      .filter(b => b.distance <= radius)
      .sort((a, b) => a.distance - b.distance);
  }

  countEl.textContent = items.length;

  if (items.length === 0) {
    list.innerHTML = `<div class="empty-state">Рядом пока ничего не найдено.<br>Увеличьте радиус или добавьте сообщение.</div>`;
    return;
  }

  list.innerHTML = items.map(b => {
    const meta = TYPE_META[b.type] || TYPE_META.general;
    const status = STATUS_META[b.status] || STATUS_META.open;
    const dist = b.distance != null ? (b.distance < 1000 ? Math.round(b.distance) + " м" : (b.distance/1000).toFixed(1) + " км") : "";
    return `<div class="nearby-item" data-id="${b.id}">
      <div class="nearby-icon ${meta.color}">${meta.icon}</div>
      <div class="nearby-content">
        <div class="nearby-title">${b.title}</div>
        <div class="nearby-meta">
          <span><span class="status-dot ${status.class}"></span>${status.label}</span>
          ${dist ? `<span>${dist}</span>` : ""}
        </div>
      </div>
    </div>`;
  }).join("");

  list.querySelectorAll(".nearby-item").forEach(el => {
    el.addEventListener("click", () => {
      const item = items.find(i => i.id === el.dataset.id);
      if (item) showDetail(item);
    });
  });
}

function showDetail(b) {
  const meta = TYPE_META[b.type] || TYPE_META.general;
  const status = STATUS_META[b.status] || STATUS_META.open;
  document.getElementById("detail-title").textContent = b.title;
  document.getElementById("detail-body").innerHTML = `
    <div class="detail-row"><div class="detail-label">Тип</div><div class="detail-value">${meta.icon} ${meta.label}</div></div>
    <div class="detail-row"><div class="detail-label">Статус</div><div class="detail-value"><span class="status-dot ${status.class}"></span> ${status.label}</div></div>
    <div class="detail-row"><div class="detail-label">Описание</div><div class="detail-value">${b.description}</div></div>
    <div class="detail-row"><div class="detail-label">Дата</div><div class="detail-value">${b.created || "—"}</div></div>
  `;
  closeAllPanels();
  openPanel("detail-panel");
  if (map) map.setView([b.lat, b.lng], 17);
}

window.showDetail = showDetail;
