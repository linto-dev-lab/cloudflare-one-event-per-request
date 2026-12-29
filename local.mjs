// What the code should do, without the network.
import { orders } from "./traffic.mjs"; import worker from "./src/index.js";
const list = orders(12000), lines = { lines: [], event: [] }; const real = console.log;
for (const style of ["lines", "event"]) { console.log = (x) => lines[style].push(x); for (const o of list) await worker.fetch(new Request("http://x", { method: "POST", headers: { "x-lab-key": "k" }, body: JSON.stringify(o) }), { LOG_STYLE: style, LAB_KEY: "k" }); }
console.log = real; const ev = lines.event, bad = ev.filter((e) => e.status === 500), pc = (a, b) => ((100 * a) / b).toFixed(2) + "%";
console.log("rows", lines.lines.length, ev.length, "json bytes", JSON.stringify(lines.lines).length, JSON.stringify(ev).length);
console.log("all", ev.length, "failed", bad.length, pc(bad.length, ev.length));
for (const k of ["app_os", "app_version", "coupon", "checkout", "customer_type", "warehouse", "payment_method"]) for (const v of new Set(ev.map((e) => e[k]))) { const a = ev.filter((e) => e[k] === v), b = a.filter((e) => e.status === 500); console.log(k, v, "failure rate", pc(b.length, a.length), "| share of failures", pc(b.length, bad.length), "| share of all", pc(a.length, ev.length)); }
const g = {}; for (const e of ev) { const key = [e.app_os, e.app_version, e.coupon, e.checkout].join(" "); g[key] ??= [0, 0]; g[key][0]++; if (e.status === 500) g[key][1]++; }
console.log(Object.entries(g).sort((a, b) => b[1][1] / b[1][0] - a[1][1] / a[1][0]).slice(0, 5).map(([k, [n, f]]) => `${k}: ${f}/${n} ${pc(f, n)}`).join("\n"));
