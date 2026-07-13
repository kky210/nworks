import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// getValidUserToken을 목킹해 실제 토큰 로딩을 우회
vi.mock("../../src/auth/token-user.js", () => ({
  getValidUserToken: vi.fn().mockResolvedValue("test-token"),
}));

const {
  listCalendars,
  listEventsInCalendar,
  listAllEvents,
} = await import("../../src/api/calendar.js");

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

describe("calendar API — multi-calendar", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("listCalendars", () => {
    it("returns calendars from calendar-personals", async () => {
      fetchMock.mockResolvedValueOnce(
        jsonResponse({
          calendarPersonals: [
            { calendarId: "cal-1", calendarName: "개인" },
            { calendarId: "cal-2", calendarName: "팀" },
          ],
          responseMetaData: {},
        })
      );

      const calendars = await listCalendars();

      expect(calendars).toHaveLength(2);
      expect(calendars[0]).toMatchObject({ calendarId: "cal-1", calendarName: "개인" });
      const url = fetchMock.mock.calls[0][0] as string;
      expect(url).toContain("/users/me/calendar-personals");
      expect(url).toContain("count=50");
    });

    it("follows nextCursor pagination to the end", async () => {
      fetchMock
        .mockResolvedValueOnce(
          jsonResponse({
            calendarPersonals: [{ calendarId: "cal-1", calendarName: "A" }],
            responseMetaData: { nextCursor: "CURSOR2" },
          })
        )
        .mockResolvedValueOnce(
          jsonResponse({
            calendarPersonals: [{ calendarId: "cal-2", calendarName: "B" }],
            responseMetaData: {},
          })
        );

      const calendars = await listCalendars();

      expect(calendars.map((c) => c.calendarId)).toEqual(["cal-1", "cal-2"]);
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(fetchMock.mock.calls[1][0]).toContain("cursor=CURSOR2");
    });
  });

  describe("listEventsInCalendar", () => {
    it("queries the specific calendar's events endpoint", async () => {
      fetchMock.mockResolvedValueOnce(
        jsonResponse({
          events: [{ eventComponents: [{ eventId: "e1", summary: "회의", start: {}, end: {} }] }],
        })
      );

      const result = await listEventsInCalendar(
        "cal-1",
        "2026-07-13T00:00:00+09:00",
        "2026-07-13T23:59:59+09:00"
      );

      expect(result.events).toHaveLength(1);
      const url = fetchMock.mock.calls[0][0] as string;
      expect(url).toContain("/users/me/calendars/cal-1/events");
      expect(url).toContain("fromDateTime=");
    });
  });

  describe("listAllEvents", () => {
    it("aggregates events across all calendars, tagging each with its calendar", async () => {
      fetchMock
        // 1) calendar-personals
        .mockResolvedValueOnce(
          jsonResponse({
            calendarPersonals: [
              { calendarId: "cal-1", calendarName: "개인" },
              { calendarId: "cal-2", calendarName: "팀" },
            ],
            responseMetaData: {},
          })
        )
        // 2) events for cal-1
        .mockResolvedValueOnce(
          jsonResponse({
            events: [{ eventComponents: [{ eventId: "e1", summary: "점심", start: {}, end: {} }] }],
          })
        )
        // 3) events for cal-2
        .mockResolvedValueOnce(
          jsonResponse({
            events: [{ eventComponents: [{ eventId: "e2", summary: "스탠드업", start: {}, end: {} }] }],
          })
        );

      const { events, calendarCount, skippedCalendars } = await listAllEvents(
        "2026-07-13T00:00:00+09:00",
        "2026-07-13T23:59:59+09:00"
      );

      expect(calendarCount).toBe(2);
      expect(skippedCalendars).toEqual([]);
      expect(events).toHaveLength(2);
      const byId = Object.fromEntries(events.map((e) => [e.eventId, e]));
      expect(byId["e1"].calendarName).toBe("개인");
      expect(byId["e2"].calendarName).toBe("팀");
    });

    it("skips a calendar whose events request fails, keeping the rest", async () => {
      fetchMock
        .mockResolvedValueOnce(
          jsonResponse({
            calendarPersonals: [
              { calendarId: "cal-1", calendarName: "개인" },
              { calendarId: "cal-2", calendarName: "권한없음" },
            ],
            responseMetaData: {},
          })
        )
        .mockResolvedValueOnce(
          jsonResponse({
            events: [{ eventComponents: [{ eventId: "e1", summary: "OK", start: {}, end: {} }] }],
          })
        )
        .mockResolvedValueOnce(jsonResponse({ code: "FORBIDDEN", description: "no access" }, 403));

      const { events, calendarCount, skippedCalendars } = await listAllEvents(
        "2026-07-13T00:00:00+09:00",
        "2026-07-13T23:59:59+09:00"
      );

      expect(calendarCount).toBe(2);
      expect(events.map((e) => e.eventId)).toEqual(["e1"]);
      expect(skippedCalendars).toEqual(["권한없음"]);
    });

    it("falls back to the default calendar when calendar list fails", async () => {
      fetchMock
        // calendar-personals fails
        .mockResolvedValueOnce(jsonResponse({ code: "ERROR", description: "boom" }, 500))
        // default calendar events
        .mockResolvedValueOnce(
          jsonResponse({
            events: [{ eventComponents: [{ eventId: "d1", summary: "기본", start: {}, end: {} }] }],
          })
        );

      const { events, calendarCount } = await listAllEvents(
        "2026-07-13T00:00:00+09:00",
        "2026-07-13T23:59:59+09:00"
      );

      expect(calendarCount).toBe(0);
      expect(events.map((e) => e.eventId)).toEqual(["d1"]);
      expect(fetchMock.mock.calls[1][0]).toContain("/users/me/calendar/events");
    });
  });
});
