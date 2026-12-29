// A small order API. The business code is the same for both logging styles.
// LOG_STYLE=lines : one structured log line per step, every line carries request_id
// LOG_STYLE=event : one structured event per request, written once at the end
const COUPON_RATE = 0.15;

function createLog(style, requestId) {
  const event = { request_id: requestId };
  return {
    step(message, fields) {
      if (style === "lines") console.log({ message, request_id: requestId, ...fields });
      else Object.assign(event, fields);
    },
    end() {
      if (style === "event") console.log({ message: "order", ...event });
    },
  };
}

// The payment service of the new checkout checks the discount again. It rounds down.
function chargeNew({ subtotal, discount, couponUsed }) {
  const expected = couponUsed ? Math.floor(subtotal * COUPON_RATE) : 0;
  return discount === expected ? { ok: true } : { ok: false, code: "payment_rejected" };
}

const burn = () => { for (;;) Math.sqrt(Math.random()); };

export default {
  async fetch(request, env) {
    if (request.headers.get("x-lab-key") !== env.LAB_KEY) return new Response("not found", { status: 404 });
    const order = await request.json();
    const log = createLog(env.LOG_STYLE, crypto.randomUUID());
    let status = 500;
    try {
      log.step("order received", { app_os: order.os, app_version: order.version });
      log.step("customer loaded", { customer_id: order.customerId, customer_type: order.customerType });
      const subtotal = order.items.reduce((sum, i) => sum + i.price * i.quantity, 0);
      log.step("cart priced", { item_count: order.items.length, subtotal, warehouse: order.warehouse });
      const discount = order.discount; // the amount the app showed to the customer
      if (order.coupon) log.step("coupon applied", { coupon: "used", discount });
      else log.step("no coupon", { coupon: "none", discount: 0 });
      const flow = order.customerId % 5 === 0 ? "new" : "old"; // 20% rollout
      log.step("checkout selected", { checkout: flow });
      if (order.test === "burn") burn();
      if (order.test === "throw") throw new Error("unexpected");
      const total = subtotal - discount;
      log.step("charging", { payment_method: order.paymentMethod, total });
      let paid = flow === "new" ? chargeNew({ subtotal, discount, couponUsed: order.coupon }) : { ok: true };
      if (order.paymentDown) paid = { ok: false, code: "payment_rejected" }; // unrelated background failures
      status = paid.ok ? 200 : 500;
      if (paid.ok) log.step("order completed", { status });
      else log.step("payment failed", { status, error_code: paid.code });
      return Response.json({ ok: paid.ok }, { status });
    } catch (error) {
      log.step("order crashed", { status: 500, error_code: "unexpected" });
      return Response.json({ ok: false }, { status: 500 });
    } finally {
      log.end();
    }
  },
};
