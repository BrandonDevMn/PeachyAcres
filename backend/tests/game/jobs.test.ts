import { describe, expect, it } from "vitest";
import { JOB_ITEMS, daysLeft, jobPay, lastExpiredDay, newJobs } from "../../src/game/jobs";
import { balance } from "../../src/shared/balance";
import { TOWNSPEOPLE } from "../../src/shared/townspeople";
import { picks } from "../helpers/session";

// docs/design/news-board.md, the pure rules.

describe("NEWS-2: a job", () => {
  it("wood, Trout, stone, in turn, from anyone in town, repeats allowed", () => {
    expect(TOWNSPEOPLE).toHaveLength(11);
    expect(newJobs(0, 0, picks(0, 10, 0))).toEqual([
      { number: 0, person: "gill", itemId: "oak-wood", quantity: 10, pay: 40 },
      { number: 1, person: "paige", itemId: "trout", quantity: 10, pay: 100 },
      { number: 2, person: "gill", itemId: "stone", quantity: 10, pay: 40 },
    ]);
    expect(newJobs(4, 1, () => 3).map((j) => [j.number, j.itemId])).toEqual([[4, "trout"], [5, "stone"]]);
  });
});

describe("NEWS-3, NEWS-4: filling and expiring", () => {
  it("only the missing ones", () => {
    expect(newJobs(9, balance.jobs.onBoard, () => 0)).toEqual([]);
    expect(newJobs(9, balance.jobs.onBoard + 1, () => 0)).toEqual([]);
  });

  it("7 days, counting the first", () => {
    expect([daysLeft(5, 5), daysLeft(5, 11)]).toEqual([7, 1]);
    expect(lastExpiredDay(12)).toBe(5); // posted on day 5: gone on day 12
  });
});

describe("NEWS-5: the pay", () => {
  it("double what a shop pays", () => {
    expect(JOB_ITEMS.map(jobPay)).toEqual([40, 100, 40]);
    expect(jobPay("trout")).toBe(balance.shops.buys.gill.trout * balance.jobs.quantity * balance.jobs.payTimes);
  });
});
