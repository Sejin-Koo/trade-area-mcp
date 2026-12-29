// 행정구역 개편 — 옛 이름·옛 코드를 지금 것으로 바꾼다(인허가 주소 필터·상가정보 시군구코드 공용).
//
// 왜: 인허가 주소와 상가정보 코드는 과거 자료까지 새 이름·새 코드로만 남아 있어, 옛 이름·옛 코드로 부르면
// **오류 없이 0건**이다. 2026-10-28에 광주·전남 통합만 넣고 다른 개편(강원·전북·인천·군위)을 확인하지 않아
// 두 달 뒤 같은 원인의 0건이 다시 나왔다(2026-12-28). 개편이 생기면 이 파일의 표에 더한다 —
// 같은 표가 market-macro-mcp/lib/rtms.js에도 있으니 함께 고친다.
//
// 실측(2026-12-28): 약국 — 강원도 춘천시 0 / 강원특별자치도 춘천시 238, 인천 중구 0 / 제물포구 157·영종구 82,
//   인천 남구 0 / 미추홀구 427, 경북 군위군 0 / 대구 군위군 16, 인천 검단구 200.
//   상가정보 시군구코드 — 28110·28260·29170·42110·41110·41190·41590 모두 0건, 28275 17,794·12300 20,947.

export const MERGED_SIDO_NM = "전남광주통합특별시";

// 줄여 쓴 시도 이름 → 주소에 적힌 정식 이름("서울 강남구"는 부분일치로 0건이다)
const SIDO_FULL = {
  서울: "서울특별시", 서울시: "서울특별시", 부산: "부산광역시", 부산시: "부산광역시", 대구: "대구광역시", 대구시: "대구광역시",
  인천: "인천광역시", 인천시: "인천광역시", 대전: "대전광역시", 대전시: "대전광역시", 울산: "울산광역시", 울산시: "울산광역시",
  세종: "세종특별자치시", 세종시: "세종특별자치시", 경기: "경기도", 충북: "충청북도", 충남: "충청남도", 경북: "경상북도", 경남: "경상남도",
  강원: "강원특별자치도", 강원도: "강원특별자치도", 전북: "전북특별자치도", 전라북도: "전북특별자치도",
  제주: "제주특별자치도", 제주도: "제주특별자치도",
};
const RENAMED = new Set(["강원도", "전라북도", "제주도"]);
const GWANGJU_GU = /^(동구|서구|남구|북구|광산구)(\s|$)/;

// 이름이 바뀌었거나 다른 시도로 옮겨 간 시군구
const SGG_MOVED = [
  [/^인천광역시\s+남구(?=\s|$)/, "인천광역시 미추홀구"],
  [/^경상북도\s+군위군(?=\s|$)/, "대구광역시 군위군"],
];
// 둘 이상으로 나뉘어 이름 하나로 바꿀 수 없는 시군구(2026-07-01 인천 개편)
const SGG_SPLIT = [
  [/^인천광역시\s+서구(?=\s|$)/, "인천 서구", "'인천광역시 서해구'와 '인천광역시 검단구'"],
  [/^인천광역시\s+중구(?=\s|$)/, "인천 중구", "'인천광역시 제물포구'(옛 동구와 합쳐짐)와 '인천광역시 영종구'"],
  [/^인천광역시\s+동구(?=\s|$)/, "인천 동구", "'인천광역시 제물포구'(옛 중구의 영종 밖 지역과 합쳐짐)"],
];

/** 주소 부분일치 값 → {value, note}. 하나로 바꿀 수 없으면 무엇으로 나눠 부를지 알리는 오류 */
export function normalizeAddr(v) {
  if (v === undefined || v === null || v === "") return { value: v, note: null };
  const given = String(v).trim().replace(/\s+/g, " ");
  if (["광주광역시", "전라남도", "전남"].includes(given))
    throw new Error(
      `'${given}'는 ${MERGED_SIDO_NM}로 통합돼 인허가 주소에 더는 쓰이지 않아 0건이 됩니다. ` +
        `옛 ${given} 범위는 주소 부분일치 하나로 나타낼 수 없으니 시군구 단위(예: ${MERGED_SIDO_NM} 북구)로 나눠 조회하세요.`
    );
  let t = given;
  const [head, ...restArr] = given.split(" ");
  const rest = restArr.join(" ");
  // "광주"만 쓴 경우는 경기도 광주시(오포읍 등)일 수 있어 옛 광주광역시 5개 구가 뒤따를 때만 바꾼다
  if (rest && (/^(광주광역시|전라남도|전남)$/.test(head) || (head === "광주" && GWANGJU_GU.test(rest)))) t = `${MERGED_SIDO_NM} ${rest}`;
  else if (SIDO_FULL[head] && (rest || RENAMED.has(head))) t = rest ? `${SIDO_FULL[head]} ${rest}` : SIDO_FULL[head];
  for (const [re, old, now] of SGG_SPLIT)
    if (re.test(t)) {
      const err = new Error(
        `'${old}'는 2026-07-01 개편으로 없어져 인허가 주소가 과거 이력까지 ${now}로 바뀌었습니다(옛 이름은 0건). ` +
          `이름 하나로는 옛 범위를 나타낼 수 없으니 새 구 이름으로 ${now.includes("와 '") ? "각각 조회해 더하세요" : "조회하세요"}.`
      );
      // 동까지 적었으면 그 동은 새 구 하나에만 있다 — 후보를 실어 보내면 부르는 쪽이 어느 구인지 확인해 바꾼다(resolveSplitDong)
      const tail = t.replace(re, "").trim();
      if (tail) err.splitCandidates = [...now.matchAll(/'([^']+)'/g)].map((m) => `${m[1]} ${tail}`);
      throw err;
    }
  for (const [re, now] of SGG_MOVED) t = t.replace(re, now);
  if (t === given) return { value: t, note: null };
  return { value: t, note: `'${given}'는 지금 인허가 주소에 쓰이는 이름이 아니라 '${t}'로 바꿔 조회했습니다(옛 이름·줄인 이름은 오류 없이 0건, 실측).` };
}

/**
 * 둘로 나뉜 구 이름 뒤에 동까지 적힌 주소('인천광역시 서구 청라동')를 새 이름으로 바꾼다. 그 밖에는 normalizeAddr와 같다.
 * countOf(주소) → 그 주소의 업소 수. 업소가 있는 후보가 정확히 하나일 때만 바꾸고, 아니면 원래 안내 오류를 낸다.
 * 왜: 같은 오류가 실제 질문에서 되풀이됐다(2026-12-28~29). 동과 새 구의 짝을 손으로 적어 두면 틀리거나 낡으므로 자료로 확인한다.
 */
const splitCache = new Map();
export async function normalizeAddrAsync(v, countOf) {
  try { return normalizeAddr(v); } catch (e) {
    const cands = e && e.splitCandidates;
    if (!cands || !cands.length || !countOf) throw e;
    const k = cands.join("|");
    if (!splitCache.has(k)) {
      const counts = await Promise.all(cands.map((c) => countOf(c)));
      const hit = cands.filter((_, i) => counts[i] > 0);
      splitCache.set(k, hit.length === 1 ? hit[0] : null);
    }
    const to = splitCache.get(k);
    if (!to) throw e;
    return { value: to, note: `'${String(v).trim()}'는 2026-07-01 개편 전 이름이라 그 동이 속한 새 이름 '${to}'로 바꿔 조회했습니다(업소가 있는 새 구가 하나뿐임을 확인).` };
  }
}

/**
 * 지오코딩이 실패한 주소가 개편으로 없어진 옛 이름이면 새 이름을 알려 주는 문장, 아니면 null.
 * 실측(2026-12-29): SGIS 지오코딩은 '인천광역시 서구 청라동'·'중구 운서동'·'남구 주안동'에 이유 없이 errCd=-1을 주고,
 * 새 이름('서해구 청라동')이면 정상이다. '경상북도 군위군'처럼 옛 이름을 받아 주는 곳도 있어 실패했을 때만 쓴다.
 */
export function geocodeHint(address) {
  let t = String(address || "").trim().replace(/\s+/g, " ");
  const [head, ...restArr] = t.split(" ");
  if (SIDO_FULL[head] && restArr.length) t = `${SIDO_FULL[head]} ${restArr.join(" ")}`;
  for (const [re, old, now] of SGG_SPLIT)
    if (re.test(t)) return `'${old}'는 2026-07-01 개편으로 없어진 이름입니다. 지금 이름은 ${now}이니 그 동이 속한 새 구 이름으로 다시 조회하세요.`;
  for (const [re, now] of SGG_MOVED) if (re.test(t)) return `옛 이름이라 찾지 못했을 수 있습니다. '${t.replace(re, now)}'로 다시 조회하세요.`;
  return null;
}

// ── 상가정보 시군구·시도 코드 ────────────────────────────────────────────────
const MOVED = {
  // 광주·전남 통합
  29110: ["12210"], 29140: ["12240"], 29155: ["12270"], 29170: ["12300"], 29200: ["12330"],
  46110: ["12110"], 46130: ["12130"], 46150: ["12150"], 46170: ["12170"], 46230: ["12190"], 46710: ["12710"], 46720: ["12720"],
  46730: ["12730"], 46770: ["12740"], 46780: ["12750"], 46790: ["12760"], 46800: ["12770"], 46810: ["12780"], 46820: ["12790"],
  46830: ["12800"], 46840: ["12810"], 46860: ["12820"], 46870: ["12830"], 46880: ["12840"], 46890: ["12850"], 46900: ["12860"], 46910: ["12870"],
  // 인천 개편(2026-07-01)·개명, 군위군 편입
  28260: ["28275", "28290"], 28110: ["28125", "28155"], 28140: ["28125"], 28170: ["28177"], 47720: ["27720"],
};
// 일반구가 있는 시 — 상가정보는 구 코드로만 있어 시 코드로는 0건이다
const CITY_GU = {
  41110: ["수원시", "41111", "41113", "41115", "41117"], 41130: ["성남시", "41131", "41133", "41135"], 41170: ["안양시", "41171", "41173"],
  41190: ["부천시", "41192", "41194", "41196"], 41270: ["안산시", "41271", "41273"], 41280: ["고양시", "41281", "41285", "41287"],
  41460: ["용인시", "41461", "41463", "41465"], 41590: ["화성시", "41591", "41593", "41595", "41597"],
  43110: ["청주시", "43111", "43112", "43113", "43114"], 44130: ["천안시", "44131", "44133"], 52110: ["전주시", "52111", "52113"],
  47110: ["포항시", "47111", "47113"], 48120: ["창원시", "48121", "48123", "48125", "48127", "48129"],
};
const MIX = { 28110: "제물포구(28125)는 옛 중구의 영종 밖 지역과 옛 동구를 합친 구라 옛 동구 점포도 들어 있습니다.", 28140: "제물포구(28125)는 옛 중구의 영종 밖 지역과 옛 동구를 합친 구라 옛 중구 점포도 들어 있습니다." };
const PREFIX = { 42: "51", 45: "52" }; // 강원·전북 특별자치도 전환 — 뒤 번호는 그대로

/** {ctprvnCd|signguCd|adongCd} → {targets:[{…}], note}. 자릿수가 틀리면 오류(원천은 0건으로만 답한다) */
export function storeRegionTargets({ ctprvnCd, signguCd, adongCd }) {
  const digits = (v) => String(v).trim();
  if (adongCd) {
    let c = digits(adongCd);
    const notes = [];
    if (/^\d{8}00$/.test(c)) { notes.push(`행정동코드 10자리(${c})는 0건이라 앞 8자리(${c.slice(0, 8)})로 조회했습니다.`); c = c.slice(0, 8); }
    if (!/^\d{8}$/.test(c)) throw new Error(`adongCd는 행정동코드 8자리입니다(예: 11680640): 받은 값 '${adongCd}'. 자릿수가 틀리면 원천이 오류 없이 0건을 줍니다.`);
    if (PREFIX[c.slice(0, 2)]) { const n = PREFIX[c.slice(0, 2)] + c.slice(2); notes.push(`행정동코드 ${c}는 특별자치도 전환으로 ${n}로 바뀌어 새 코드로 조회했습니다.`); c = n; }
    if (MOVED[c.slice(0, 5)] || /^(29|46)/.test(c))
      throw new Error(`행정동코드 ${c}는 개편 전 코드라 0건입니다. 새 행정동코드는 그 동네 좌표로 stores_nearby를 한 번 불러 응답 점포의 '행정동코드'에서 확인하세요.`);
    return { targets: [{ adongCd: c }], note: notes.join(" ") || null };
  }
  if (signguCd) {
    let c = digits(signguCd);
    if (!/^\d{5}$/.test(c)) throw new Error(`signguCd는 시군구코드 5자리입니다(예: 11680 강남구): 받은 값 '${signguCd}'. 자릿수가 틀리면 원천이 오류 없이 0건을 줍니다.`);
    const notes = [];
    if (PREFIX[c.slice(0, 2)]) { const n = PREFIX[c.slice(0, 2)] + c.slice(2); notes.push(`시군구코드 ${c}는 특별자치도 전환으로 ${n}로 바뀌어 새 코드로 조회했습니다.`); c = n; }
    if (MOVED[c]) {
      notes.push(`시군구코드 ${c}는 행정구역 개편으로 없어져 새 코드 ${MOVED[c].join("+")}로 조회했습니다.${MIX[c] ? ` ${MIX[c]}` : ""}`);
      return { targets: MOVED[c].map((x) => ({ signguCd: x })), note: notes.join(" ") };
    }
    if (CITY_GU[c]) {
      const [nm, ...gu] = CITY_GU[c];
      notes.push(`${nm}(${c})는 일반구가 있어 시 코드로는 0건이라 구 코드 ${gu.length}개(${gu.join("·")})를 합쳐 조회했습니다.`);
      return { targets: gu.map((x) => ({ signguCd: x })), note: notes.join(" ") };
    }
    return { targets: [{ signguCd: c }], note: notes.join(" ") || null };
  }
  if (ctprvnCd) {
    let c = digits(ctprvnCd);
    if (!/^\d{2}$/.test(c)) throw new Error(`ctprvnCd는 시도코드 2자리입니다(예: 11 서울): 받은 값 '${ctprvnCd}'. 자릿수가 틀리면 원천이 오류 없이 0건을 줍니다.`);
    if (PREFIX[c]) return { targets: [{ ctprvnCd: PREFIX[c] }], note: `시도코드 ${c}는 특별자치도 전환으로 ${PREFIX[c]}로 바뀌어 새 코드로 조회했습니다.` };
    if (c === "29") return { targets: ["12210", "12240", "12270", "12300", "12330"].map((x) => ({ signguCd: x })), note: "옛 광주광역시(29)는 전남광주통합특별시(12)로 통합돼 옛 광주 5개 구의 새 코드를 합쳐 조회했습니다." };
    if (c === "46") throw new Error("옛 전라남도(46)는 전남광주통합특별시(12)로 통합돼 0건입니다. 통합특별시 전체는 ctprvnCd=12, 시군은 새 시군구코드(예: 목포시 12110·여수시 12130)로 조회하세요.");
    return { targets: [{ ctprvnCd: c }], note: null };
  }
  throw new Error("ctprvnCd / signguCd / adongCd 중 하나는 반드시 주어야 합니다.");
}

export const ZERO_ADDR_HINT =
  "0건입니다. 이 원천은 지역 이름이 주소와 글자까지 같지 않으면 오류 없이 0건을 줍니다 — '그 지역에 없다'로 답하기 전에 지금 쓰이는 행정구역 이름(개편·개명 포함)인지, 다른 업종은 나오는지 확인하세요.";
export const ZERO_CODE_HINT =
  "0건입니다. 없는 코드여도 원천은 오류 없이 0건을 줍니다 — '점포가 없다'로 답하기 전에 코드가 지금 쓰이는 것인지 확인하세요(그 동네 좌표로 stores_nearby를 부르면 응답 점포에 행정동코드가 있음).";
