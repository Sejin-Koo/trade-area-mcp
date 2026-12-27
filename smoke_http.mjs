import http from "node:http"; import assert from "node:assert/strict"; import { fetchText } from "./lib/http.js";
let n=0, mode; const s=http.createServer((q,r)=>{n++; if(mode==="sec"&&n<3){r.statusCode=429;return r.end('{"errMsg":"LIMITED_NUMBER_OF_SERVICE_REQUESTS_PER_SECOND_EXCEEDS_ERROR","returnReasonCode": "23"}')} if(mode==="day"){r.statusCode=429;return r.end('{"errMsg":"LIMITED_NUMBER_OF_SERVICE_REQUESTS_EXCEEDS_ERROR","returnReasonCode": "22"}')} if(mode==="404"){r.statusCode=404;return r.end("x")} r.end("ok")}).listen(0);
await new Promise(r=>s.on("listening",r)); const u=`http://127.0.0.1:${s.address().port}/`;
mode="sec"; const t=Date.now(); assert.equal(await fetchText(u),"ok"); assert.equal(n,3); assert.ok(Date.now()-t>2000);
for (mode of ["day","404"]) { n=0; await assert.rejects(fetchText(u)); assert.equal(n,1,mode); }
s.close(); console.log("http 재시도: 통과");
