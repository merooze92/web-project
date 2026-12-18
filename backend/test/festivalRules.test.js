import test from "node:test";
import assert from "node:assert/strict";

import {
  getEventState,
  getEventWindowEnd,
  getFestivalEnd,
  getFestivalStart,
  hasMinutePrecision,
  validateEventDates
} from "../utils/festivalRules.js";

test("festival boundaries use Pakistan calendar dates and span three days", () => {
  const firstDate = new Date("2027-02-10T00:00:00+05:00");
  const start = getFestivalStart(firstDate);

  assert.equal(start.toISOString(), "2027-02-09T19:00:00.000Z");
  assert.equal(
    getFestivalEnd(start).toISOString(),
    "2027-02-12T19:00:00.000Z"
  );
});

test("event windows must stay on the first festival day and end before midnight", () => {
  const firstDate = new Date("2027-02-10T00:00:00+05:00");
  const start = getFestivalStart(firstDate);
  const end = getEventWindowEnd(start);

  assert.equal(
    validateEventDates(
      "2027-02-10T09:00:00+05:00",
      "2027-02-10T23:59:00+05:00",
      firstDate
    ),
    null
  );
  assert.match(
    validateEventDates(
      "2027-02-10T09:00:00+05:00",
      end,
      firstDate
    ),
    /before midnight/
  );
  assert.match(
    validateEventDates(
      "2027-02-11T09:00:00+05:00",
      "2027-02-11T10:00:00+05:00",
      firstDate
    ),
    /before midnight/
  );
});

test("event state changes exactly at opening and closing instants", () => {
  const event = {
    openingTime: new Date("2027-02-10T09:00:00+05:00"),
    closingTime: new Date("2027-02-10T10:00:00+05:00")
  };

  assert.equal(getEventState(event, new Date("2027-02-10T08:59:00+05:00")), "Upcoming");
  assert.equal(getEventState(event, event.openingTime), "Open");
  assert.equal(getEventState(event, new Date("2027-02-10T09:59:00+05:00")), "Open");
  assert.equal(getEventState(event, event.closingTime), "Closed");
});

test("minute precision rejects seconds and milliseconds", () => {
  assert.equal(hasMinutePrecision(new Date("2027-02-10T09:00:00.000Z")), true);
  assert.equal(hasMinutePrecision(new Date("2027-02-10T09:00:01.000Z")), false);
});
