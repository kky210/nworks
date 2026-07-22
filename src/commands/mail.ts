import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Command } from "commander";
import * as mailApi from "../api/mail.js";
import { output } from "../output/format.js";
import { cliError } from "../output/cli-error.js";
import { htmlToText } from "../utils/html-to-text.js";
import { attachmentTextOrNull } from "../utils/attachment-text.js";
import { sanitizeFileName } from "../utils/sanitize.js";

const sendCommand = new Command("send")
  .description("Send a mail (requires User OAuth with mail scope)")
  .requiredOption("--to <emails>", "Recipient email addresses (separate with ;)")
  .requiredOption("--subject <subject>", "Mail subject")
  .option("--body <body>", "Mail body content")
  .option("--cc <emails>", "CC email addresses (separate with ;)")
  .option("--bcc <emails>", "BCC email addresses (separate with ;)")
  .option("--content-type <type>", "Body format: html or text", "html")
  .option("--user <userId>", "Sender user ID (default: me)")
  .option("--profile <name>", "Profile name", "default")
  .option("--json", "JSON output")
  .option("--dry-run", "Print request without sending")
  .action(async (_opts, cmd: Command) => {
    const opts = cmd.optsWithGlobals();
    try {
      const sendOpts: mailApi.SendMailOptions = {
        to: opts.to as string,
        subject: opts.subject as string,
        body: opts.body as string | undefined,
        cc: opts.cc as string | undefined,
        bcc: opts.bcc as string | undefined,
        contentType: opts.contentType as "html" | "text",
        userId: (opts.user as string | undefined) ?? "me",
        profile: opts.profile as string,
      };

      if (opts.dryRun) {
        output({ dryRun: true, request: sendOpts }, opts);
        return;
      }

      await mailApi.sendMail(sendOpts);
      output({ success: true, message: "Mail sent (async)" }, opts);
    } catch (err) {
      cliError(err, opts, "mail");
    }
  });

const listCommand = new Command("list")
  .description("List mails in a folder (requires User OAuth with mail or mail.read scope)")
  .option("--folder <folderId>", "Folder ID (default: 0 = inbox)", "0")
  .option("--count <n>", "Items per page (default: 30)", "30")
  .option("--cursor <cursor>", "Pagination cursor")
  .option("--unread", "Show unread mails only", false)
  .option("--user <userId>", "Target user ID (default: me)")
  .option("--profile <name>", "Profile name", "default")
  .option("--json", "JSON output")
  .action(async (_opts, cmd: Command) => {
    const opts = cmd.optsWithGlobals();
    try {
      const result = await mailApi.listMails(
        parseInt(opts.folder as string, 10),
        (opts.user as string | undefined) ?? "me",
        parseInt(opts.count as string, 10),
        opts.cursor as string | undefined,
        opts.unread as boolean,
        opts.profile as string
      );

      const mails = result.mails.map((m) => ({
        mailId: m.mailId,
        from: m.from.email,
        subject: m.subject,
        date: m.receivedTime,
        status: m.status,
        attachments: m.attachCount ?? 0,
      }));

      output(
        {
          mails,
          count: mails.length,
          totalCount: result.totalCount,
          unreadCount: result.unreadCount,
          folderName: result.folderName,
          nextCursor: result.responseMetaData?.nextCursor ?? null,
        },
        opts
      );
    } catch (err) {
      cliError(err, opts, "mail");
    }
  });

const readCommand = new Command("read")
  .description("Read a specific mail (requires User OAuth with mail or mail.read scope)")
  .requiredOption("--id <mailId>", "Mail ID")
  .option("--html", "Output the raw HTML body instead of cleaned text", false)
  .option("--user <userId>", "Target user ID (default: me)")
  .option("--profile <name>", "Profile name", "default")
  .option("--json", "JSON output")
  .action(async (_opts, cmd: Command) => {
    const opts = cmd.optsWithGlobals();
    try {
      const result = await mailApi.readMail(
        parseInt(opts.id as string, 10),
        (opts.user as string | undefined) ?? "me",
        opts.profile as string
      );

      const mail = result.mail;
      const rawBody = mail.body;
      const wantHtml = opts.html as boolean;

      output(
        {
          mailId: mail.mailId,
          from: mail.from,
          to: mail.to,
          cc: mail.cc ?? [],
          subject: mail.subject,
          body: wantHtml ? rawBody : htmlToText(rawBody),
          // JSON 출력 시 원본 HTML도 함께 실어 손실 없이 스크립팅 가능하게 한다
          ...(opts.json && !wantHtml ? { bodyHtml: rawBody } : {}),
          date: mail.receivedTime,
          attachments: result.attachments?.map((a) => ({
            id: a.attachmentId,
            filename: a.filename,
            contentType: a.contentType,
            size: a.size,
          })) ?? [],
        },
        opts
      );
    } catch (err) {
      cliError(err, opts, "mail");
    }
  });

const attachmentCommand = new Command("attachment")
  .description("Download or read a mail attachment (requires User OAuth with mail or mail.read scope)")
  .requiredOption("--id <mailId>", "Mail ID")
  .requiredOption("--attachment <attachmentId>", "Attachment ID (from `mail read`)")
  .option("--out <dir>", "Save to this directory instead of printing text")
  .option("--user <userId>", "Target user ID (default: me)")
  .option("--profile <name>", "Profile name", "default")
  .option("--json", "JSON output")
  .action(async (_opts, cmd: Command) => {
    const opts = cmd.optsWithGlobals();
    try {
      const { filename, buffer } = await mailApi.downloadAttachment(
        parseInt(opts.id as string, 10),
        parseInt(opts.attachment as string, 10),
        (opts.user as string | undefined) ?? "me",
        opts.profile as string
      );

      // --out: 파일로 저장 (바이너리 안전)
      if (opts.out) {
        const outPath = join(opts.out as string, sanitizeFileName(filename));
        await writeFile(outPath, buffer);
        output(
          { success: true, filename, path: outPath, size: buffer.length },
          opts
        );
        return;
      }

      // 기본: 텍스트로 추출 가능하면 본문 출력, 아니면 저장 안내
      const text = attachmentTextOrNull(filename, buffer);
      if (text !== null) {
        output({ filename, size: buffer.length, text }, opts);
      } else {
        output(
          {
            filename,
            size: buffer.length,
            binary: true,
            message: "Binary attachment — cannot extract text. Save it with --out <dir>.",
          },
          opts
        );
      }
    } catch (err) {
      cliError(err, opts, "mail");
    }
  });

export const mailCommand = new Command("mail")
  .description("Mail operations (requires User OAuth with mail scope)")
  .addCommand(sendCommand)
  .addCommand(listCommand)
  .addCommand(readCommand)
  .addCommand(attachmentCommand);
