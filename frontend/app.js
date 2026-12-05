import { analyzeBookings } from "./analytics.js";

const eventFilter = document.querySelector("#event-filter");
const statusFilter = document.querySelector("#status-filter");
const statusMessage = document.querySelector("#status");
const retry = document.querySelector("#retry");
const report = document.querySelector("#report");
const binsTable = document.querySelector("#bins");
const binTemplate = document.querySelector("#bin-row");

const countFormat = new Intl.NumberFormat("ru-RU");
const daysFormat = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 });
const percentFormat = new Intl.NumberFormat("ru-RU", {
  style: "percent",
  maximumFractionDigits: 1,
});
const dateFormat = new Intl.DateTimeFormat("ru-RU", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Moscow",
});

let eventsById;
let reservations;

async function getAllPages(resource) {
  const records = [];
  for (let page = 1; ; page++) {
    const response = await fetch(`/api/v1/${resource}?page=${page}&page_size=100`, {
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${resource}`);

    const { data, meta } = await response.json();
    records.push(...data);
    if (!data.length || meta.page * meta.page_size >= meta.total) return records;
  }
}

function createBinRow(bin, total) {
  const row = binTemplate.content.cloneNode(true);
  const share = total ? bin.count / total : 0;
  row.querySelector("th").textContent = bin.label;
  row.querySelector(".bar").style.width = `${share * 100}%`;
  row.querySelector(".percent").textContent = percentFormat.format(share);
  row.querySelector(".count").textContent = countFormat.format(bin.count);
  return row;
}

function renderReport() {
  const { bins, total, median, excluded } = analyzeBookings(eventsById, reservations, {
    eventId: eventFilter.value,
    status: statusFilter.value,
  });

  document.querySelector("#total").textContent = countFormat.format(total);
  document.querySelector("#median").textContent = median === null ? "—" : daysFormat.format(median);
  document.querySelector("#excluded").textContent = countFormat.format(excluded);
  binsTable.replaceChildren(...bins.map((bin) => createBinRow(bin, total)));
  statusMessage.textContent = total ? "" : "Для выбранных условий нет бронирований до начала события.";
  report.hidden = false;
}

async function loadReport() {
  eventFilter.disabled = true;
  statusFilter.disabled = true;
  retry.hidden = true;
  statusMessage.textContent = "Загружаем события и бронирования…";

  try {
    const [events, bookings] = await Promise.all([getAllPages("events"), getAllPages("reservations")]);
    eventsById = new Map(events.map((event) => [event.id, event]));
    reservations = bookings;

    eventFilter.length = 1;
    for (const event of events) {
      const startsAt = dateFormat.format(new Date(event.starts_at));
      eventFilter.add(new Option(`${event.title} · ${startsAt}`, event.id));
    }
    eventFilter.disabled = false;
    statusFilter.disabled = false;
    renderReport();
  } catch {
    report.hidden = true;
    statusMessage.textContent = "Не удалось загрузить данные. Попробуйте ещё раз.";
    retry.hidden = false;
  }
}

eventFilter.addEventListener("change", renderReport);
statusFilter.addEventListener("change", renderReport);
retry.addEventListener("click", loadReport);
loadReport();
