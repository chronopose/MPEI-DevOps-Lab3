const millisecondsPerDay = 24 * 60 * 60 * 1000;

const intervals = [
  { label: "Меньше суток", upper: 1 },
  { label: "1–2 суток", upper: 3 },
  { label: "3–6 суток", upper: 7 },
  { label: "7–9 суток", upper: 10 },
  { label: "10–13 суток", upper: 14 },
  { label: "14–29 суток", upper: 30 },
  { label: "30 суток и больше", upper: Infinity },
];

export function analyzeBookings(eventsById, reservations, { eventId, status } = {}) {
  const bins = intervals.map(({ label, upper }) => ({ label, upper, count: 0 }));
  const daysUntilStart = [];
  let excluded = 0;

  for (const reservation of reservations) {
    if (eventId && reservation.event_id !== eventId) continue;
    if (status && reservation.status !== status) continue;

    const event = eventsById.get(reservation.event_id);
    const difference = Date.parse(event?.starts_at) - Date.parse(reservation.booked_at);

    if (!Number.isFinite(difference) || difference < 0) {
      excluded++;
      continue;
    }

    const days = difference / millisecondsPerDay;
    const bin = bins.find(({ upper }) => days < upper);
    bin.count++;
    daysUntilStart.push(days);
  }

  daysUntilStart.sort((left, right) => left - right);
  const total = daysUntilStart.length;
  const median = total
    ? (daysUntilStart[Math.floor((total - 1) / 2)] + daysUntilStart[Math.floor(total / 2)]) / 2
    : null;

  return { bins, excluded, total, median };
}
