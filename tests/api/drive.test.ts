import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// getValidUserToken을 목킹해 실제 토큰 로딩을 우회
vi.mock("../../src/auth/token-user.js", () => ({
  getValidUserToken: vi.fn().mockResolvedValue("test-token"),
}));

const { listSharedDrives, listSharedDriveFiles, downloadSharedDriveFile } =
  await import("../../src/api/drive.js");

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    headers: { get: () => null },
  } as unknown as Response;
}

function redirectResponse(location: string): Response {
  return {
    ok: false,
    status: 302,
    headers: { get: (h: string) => (h.toLowerCase() === "location" ? location : null) },
  } as unknown as Response;
}

function binaryResponse(payload: Buffer, disposition?: string): Response {
  return {
    ok: true,
    status: 200,
    arrayBuffer: async () => Uint8Array.from(payload).buffer,
    headers: {
      get: (h: string) =>
        h.toLowerCase() === "content-disposition" ? disposition ?? null : null,
    },
  } as unknown as Response;
}

describe("drive API — shared drives", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("listSharedDrives", () => {
    it("returns shared drives and hits /sharedrives", async () => {
      fetchMock.mockResolvedValueOnce(
        jsonResponse({
          sharedDrives: [
            { sharedriveId: "sd-1", name: "팀 공유", permissionType: "READ_WRITE" },
          ],
          responseMetaData: {},
        })
      );

      const result = await listSharedDrives();

      expect(result.sharedDrives).toHaveLength(1);
      expect(result.sharedDrives[0]).toMatchObject({
        sharedriveId: "sd-1",
        name: "팀 공유",
        permissionType: "READ_WRITE",
      });
      const url = fetchMock.mock.calls[0][0] as string;
      expect(url).toContain("/sharedrives");
      expect(url).toContain("count=100");
    });

    it("falls back to sharedriveName and tolerates the 'sharedrives' key", async () => {
      fetchMock.mockResolvedValueOnce(
        jsonResponse({ sharedrives: [{ sharedriveId: "sd-2", sharedriveName: "Legacy" }] })
      );

      const result = await listSharedDrives();

      expect(result.sharedDrives[0]).toMatchObject({ sharedriveId: "sd-2", name: "Legacy" });
    });
  });

  describe("listSharedDriveFiles", () => {
    it("lists root files at /sharedrives/{id}/files", async () => {
      fetchMock.mockResolvedValueOnce(
        jsonResponse({
          files: [{ fileId: "f1", fileName: "a.txt" }],
          responseMetaData: { nextCursor: "C2" },
        })
      );

      const result = await listSharedDriveFiles("sd-1");

      expect(result.files).toHaveLength(1);
      expect(result.responseMetaData?.nextCursor).toBe("C2");
      const url = fetchMock.mock.calls[0][0] as string;
      expect(url).toContain("/sharedrives/sd-1/files");
      expect(url).not.toContain("/children");
    });

    it("lists folder children at /files/{folderId}/children", async () => {
      fetchMock.mockResolvedValueOnce(jsonResponse({ files: [] }));

      await listSharedDriveFiles("sd-1", "folder-9");

      const url = fetchMock.mock.calls[0][0] as string;
      expect(url).toContain("/sharedrives/sd-1/files/folder-9/children");
    });
  });

  describe("downloadSharedDriveFile", () => {
    it("follows the redirect and returns the buffer + filename", async () => {
      const payload = Buffer.from("hello shared drive");
      fetchMock
        .mockResolvedValueOnce(redirectResponse("https://storage.worksmobile.com/dl/xyz"))
        .mockResolvedValueOnce(binaryResponse(payload, 'attachment; filename="report.pdf"'));

      const result = await downloadSharedDriveFile("sd-1", "f1");

      expect(result.buffer.toString()).toBe("hello shared drive");
      expect(result.fileName).toBe("report.pdf");

      const firstUrl = fetchMock.mock.calls[0][0] as string;
      expect(firstUrl).toContain("/sharedrives/sd-1/files/f1/download");
      const secondUrl = fetchMock.mock.calls[1][0] as string;
      expect(secondUrl).toBe("https://storage.worksmobile.com/dl/xyz");
    });

    it("rejects a redirect to an untrusted host (SSRF guard)", async () => {
      fetchMock.mockResolvedValueOnce(redirectResponse("https://evil.example.com/dl"));

      await expect(downloadSharedDriveFile("sd-1", "f1")).rejects.toThrow(/untrusted host/);
    });
  });
});
