const form = document.querySelector("#filters");
const events = document.querySelector("#events");
const status = document.querySelector("#status");
const retry = document.querySelector("#retry");
const pagination = document.querySelector("#pagination");
const previous = document.querySelector("#previous");
const next = document.querySelector("#next");
const pageLabel = document.querySelector("#page-label");
const resultsHeading = document.querySelector("#results-heading");
const template = document.querySelector("#event-card");

const dateFormat = new Intl.DateTimeFormat("ru-RU", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Europe/Moscow",
});
const currencyFormat = new Intl.NumberFormat("ru-RU", {
  style: "currency",
  currency: "RUB",
  maximumFractionDigits: 0,
});

let currentPage = 1;
let activeRequest;
let filters = new FormData(form);

function createCard(event) {
  const card = template.content.cloneNode(true);
  const time = card.querySelector("time");
  time.dateTime = event.starts_at;
  time.textContent = dateFormat.format(new Date(event.starts_at));
  card.querySelector("h3").textContent = event.title;
  card.querySelector(".age").textContent = `${event.age_rating}+`;
  card.querySelector(".artist").textContent = event.artist?.name ?? "";
  card.querySelector(".venue").textContent = event.venue?.name ?? "";
  card.querySelector(".address").textContent = event.venue?.formatted_address ?? "";
  card.querySelector(".event-price").textContent =
    event.price_rub === 0 ? "Бесплатно" : currencyFormat.format(event.price_rub);
  card.querySelector("details").hidden = !event.description;
  card.querySelector(".description").textContent = event.description ?? "";
  return card;
}

async function loadEvents(page) {
  activeRequest?.abort();
  const request = new AbortController();
  activeRequest = request;
  currentPage = page;
  const query = new URLSearchParams({
    genre_code: "concert",
    status: "published",
    include: "venue,artist",
    sort: filters.get("sort"),
    page: String(page),
    page_size: "9",
  });
  const search = filters.get("q").trim();
  const price = filters.get("price");

  if (search) query.set("q", search);
  if (price !== "") query.set("price_max", price);

  status.textContent = "Загружаем концерты…";
  events.setAttribute("aria-busy", "true");
  events.replaceChildren();
  retry.hidden = true;
  pagination.hidden = true;

  try {
    const response = await fetch(`/api/v1/events?${query}`, { signal: request.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const { data, meta } = await response.json();
    if (request.signal.aborted) return;

    const totalPages = Math.ceil(meta.total / meta.page_size);
    if (page > 1 && page > totalPages) {
      await loadEvents(Math.max(totalPages, 1));
      return;
    }

    events.append(...data.map(createCard));
    status.textContent = meta.total
      ? `Найдено: ${meta.total.toLocaleString("ru-RU")}`
      : "Концерты не найдены. Попробуйте изменить условия поиска.";
    pagination.hidden = totalPages <= 1;
    previous.disabled = page <= 1;
    next.disabled = page >= totalPages;
    pageLabel.textContent = `Страница ${page} из ${totalPages}`;
  } catch {
    if (request.signal.aborted) return;
    status.textContent = "Не удалось загрузить концерты. Повторите запрос.";
    retry.hidden = false;
  } finally {
    if (activeRequest === request) events.removeAttribute("aria-busy");
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  filters = new FormData(form);
  loadEvents(1);
});

function changePage(offset) {
  resultsHeading.focus();
  loadEvents(currentPage + offset);
}

previous.addEventListener("click", () => changePage(-1));
next.addEventListener("click", () => changePage(1));
retry.addEventListener("click", () => {
  resultsHeading.focus();
  loadEvents(currentPage);
});

loadEvents(1);
