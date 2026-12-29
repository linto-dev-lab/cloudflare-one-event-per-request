import { orders } from "./traffic.mjs";
const all = orders(12000).map((o) => { const subtotal = o.items.reduce((s, i) => s + i.price * i.quantity, 0); const flow = o.customerId % 5 === 0 ? "new" : "old"; const right = o.coupon ? Math.floor(subtotal * 0.15) : 0; const failed = o.paymentDown || (flow === "new" && o.discount !== right); return { ...o, subtotal, flow, diff: o.discount - right, failed }; });
const rate = (name, f) => { const a = all.filter(f), b = a.filter((o) => o.failed); console.log(name, `${b.length}/${a.length}`, ((100 * b.length) / a.length).toFixed(2) + "%"); return a; };
rate("android+8.2", (o) => o.os === "android" && o.version === "8.2");
rate("coupon+new", (o) => o.coupon && o.flow === "new");
rate("android+8.2+coupon (checkout not recorded)", (o) => o.os === "android" && o.version === "8.2" && o.coupon);
const g = rate("all four", (o) => o.os === "android" && o.version === "8.2" && o.coupon && o.flow === "new");
console.log("in the group: failed with 1 yen difference", g.filter((o) => o.failed && o.diff === 1).length, "| failed without", g.filter((o) => o.failed && o.diff === 0).length, "| succeeded without difference", g.filter((o) => !o.failed && o.diff === 0).length, "| succeeded with", g.filter((o) => !o.failed && o.diff !== 0).length);
console.log("failures outside the group", all.filter((o) => o.failed).length - g.filter((o) => o.failed).length);
