const DAY = 24 * 60 * 60 * 1000;
const PAKISTAN_OFFSET = 5 * 60 * 60 * 1000;

export const getPakistanDate = (date) =>
  new Date(date.getTime() + PAKISTAN_OFFSET).toISOString().slice(0, 10);

export const getFestivalStart = (firstDate) =>
  new Date(`${getPakistanDate(new Date(firstDate))}T00:00:00+05:00`);

export const getFestivalEnd = (festivalStart) =>
  new Date(festivalStart.getTime() + 3 * DAY);

export const getEventWindowEnd = (festivalStart) =>
  new Date(festivalStart.getTime() + DAY);

export const hasMinutePrecision = (date) =>
  date.getSeconds() === 0 && date.getMilliseconds() === 0;

export const getEventState = (event, festivalClock) => {
  if (festivalClock < event.openingTime) return "Upcoming";
  if (festivalClock < event.closingTime) return "Open";
  return "Closed";
};

export const validateEventDates = (openingTime, closingTime, firstDate) => {
  const opening = new Date(openingTime);
  const closing = new Date(closingTime);

  if (
    Number.isNaN(opening.getTime()) ||
    Number.isNaN(closing.getTime())
  ) {
    return "Invalid event date or time.";
  }

  if (closing <= opening) {
    return "Closing time must be after opening time.";
  }

  const start = getFestivalStart(firstDate);
  const end = getEventWindowEnd(start);

  if (opening < start || closing >= end) {
    return "Event must close before midnight on the first festival day.";
  }

  return null;
};
