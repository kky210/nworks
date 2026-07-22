import { Command } from "commander";
import * as calendarApi from "../api/calendar.js";
import { output } from "../output/format.js";
import { cliError } from "../output/cli-error.js";
import { todaySeoulRange } from "../utils/datetime.js";

const listCommand = new Command("list")
  .description("List calendar events across all calendars (requires User OAuth with calendar.read or calendar scope)")
  .option("--user <userId>", "Target user ID (default: me)")
  .option("--from <dateTime>", "Start (YYYY-MM-DDThh:mm:ss+09:00, default: today 00:00)")
  .option("--until <dateTime>", "End (YYYY-MM-DDThh:mm:ss+09:00, default: today 23:59)")
  .option("--calendar <calendarId>", "Only this calendar (default: all calendars)")
  .option("--profile <name>", "Profile name", "default")
  .option("--json", "JSON output")
  .action(async (_opts, cmd: Command) => {
    const opts = cmd.optsWithGlobals();
    try {
      const defaults = todaySeoulRange();
      const from = (opts.from as string | undefined) ?? defaults.from;
      const until = (opts.until as string | undefined) ?? defaults.until;
      const userId = (opts.user as string | undefined) ?? "me";
      const profile = opts.profile as string;
      const calendarId = opts.calendar as string | undefined;

      const fmt = (c: calendarApi.CalendarEvent) => ({
        eventId: c.eventId,
        summary: c.summary,
        start: c.start.dateTime
          ? `${c.start.dateTime} (${c.start.timeZone ?? ""})`
          : c.start.date ?? "",
        end: c.end.dateTime
          ? `${c.end.dateTime} (${c.end.timeZone ?? ""})`
          : c.end.date ?? "",
        location: c.location ?? "",
      });

      if (calendarId) {
        // 단일 캘린더 조회
        const result = await calendarApi.listEventsInCalendar(
          calendarId,
          from,
          until,
          userId,
          profile
        );
        const events = result.events.flatMap((e) =>
          e.eventComponents.map((c) => ({ ...fmt(c), calendar: calendarId }))
        );
        output({ events, count: events.length }, opts);
        return;
      }

      // 기본: 모든 캘린더 집계
      const { events: raw, calendarCount, skippedCalendars } =
        await calendarApi.listAllEvents(from, until, userId, profile);
      const events = raw.map((c) => ({ ...fmt(c), calendar: c.calendarName }));

      output(
        { events, count: events.length, calendarCount, skippedCalendars },
        opts
      );
    } catch (err) {
      cliError(err, opts, "calendar");
    }
  });

const calendarsCommand = new Command("calendars")
  .description("List the user's calendars and their IDs (requires User OAuth with calendar.read or calendar scope)")
  .option("--user <userId>", "Target user ID (default: me)")
  .option("--profile <name>", "Profile name", "default")
  .option("--json", "JSON output")
  .action(async (_opts, cmd: Command) => {
    const opts = cmd.optsWithGlobals();
    try {
      const userId = (opts.user as string | undefined) ?? "me";
      const calendars = await calendarApi.listCalendars(
        userId,
        opts.profile as string
      );
      const list = calendars.map((c) => ({
        calendarId: c.calendarId,
        name: c.calendarName,
      }));
      output({ calendars: list, count: list.length }, opts);
    } catch (err) {
      cliError(err, opts, "calendar");
    }
  });

const createCommand = new Command("create")
  .description("Create a calendar event (requires User OAuth with calendar scope)")
  .requiredOption("--title <title>", "Event title (summary)")
  .requiredOption("--start <dateTime>", "Start (YYYY-MM-DDThh:mm:ss)")
  .requiredOption("--end <dateTime>", "End (YYYY-MM-DDThh:mm:ss)")
  .option("--tz <timeZone>", "Time zone (default: Asia/Seoul)", "Asia/Seoul")
  .option("--description <text>", "Event description")
  .option("--location <place>", "Event location")
  .option("--attendees <emails>", "Attendee emails (comma-separated)")
  .option("--notify", "Send notification to attendees")
  .option("--user <userId>", "Target user ID (default: me)")
  .option("--profile <name>", "Profile name", "default")
  .option("--json", "JSON output")
  .action(async (_opts, cmd: Command) => {
    const opts = cmd.optsWithGlobals();
    try {
      const attendees = opts.attendees
        ? (opts.attendees as string).split(",").map((e: string) => ({ email: e.trim() }))
        : undefined;

      const result = await calendarApi.createEvent({
        summary: opts.title as string,
        start: opts.start as string,
        end: opts.end as string,
        timeZone: opts.tz as string,
        description: opts.description as string | undefined,
        location: opts.location as string | undefined,
        attendees,
        sendNotification: (opts.notify as boolean | undefined) ?? false,
        userId: (opts.user as string | undefined) ?? "me",
        profile: opts.profile as string,
      });

      const event = result.eventComponents?.[0];
      const fmt = (t?: { dateTime?: string; timeZone?: string }) =>
        t?.dateTime ? `${t.dateTime} (${t.timeZone ?? ""})` : "";
      output(
        {
          success: true,
          eventId: event?.eventId,
          summary: event?.summary,
          start: fmt(event?.start),
          end: fmt(event?.end),
        },
        opts
      );
    } catch (err) {
      cliError(err, opts, "calendar");
    }
  });

const updateCommand = new Command("update")
  .description("Update a calendar event (requires User OAuth with calendar scope)")
  .requiredOption("--id <eventId>", "Event ID")
  .option("--title <title>", "New title (summary)")
  .option("--start <dateTime>", "New start (YYYY-MM-DDThh:mm:ss)")
  .option("--end <dateTime>", "New end (YYYY-MM-DDThh:mm:ss)")
  .option("--tz <timeZone>", "Time zone (default: Asia/Seoul)", "Asia/Seoul")
  .option("--description <text>", "New description")
  .option("--location <place>", "New location")
  .option("--attendees <emails>", "Attendee emails (comma-separated)")
  .option("--notify", "Send notification to attendees")
  .option("--user <userId>", "Target user ID (default: me)")
  .option("--profile <name>", "Profile name", "default")
  .option("--json", "JSON output")
  .action(async (_opts, cmd: Command) => {
    const opts = cmd.optsWithGlobals();
    try {
      const hasUpdate =
        opts.title || opts.start || opts.end || opts.description || opts.location || opts.attendees;
      if (!hasUpdate) {
        throw new Error("Specify at least one of: --title, --start, --end, --description, --location, --attendees");
      }

      const attendees = opts.attendees
        ? (opts.attendees as string).split(",").map((e: string) => ({ email: e.trim() }))
        : undefined;

      await calendarApi.updateEvent({
        eventId: opts.id as string,
        summary: opts.title as string | undefined,
        start: opts.start as string | undefined,
        end: opts.end as string | undefined,
        timeZone: opts.tz as string,
        description: opts.description as string | undefined,
        location: opts.location as string | undefined,
        attendees,
        sendNotification: (opts.notify as boolean | undefined) ?? false,
        userId: (opts.user as string | undefined) ?? "me",
        profile: opts.profile as string,
      });

      output(
        { success: true, eventId: opts.id, message: "Event updated" },
        opts
      );
    } catch (err) {
      cliError(err, opts, "calendar");
    }
  });

const deleteCommand = new Command("delete")
  .description("Delete a calendar event (requires User OAuth with calendar scope)")
  .requiredOption("--id <eventId>", "Event ID")
  .option("--notify", "Send notification to attendees")
  .option("--user <userId>", "Target user ID (default: me)")
  .option("--profile <name>", "Profile name", "default")
  .option("--json", "JSON output")
  .action(async (_opts, cmd: Command) => {
    const opts = cmd.optsWithGlobals();
    try {
      await calendarApi.deleteEvent(
        opts.id as string,
        (opts.user as string | undefined) ?? "me",
        (opts.notify as boolean | undefined) ?? false,
        opts.profile as string
      );
      output({ success: true, eventId: opts.id, message: "Event deleted" }, opts);
    } catch (err) {
      cliError(err, opts, "calendar");
    }
  });

export const calendarCommand = new Command("calendar")
  .description("Calendar operations (requires User OAuth)")
  .addCommand(listCommand)
  .addCommand(calendarsCommand)
  .addCommand(createCommand)
  .addCommand(updateCommand)
  .addCommand(deleteCommand);
