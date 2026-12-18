import test from "node:test";
import assert from "node:assert/strict";

import {
  canConfirmEntry,
  compareEventsForPromotion,
  compareWaitingEntries,
  getDivisionRank
} from "../utils/registrationRules.js";

test("division order is A, C, then B", () => {
  assert.deepEqual(
    ["B", "C", "A"].sort((left, right) => getDivisionRank(left) - getDivisionRank(right)),
    ["A", "C", "B"]
  );
});

test("waiting requests use submission time then id within a division", () => {
  const ordered = [
    { divisionRank: 0, submittedAt: "2027-01-01T10:00:00.002Z", _id: "c" },
    { divisionRank: 0, submittedAt: "2027-01-01T10:00:00.001Z", _id: "b" },
    { divisionRank: 0, submittedAt: "2027-01-01T10:00:00.001Z", _id: "a" },
    { divisionRank: 1, submittedAt: "2027-01-01T09:00:00.000Z", _id: "0" }
  ].sort(compareWaitingEntries);

  assert.deepEqual(ordered.map((entry) => entry._id), ["a", "b", "c", "0"]);
});

test("vacancy settlement prioritizes later closing events then ascending code", () => {
  const ordered = [
    { eventCode: "Z", closingTime: "2027-01-01T12:00:00Z" },
    { eventCode: "B", closingTime: "2027-01-01T13:00:00Z" },
    { eventCode: "A", closingTime: "2027-01-01T13:00:00Z" }
  ].sort(compareEventsForPromotion);

  assert.deepEqual(ordered.map((event) => event.eventCode), ["A", "B", "Z"]);
});

test("an entry is blocked when any member already has four confirmations", () => {
  assert.equal(canConfirmEntry(["one", "two"], new Map([["one", 3], ["two", 4]])), false);
  assert.equal(canConfirmEntry(["one", "two"], new Map([["one", 3], ["two", 3]])), true);
});
