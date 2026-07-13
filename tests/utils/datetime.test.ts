import { describe, it, expect } from "vitest";
import { todaySeoulRange } from "../../src/utils/datetime.js";

describe("todaySeoulRange", () => {
  it("returns a same-day KST range with +09:00 offset", () => {
    const { from, until } = todaySeoulRange();

    expect(from).toMatch(/^\d{4}-\d{2}-\d{2}T00:00:00\+09:00$/);
    expect(until).toMatch(/^\d{4}-\d{2}-\d{2}T23:59:59\+09:00$/);
    // 같은 날짜여야 한다
    expect(from.slice(0, 10)).toBe(until.slice(0, 10));
  });

  it("computes the date in Asia/Seoul regardless of server timezone", () => {
    // 서버 TZ와 무관하게 Intl로 계산한 KST 날짜와 일치해야 한다
    const expected = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Seoul",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    expect(todaySeoulRange().from.slice(0, 10)).toBe(expected);
  });
});
