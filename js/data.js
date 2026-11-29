// Sample data for Bishkek + user reports stored in localStorage

const SAMPLE_BARRIERS = [
  {
    id: "s1",
    lat: 42.8746,
    lng: 74.5698,
    type: "wheelchair",
    title: "Высокий бордюр у перехода",
    description: "Бордюр около 20 см, съезда нет. Сложно проехать на коляске.",
    status: "open",
    created: "2026-11-20",
    source: "sample"
  },
  {
    id: "s2",
    lat: 42.8761,
    lng: 74.6123,
    type: "good",
    title: "Пандус у ТЦ Бишкек Парк",
    description: "Широкий пологий пандус, удобные поручни.",
    status: "confirmed",
    created: "2026-11-18",
    source: "sample"
  },
  {
    id: "s3",
    lat: 42.8702,
    lng: 74.5921,
    type: "vision",
    title: "Нет тактильной плитки",
    description: "Переход через проспект Чуй без тактильных указателей.",
    status: "open",
    created: "2026-11-22",
    source: "sample"
  },
  {
    id: "s4",
    lat: 42.8689,
    lng: 74.6045,
    type: "general",
    title: "Разрушенный тротуар",
    description: "Большие ямы и выбоины на тротуаре, опасно для всех.",
    status: "confirmed",
    created: "2026-11-15",
    source: "sample"
  },
  {
    id: "s5",
    lat: 42.8795,
    lng: 74.5850,
    type: "wheelchair",
    title: "Узкая дверь в аптеку",
    description: "Дверной проём слишком узкий для коляски.",
    status: "open",
    created: "2026-11-25",
    source: "sample"
  },
  {
    id: "s6",
    lat: 42.8730,
    lng: 74.6001,
    type: "good",
    title: "Лифт в подземном переходе",
    description: "Работающий лифт, чисто, есть кнопки с шрифтом Брайля.",
    status: "confirmed",
    created: "2026-11-10",
    source: "sample"
  },
  {
    id: "s7",
    lat: 42.8812,
    lng: 74.5710,
    type: "hearing",
    title: "Нет визуального табло",
    description: "На остановке нет электронного табло с номерами маршрутов.",
    status: "open",
    created: "2026-11-21",
    source: "sample"
  },
  {
    id: "s8",
    lat: 42.8665,
    lng: 74.6180,
    type: "general",
    title: "Отсутствует освещение",
    description: "Тротуар вечером почти не освещён, опасно.",
    status: "open",
    created: "2026-11-19",
    source: "sample"
  },
  {
    id: "s9",
    lat: 42.8755,
    lng: 74.5799,
    type: "wheelchair",
    title: "Крутой съезд без поручней",
    description: "Съезд очень крутой, нет поручней, страшно спускаться.",
    status: "confirmed",
    created: "2026-11-12",
    source: "sample"
  },
  {
    id: "s10",
    lat: 42.8722,
    lng: 74.5955,
    type: "good",
    title: "Доступный туалет в кафе",
    description: "Просторный туалет с поручнями, можно заехать на коляске.",
    status: "confirmed",
    created: "2026-11-08",
    source: "sample"
  }
];

const TYPE_META = {
  wheelchair: { label: "Коляска", icon: "♿", color: "wheelchair" },
  vision:     { label: "Зрение",  icon: "👁️", color: "vision" },
  hearing:    { label: "Слух",    icon: "👂", color: "hearing" },
  general:    { label: "Общее",   icon: "⚠️", color: "general" },
  good:       { label: "Удобно",  icon: "✅", color: "good" }
};

const STATUS_META = {
  open:      { label: "Открыто",      class: "status-open" },
  confirmed: { label: "Подтверждено", class: "status-confirmed" },
  fixed:     { label: "Исправлено",   class: "status-fixed" }
};

function loadUserReports() {
  try {
    const raw = localStorage.getItem("kgvmap_reports");
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function saveUserReports(reports) {
  localStorage.setItem("kgvmap_reports", JSON.stringify(reports));
}

function getAllBarriers() {
  return [...SAMPLE_BARRIERS, ...loadUserReports()];
}

function addReport(report) {
  const reports = loadUserReports();
  reports.unshift(report);
  saveUserReports(reports);
  return report;
}

function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = x => x * Math.PI / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat/2)**2 +
            Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
            Math.sin(dLon/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}
