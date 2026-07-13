import { describe, it, expect } from "vitest";
import { htmlToText } from "../../src/utils/html-to-text.js";

describe("htmlToText", () => {
  it("preserves visible text while removing markup", () => {
    const html =
      '<div style="font:14px"><p>안녕하세요, <b>홍길동</b>님</p><p>결제가 완료됐습니다.</p></div>';
    const out = htmlToText(html);
    expect(out).toContain("안녕하세요, 홍길동님");
    expect(out).toContain("결제가 완료됐습니다.");
    expect(out).not.toContain("<");
    expect(out).not.toContain("font:14px");
  });

  it("drops script and style content entirely", () => {
    const html =
      "<style>.x{color:red}</style><p>본문 텍스트</p><script>alert('hi')</script>";
    const out = htmlToText(html);
    expect(out).toBe("본문 텍스트");
    expect(out).not.toContain("color:red");
    expect(out).not.toContain("alert");
  });

  it("removes HTML comments including Outlook conditionals", () => {
    const html = "<!--[if mso]><table><tr><td><![endif]--><p>실내용</p>";
    expect(htmlToText(html)).toBe("실내용");
  });

  it("converts <br> and block tags to newlines", () => {
    const html = "<p>첫 줄</p><p>둘째 줄</p>line1<br>line2";
    const out = htmlToText(html);
    expect(out).toBe("첫 줄\n둘째 줄\nline1\nline2");
  });

  it("renders list items as bullets", () => {
    const html = "<ul><li>사과</li><li>바나나</li></ul>";
    const out = htmlToText(html);
    expect(out).toContain("• 사과");
    expect(out).toContain("• 바나나");
  });

  it("separates table cells with spaces", () => {
    const html = "<table><tr><td>A</td><td>B</td></tr></table>";
    expect(htmlToText(html)).toBe("A B");
  });

  it("decodes named and numeric entities", () => {
    const html = "<p>a&nbsp;&amp;&nbsp;b &lt;tag&gt; &#48;&#x31; &rsquo;</p>";
    const out = htmlToText(html);
    expect(out).toContain("a & b");
    expect(out).toContain("<tag>");
    expect(out).toContain("01");
    expect(out).toContain("’");
  });

  it("collapses non-breaking spaces and excess whitespace", () => {
    // 같은 단락 내 nbsp 여러 개는 공백 1개로
    expect(htmlToText("<p>x&nbsp;&nbsp;&nbsp;y</p>")).toBe("x y");
    // 단락 사이는 빈 줄 하나로 정규화 (3+ 줄바꿈 -> 2)
    expect(htmlToText("<p>x</p>\n\n\n<p>z</p>")).toBe("x\n\nz");
  });

  it("passes plain text through unchanged (no tags)", () => {
    const text = "그냥 평문입니다. 특별한 마크업 없음.";
    expect(htmlToText(text)).toBe(text);
  });

  it("does not treat angle-bracketed URLs/emails in plain text as tags", () => {
    const text = "문의: <mailto:kky210@gmail.com> 또는 <http://example.com>";
    expect(htmlToText(text)).toBe(text);
  });

  it("returns empty string for empty input", () => {
    expect(htmlToText("")).toBe("");
  });
});
