export type GuestMessageLanguage = 'en' | 'ko';

/** Guest hand-off message templates (v3.2). The link is the current day's #plan= URL. */
export function guestMessage(language: GuestMessageLanguage, url: string): string {
  if (language === 'ko') {
    return `안녕하세요! 서울 일정을 Korea PlanCheck로 한 번 더 확인했어요 (무료·로그인 없음). 링크를 열면 일정과 휴관일·입장 마감·이동 시간을 바로 보여 줍니다: ${url} — 운영시간은 2026년 12월 공식 출처 기준이며, 방문 전 각 안내의 공식 링크를 꼭 확인해 주세요.`;
  }
  return `Hi! I checked your Seoul day with Korea PlanCheck (free, no login). Tap this link — it opens your plan and shows any closures, last-entry times or tight transfers: ${url} — Hours were verified in Dec 2026 from official sources; please confirm at the official link in each receipt before you go.`;
}

/** Copy text to the clipboard without any external dependency. */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the legacy path
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = typeof document.execCommand === 'function' ? document.execCommand('copy') : false;
    area.remove();
    return ok;
  } catch {
    return false;
  }
}
