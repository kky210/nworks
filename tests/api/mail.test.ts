import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("../../src/auth/token-user.js", () => ({
  getValidUserToken: vi.fn().mockResolvedValue("test-token"),
}));

const { downloadAttachment } = await import("../../src/api/mail.js");

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

describe("mail API — downloadAttachment", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("decodes base64 data to a Buffer and hits the attachment endpoint", async () => {
    const original = "이름,점수\n홍길동,90";
    const base64 = Buffer.from(original, "utf8").toString("base64");
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: base64, filename: "scores.csv" }));

    const { filename, buffer } = await downloadAttachment(1234, 5, "me");

    expect(filename).toBe("scores.csv");
    expect(buffer.toString("utf8")).toBe(original);
    const url = fetchMock.mock.calls[0][0] as string;
    expect(url).toContain("/users/me/mail/1234/attachments/5");
  });

  it("falls back to a generated filename when none is returned", async () => {
    const base64 = Buffer.from("hi", "utf8").toString("base64");
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: base64 }));

    const { filename } = await downloadAttachment(1, 9, "me");
    expect(filename).toBe("attachment-9");
  });

  it("throws when the response has no data field", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ filename: "x.pdf" }));
    await expect(downloadAttachment(1, 2, "me")).rejects.toThrow(/no data/i);
  });
});
