// Deterministic traffic: the same orders go to both Workers.
export function orders(count, seed = 20261229) {
  let s = seed;
  const random = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pick = (table) => { let x = random(); for (const [value, share] of table) { if ((x -= share) < 0) return value; } return table.at(-1)[0]; };
  const prices = [298, 398, 498, 598, 698, 798, 980, 1280, 1480, 1980];
  return Array.from({ length: count }, () => {
    const os = pick([["ios", 0.5], ["android", 0.35], ["web", 0.15]]);
    const version = os === "web" ? "web" : pick([["8.1", 0.4], ["8.2", 0.6]]);
    const items = Array.from({ length: 1 + Math.floor(random() * 4) }, () => ({ price: prices[Math.floor(random() * prices.length)], quantity: 1 + Math.floor(random() * 2) }));
    const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const coupon = random() < 0.2;
    // Every app rounds the 15% discount down, except Android 8.2, which rounds it up in favor of the customer.
    const round = os === "android" && version === "8.2" ? Math.ceil : Math.floor;
    return { os, version, items, coupon, discount: coupon ? round(subtotal * 0.15) : 0,
      customerId: 100000 + Math.floor(random() * 50000), customerType: pick([["new", 0.3], ["returning", 0.7]]),
      warehouse: pick([["east", 0.6], ["west", 0.4]]), paymentMethod: pick([["card", 0.7], ["qr", 0.3]]),
      paymentDown: random() < 0.002 };
  });
}
