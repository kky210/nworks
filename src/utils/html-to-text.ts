/**
 * HTML 메일 본문을 사람이/LLM이 읽기 좋은 평문으로 정제한다.
 *
 * 원칙: 마크업만 걷어내고 실제 텍스트는 보존한다.
 * - script/style/head/주석 블록은 내용까지 제거 (본문이 아니므로)
 * - br/p/div/li/tr 등 구조 태그는 줄바꿈·불릿으로 변환 (구조 보존)
 * - 나머지 태그 제거 후 HTML 엔티티 디코드, 공백 정리
 *
 * 정규식 기반이라 심하게 깨진 HTML에선 드물게 잔재가 남을 수 있으므로,
 * 호출부는 원본 HTML을 별도로 보존해 두는 것을 권장한다.
 */

// 평문 vs HTML 판별용 — 알려진 HTML 태그명이 있을 때만 HTML로 간주한다.
// (평문에 섞인 <http://url> 이나 <user@host> 같은 꺾쇠 표현을 태그로 오인하지 않기 위함)
const HTML_TAG =
  /<\/?(?:html|body|head|div|p|br|span|table|tr|td|th|thead|tbody|tfoot|a|img|ul|ol|li|h[1-6]|b|i|u|strong|em|blockquote|font|style|script|noscript|title|meta|center|hr|pre|section|article|nav|header|footer|main|figure|figcaption|small|sub|sup|mark|code)\b/i;

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  copy: "©",
  reg: "®",
  trade: "™",
  hellip: "…",
  mdash: "—",
  ndash: "–",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  bull: "•",
  middot: "·",
  euro: "€",
  pound: "£",
  cent: "¢",
};

function decodeEntities(s: string): string {
  return s.replace(/&(#x?[0-9a-f]+|[a-z][a-z0-9]*);/gi, (m, ent: string) => {
    if (ent[0] === "#") {
      const isHex = ent[1] === "x" || ent[1] === "X";
      const code = isHex ? parseInt(ent.slice(2), 16) : parseInt(ent.slice(1), 10);
      if (Number.isNaN(code)) return m;
      try {
        return String.fromCodePoint(code);
      } catch {
        return m;
      }
    }
    const named = NAMED_ENTITIES[ent.toLowerCase()];
    return named ?? m;
  });
}

export function htmlToText(input: string): string {
  if (!input) return "";

  // 태그가 없으면 평문으로 간주하고 그대로 반환 (본문 손실 방지)
  if (!HTML_TAG.test(input)) return input.trim();

  let s = input;

  // 1) HTML 주석 제거 (Outlook 조건부 주석 포함)
  s = s.replace(/<!--[\s\S]*?-->/g, "");
  // 2) script/style/head/noscript/title 블록은 내용까지 제거
  s = s.replace(/<(script|style|head|noscript|title)\b[^>]*>[\s\S]*?<\/\1>/gi, "");
  // 3) <br> -> 줄바꿈
  s = s.replace(/<br\s*\/?>/gi, "\n");
  // 4) <li> -> 불릿
  s = s.replace(/<li\b[^>]*>/gi, "\n• ");
  // 5) 표 셀 경계는 공백으로 (셀이 붙지 않도록)
  s = s.replace(/<\/(td|th)>/gi, " ");
  // 6) 블록 종료 태그 -> 줄바꿈
  s = s.replace(
    /<\/(p|div|tr|h[1-6]|table|ul|ol|blockquote|section|article|header|footer|pre)>/gi,
    "\n"
  );
  // 7) 나머지 태그 제거
  s = s.replace(/<[^>]+>/g, "");
  // 8) 엔티티 디코드
  s = decodeEntities(s);
  // 9) 공백 정리 — [^\S\n] 은 줄바꿈을 제외한 모든 공백(탭·nbsp 등 포함)
  s = s
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return s;
}
