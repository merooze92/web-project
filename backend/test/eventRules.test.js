import test from "node:test";
import assert from "node:assert/strict";

import {
  compareEventCodesDescending,
  hasWorkshopOverlapViolation
} from "../utils/eventRules.js";

test("event-code ties use descending text order", () => {
  assert.equal(compareEventCodesDescending("EVT9", "EVT10"), -1);
  assert.equal(compareEventCodesDescending("B", "A"), -1);
  assert.equal(compareEventCodesDescending("A", "A"), 0);
});

test("workshop windows that meet at a closing boundary do not overlap", () => {
  assert.equal(
    hasWorkshopOverlapViolation([
      { start: "2027-02-10T09:00:00Z", end: "2027-02-10T10:00:00Z" },
      { start: "2027-02-10T09:30:00Z", end: "2027-02-10T11:00:00Z" },
      { start: "2027-02-10T10:00:00Z", end: "2027-02-10T11:30:00Z" }
    ]),
    false
  );
});

test("workshop overlap limit rejects a third simultaneous window", () => {
  assert.equal(
    hasWorkshopOverlapViolation([
      { start: "2027-02-10T09:00:00Z", end: "2027-02-10T11:00:00Z" },
      { start: "2027-02-10T09:30:00Z", end: "2027-02-10T11:30:00Z" },
      { start: "2027-02-10T10:00:00Z", end: "2027-02-10T12:00:00Z" }
    ]),
    true
  );
});
