// 행정구역 개편 이름·코드 변환 시험 (네트워크 없이) — node smoke_region.mjs
import assert from "node:assert/strict";
import { normalizeAddr, normalizeAddrAsync, storeRegionTargets, geocodeHint } from "./lib/region.js";
import { livingPopTrend } from "./lib/livingpop_client.js";
const n = (v) => normalizeAddr(v).value;
for (const [a, b] of [
  ["강원도 춘천시", "강원특별자치도 춘천시"], ["전라북도 전주시", "전북특별자치도 전주시"], ["강원도", "강원특별자치도"], ["전북 전주시", "전북특별자치도 전주시"],
  ["광주광역시 북구", "전남광주통합특별시 북구"], ["광주 북구", "전남광주통합특별시 북구"], ["전남 여수시", "전남광주통합특별시 여수시"], ["광주 오포읍", "광주 오포읍"],
  ["인천 남구", "인천광역시 미추홀구"], ["경상북도 군위군 군위읍", "대구광역시 군위군 군위읍"], ["서울 강남구", "서울특별시 강남구"], ["영등포구", "영등포구"],
  ["인천 남동구", "인천광역시 남동구"], ["인천광역시 서해구", "인천광역시 서해구"], ["경기도 화성시", "경기도 화성시"], ["강원", "강원"], ["대구 중구", "대구광역시 중구"],
]) assert.equal(n(a), b, a);
for (const bad of ["인천 서구", "인천광역시 서구 청라동", "인천광역시 중구", "인천 동구", "광주광역시", "전라남도"]) assert.throws(() => n(bad), /./, bad);
{ // 나뉜 구 + 동: 업소가 있는 새 구가 하나일 때만 바꾼다
  const only = (hit) => async (x) => (hit.includes(x) ? 7 : 0);
  let r = await normalizeAddrAsync("인천 서구 청라동", only(["인천광역시 서해구 청라동"])); assert.equal(r.value, "인천광역시 서해구 청라동"); assert.match(r.note, /새 이름/);
  r = await normalizeAddrAsync("인천광역시 동구 송림동", only(["인천광역시 제물포구 송림동"])); assert.equal(r.value, "인천광역시 제물포구 송림동");
  await assert.rejects(normalizeAddrAsync("인천 서구 없는동", only([])), /서해구/);
  await assert.rejects(normalizeAddrAsync("인천 서구 겹침동", only(["인천광역시 서해구 겹침동", "인천광역시 검단구 겹침동"])), /서해구/);
  await assert.rejects(normalizeAddrAsync("인천 서구", only(["인천광역시 서해구"])), /각각/);
  assert.equal((await normalizeAddrAsync("서울 강남구", null)).value, "서울특별시 강남구"); assert.equal((await normalizeAddrAsync(undefined, null)).value, undefined);
}
for (const [q, has] of [["인천광역시 서구 청라동", "서해구"], ["인천 중구 운서동", "영종구"], ["인천광역시 남구 주안동", "미추홀구 주안동"], ["인천 동구 송림동", "제물포구"]]) assert.ok(geocodeHint(q).includes(has), q);
for (const q of ["인천광역시 서해구 청라동", "서울특별시 없는구 없는동", "대구 서구 내당동", "부산광역시 남구 대연동", ""]) assert.equal(geocodeHint(q), null, q);
const t = (o) => storeRegionTargets(o).targets.map((x) => Object.values(x)[0]).join(",");
assert.equal(t({ signguCd: "28260" }), "28275,28290"); assert.equal(t({ signguCd: "29170" }), "12300"); assert.equal(t({ signguCd: "42110" }), "51110");
assert.equal(t({ signguCd: "45110" }), "52111,52113"); assert.equal(t({ signguCd: "41590" }), "41591,41593,41595,41597"); assert.equal(t({ signguCd: "11680" }), "11680");
assert.equal(t({ adongCd: "1168064000" }), "11680640"); assert.equal(t({ ctprvnCd: "42" }), "51");
for (const bad of [{ signguCd: "1168" }, { adongCd: "116806" }, { ctprvnCd: "11680" }, { ctprvnCd: "46" }, { adongCd: "28260510" }, {}]) assert.throws(() => storeRegionTargets(bad), /./, JSON.stringify(bad));
const D = "11560540";
for (const bad of [{ dong: D, timeBand: "18_21" }, { dong: D, tt: "18-21" }, { dong: D, dayType: "휴일" }, { dong: "99999999" }, { dong: D, months: ["2026-09"] }]) await assert.rejects(livingPopTrend(bad), /./, JSON.stringify(bad));
const r = await livingPopTrend({ dong: D, months: ["202608", "202611"], timeBand: "17_21" });
console.log(JSON.stringify({ ...r, 시계열: r.시계열.map((x) => [x.월, x.시간평균_생활인구]) }, null, 1));
console.log("통과");
