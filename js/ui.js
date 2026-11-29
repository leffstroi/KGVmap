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

function renderNearbyList(barriers, userPos, radius) {
  const list = document.getElementById("nearby-list");
  const countEl = document.getElementById("nearby-count");

  let items = barriers;

  if (userPos) {
    items = barriers
      .map(b => ({
        ...b,
        distance: haversine(userPos.lat, userPos.lng, b.lat, b.lng)
      }))
      .filter(b => b.distance <= radius)
      .sort((a, b) => a.distance - b.distance);
  }

  countEl.textContent = items.length;

  if (items.length === 0) {
    list.innerHTML = `<div class="empty-state">Рядом пока ничего не найдено.<br>Попробуйте увеличить радиус или добавить сообщение.</div>`;
    return;
  }

  list.innerHTML = items.map(b => {
    const meta = TYPE_META[b.type] || TYPE_META.general;
    const status = STATUS_META[b.status] || STATUS_META.open;
    const dist = b.distance != null
      ? (b.distance < 1000 ? Math.round(b.distance) + " м" : (b.distance/1000).toFixed(1) + " км")
      : "";

    return `
      <div class="nearby-item" data-id="${b.id}">
        <div class="nearby-icon ${meta.color}">${meta.icon}</div>
        <div class="nearby-content">
          <div class="nearby-title">${b.title}</div>
          <div class="nearby-meta">
            <span><span class="status-dot ${status.class}"></span>${status.label}</span>
            ${dist ? `<span>${dist}</span>` : ""}
          </div>
        </div>
      </div>
    `;
  }).join("");

  list.querySelectorAll(".nearby-item").forEach(el => {
    el.addEventListener("click", () => {
      const id = el.dataset.id;
      const item = items.find(i => i.id === id);
      if (item) showDetail(item);
    });
  });
}

function showDetail(b) {
  const meta = TYPE_META[b.type] || TYPE_META.general;
  const status = STATUS_META[b.status] || STATUS_META.open;

  document.getElementById("detail-title").textContent = b.title;

  document.getElementById("detail-body").innerHTML = `
    <div class="detail-row">
      <div class="detail-label">Тип</div>
      <div class="detail-value">${meta.icon} ${meta.label}</div>
    </div>
    <div class="detail-row">
      <div class="detail-label">Статус</div>
      <div class="detail-value"><span class="status-dot ${status.class}"></span> ${status.label}</div>
    </div>
    <div class="detail-row">
      <div class="detail-label">Описание</div>
      <div class="detail-value">${b.description}</div>
    </div>
    <div class="detail-row">
      <div class="detail-label">Дата</div>
      <div class="detail-value">${b.created || "—"}</div>
    </div>
    <div class="detail-row">
      <div class="detail-label">Координаты</div>
      <div class="detail-value">${b.lat.toFixed(5)}, ${b.lng.toFixed(5)}</div>
    </div>
  `;

  closeAllPanels();
  openPanel("detail-panel");

  if (map) {
    map.setView([b.lat, b.lng], 17);
  }
}

window.showDetail = showDetail;
