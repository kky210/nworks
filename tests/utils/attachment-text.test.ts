import { describe, it, expect } from "vitest";
import { isTextReadable, attachmentTextOrNull } from "../../src/utils/attachment-text.js";

describe("attachment-text", () => {
  describe("isTextReadable", () => {
    it("recognizes text and html extensions", () => {
      expect(isTextReadable("report.csv")).toBe(true);
      expect(isTextReadable("notes.txt")).toBe(true);
      expect(isTextReadable("data.json")).toBe(true);
      expect(isTextReadable("invite.ics")).toBe(true);
      expect(isTextReadable("page.HTML")).toBe(true);
    });

    it("rejects binary/document extensions", () => {
      expect(isTextReadable("report.pdf")).toBe(false);
      expect(isTextReadable("sheet.xlsx")).toBe(false);
      expect(isTextReadable("photo.png")).toBe(false);
      expect(isTextReadable("noext")).toBe(false);
    });
  });

  describe("attachmentTextOrNull", () => {
    it("decodes plain text attachments as UTF-8", () => {
      const buf = Buffer.from("이름,점수\n홍길동,90", "utf8");
      expect(attachmentTextOrNull("scores.csv", buf)).toBe("이름,점수\n홍길동,90");
    });

    it("cleans HTML attachments via htmlToText", () => {
      const buf = Buffer.from("<p>안녕<b>하세요</b></p>", "utf8");
      expect(attachmentTextOrNull("page.html", buf)).toBe("안녕하세요");
    });

    it("returns null for binary/unknown types", () => {
      const buf = Buffer.from([0x25, 0x50, 0x44, 0x46]); // %PDF
      expect(attachmentTextOrNull("doc.pdf", buf)).toBeNull();
    });
  });
});
