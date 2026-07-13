import { htmlToText } from "./html-to-text.js";

/**
 * 텍스트로 바로 읽을 수 있는 첨부 확장자.
 * (PDF·오피스 문서·이미지 등 바이너리는 여기 없음 — 별도 파서가 필요하므로 제외)
 */
const TEXT_EXTENSIONS = new Set([
  "txt",
  "text",
  "csv",
  "tsv",
  "log",
  "md",
  "markdown",
  "json",
  "xml",
  "yaml",
  "yml",
  "ics",
  "vcs",
  "vcf",
  "srt",
  "vtt",
  "ini",
  "conf",
  "cfg",
  "properties",
  "env",
]);

const HTML_EXTENSIONS = new Set(["html", "htm", "xhtml"]);

function extensionOf(filename: string): string {
  const dot = filename.lastIndexOf(".");
  return dot >= 0 ? filename.slice(dot + 1).toLowerCase() : "";
}

/** 파일명이 텍스트로 추출 가능한 확장자인지 */
export function isTextReadable(filename: string): boolean {
  const ext = extensionOf(filename);
  return TEXT_EXTENSIONS.has(ext) || HTML_EXTENSIONS.has(ext);
}

/**
 * 첨부 버퍼를 텍스트로 추출한다. 텍스트로 읽을 수 없는 형식이면 null.
 * HTML/HTM은 htmlToText로 정제해 반환한다.
 */
export function attachmentTextOrNull(filename: string, buffer: Buffer): string | null {
  const ext = extensionOf(filename);
  if (HTML_EXTENSIONS.has(ext)) {
    return htmlToText(buffer.toString("utf8"));
  }
  if (TEXT_EXTENSIONS.has(ext)) {
    return buffer.toString("utf8");
  }
  return null;
}
