import http from "node:http"; import assert from "node:assert/strict"; import { fetchText } from "./lib/http.js";
let n=0, mode; const s=http.createServer((q,r)=>{n++; if(mode==="sec"&&n<3){r.statusCode=429;return r.end('{"errMsg":"LIMITED_NUMBER_OF_SERVICE_REQUESTS_PER_SECOND_EXCEEDS_ERROR","returnReasonCode": "23"}')} if(mode==="day"){r.statusCode=429;return r.end('{"errMsg":"LIMITED_NUMBER_OF_SERVICE_REQUESTS_EXCEEDS_ERROR","returnReasonCode": "22"}')} if(mode==="404"){r.statusCode=404;return r.end("x")} r.end("ok")}).listen(0);
await new Promise(r=>s.on("listening",r)); const u=`http://127.0.0.1:${s.address().port}/`;
mode="sec"; const t=Date.now(); assert.equal(await fetchText(u),"ok"); assert.equal(n,3); assert.ok(Date.now()-t>2000);
for (mode of ["day","404"]) { n=0; await assert.rejects(fetchText(u)); assert.equal(n,1,mode); }
s.close(); console.log("http 재시도: 통과");
{ // 상가 API: 초당 제한에 걸려도 간격을 벌려 끝까지 센다
  process.env.DATA_PORTAL_KEY = "x"; const times = []; const real = globalThis.fetch;
  globalThis.fetch = async () => { const now = Date.now(); const recent = times.filter((t) => now - t < 1000).length; times.push(now); return recent >= 6 ? new Response('{"errMsg":"LIMITED_NUMBER_OF_SERVICE_REQUESTS_PER_SECOND_EXCEEDS_ERROR","returnReasonCode": "23"}', { status: 429 }) : new Response(JSON.stringify({ header: { resultCode: "00", stdrYm: "202609" }, body: { totalCount: 10, items: [] } }), { status: 200 }); };
  const { countStoresInRegion } = await import("./lib/sbiz_client.js");
  let sum = 0; for (let i = 0; i < 4; i++) sum += (await countStoresInRegion({ signguCd: "41110", indsLclsCd: "G2" })).totalCount;
  assert.equal(sum, 160); globalThis.fetch = real; console.log("상가 API 간격: 통과", times.length, "회");
}
