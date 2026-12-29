import { orders } from "./traffic.mjs";
const { URL_LINES, URL_EVENT, LAB_KEY, COUNT = "12000" } = process.env;
const list = orders(Number(COUNT)); const urls = [URL_LINES, URL_EVENT];
const from = Date.now(); const result = {};
await Promise.all(urls.map(async (url, k) => {
  const tally = { ok: 0, failed: 0, other: 0 }; let next = 0;
  await Promise.all(Array.from({ length: 40 }, async () => {
    while (next < list.length) {
      const order = list[next++];
      const r = await fetch(url, { method: "POST", headers: { "x-lab-key": LAB_KEY }, body: JSON.stringify(order) }).catch(() => ({ status: 0, text() {} }));
      await r.text(); if (r.status === 200) tally.ok++; else if (r.status === 500) tally.failed++; else tally.other++;
    }
  }));
  result[k === 0 ? "lines" : "event"] = tally;
}));
console.log(JSON.stringify({ from, to: Date.now(), result }));
