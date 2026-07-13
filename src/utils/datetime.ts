/**
 * 서버의 로컬 타임존과 무관하게 Asia/Seoul(KST) 기준 "오늘" 날짜 범위를 만든다.
 * new Date()의 로컬 Y/M/D를 쓰면 UTC 서버 등에서 자정 근처에 하루가 틀어지므로,
 * Intl로 Asia/Seoul의 달력 날짜를 직접 계산한다.
 */
export function todaySeoulRange(): { from: string; until: string } {
  // en-CA 로케일은 YYYY-MM-DD 형식으로 포맷된다
  const ymd = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  return {
    from: `${ymd}T00:00:00+09:00`,
    until: `${ymd}T23:59:59+09:00`,
  };
}
