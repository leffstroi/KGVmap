let map, userMarker, markersLayer;
let userLat = null;
let userLng = null;

function initMap() {
  map = L.map("map", {
    zoomControl: false,
    attributionControl: true
  }).setView([42.8746, 74.5698], 14);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "© OpenStreetMap"
  }).addTo(map);

  L.control.zoom({
    position: "bottomright"
  }).addTo(map);

  markersLayer = L.layerGroup().addTo(map);

  // Fix map size after layout
  setTimeout(() => map.invalidateSize(), 200);
}

function createMarkerIcon(type) {
  const meta = TYPE_META[type] || TYPE_META.general;
  return L.divIcon({
    className: "custom-marker",
    html: `<div class="marker-pin marker-${meta.color}"><span>${meta.icon}</span></div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 36],
    popupAnchor: [0, -36]
  });
}

function renderMarkers(barriers) {
  markersLayer.clearLayers();

  barriers.forEach(b => {
    const marker = L.marker([b.lat, b.lng], {
      icon: createMarkerIcon(b.type)
    });

    const meta = TYPE_META[b.type] || TYPE_META.general;
    const status = STATUS_META[b.status] || STATUS_META.open;

    marker.bindPopup(`
      <strong>${b.title}</strong><br>
      <span style="color:#94a3b8;font-size:12px">${meta.label} · ${status.label}</span><br>
      ${b.description.substring(0, 80)}${b.description.length > 80 ? "…" : ""}
    `);

    marker.on("click", () => {
      if (window.showDetail) window.showDetail(b);
    });

    markersLayer.addLayer(marker);
  });
}

function updateUserLocation(lat, lng) {
  userLat = lat;
  userLng = lng;

  if (userMarker) {
    userMarker.setLatLng([lat, lng]);
  } else {
    userMarker = L.circleMarker([lat, lng], {
      radius: 10,
      color: "#38bdf8",
      fillColor: "#38bdf8",
      fillOpacity: 0.9,
      weight: 3
    }).addTo(map);

    L.circle([lat, lng], {
      radius: 40,
      color: "#38bdf8",
      fillColor: "#38bdf8",
      fillOpacity: 0.15,
      weight: 1
    }).addTo(map);
  }

  map.setView([lat, lng], 16);
}

function locateUser() {
  if (!navigator.geolocation) {
    showToast("Геолокация не поддерживается");
    return;
  }

  showToast("Определяем местоположение…");

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      updateUserLocation(pos.coords.latitude, pos.coords.longitude);
      showToast("Местоположение определено");
      if (window.refreshNearby) window.refreshNearby();
    },
    (err) => {
      console.warn(err);
      showToast("Не удалось определить местоположение");
    },
    {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 30000
    }
  );
}

function getUserPosition() {
  return userLat !== null ? { lat: userLat, lng: userLng } : null;
}
