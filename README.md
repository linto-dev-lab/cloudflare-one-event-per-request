# One event per request, or one line per step

The same small order API, the same orders, the same bug. Only the way of logging changes. Which one lets you find the group of orders that fails?

- `LOG_STYLE=lines`: one structured (JSON) line per step. Every line carries `request_id`
- `LOG_STYLE=event`: one structured event per request, written once at the end

Both run on Cloudflare Workers and are read back through the [Workers Observability query API](https://developers.cloudflare.com/workers/observability/query-builder/).

## The bug

The coupon gives 15% off. Android app 8.2 rounds the discount up in favor of the customer; the other apps round it down. The new checkout, rolled out to 20% of customers, checks the discount again and rounds down. When the two differ by one yen, the payment is rejected. An unrelated 0.2% of payments fail at random with the same error code.

## Questions and criteria (written before measuring)

This section was written before the run, but committed together with the results.

12,000 orders, the same list sent to both Workers.

1. **Same outcome?** Both Workers must return the same number of failures, otherwise the run is dropped.
2. **Can the failed orders be grouped by app, version, coupon and checkout?** For each style, run (a) failures grouped by `app_os`, (b) failures filtered by the four conditions at once, (c) the same two through the `invocations` view. "Can" means the numbers match the numbers computed locally from the orders.
3. **How much is stored?** Number of events, and bytes of a sample of 500 stored events of each style as returned by the API. Report the ratio, not a price.
4. **What survives a sudden stop?** Send requests that (a) throw and (b) burn CPU until the platform stops them, in the middle of the order. Report which log entries exist for each style. 5 requests each.

## Run

```bash
npx wrangler deploy -c wrangler.lines.jsonc --var LAB_KEY:<random>
npx wrangler deploy -c wrangler.event.jsonc --var LAB_KEY:<random>
URL_LINES=<url> URL_EVENT=<url> LAB_KEY=<random> node send.mjs
```

`node local.mjs` prints what the code should do without the network.

## Results (2026-12-29)

Both Workers returned 98 failures out of 12,000 (0.82%), the same number as the local calculation. No event was dropped or sampled.

| Query | One line per step | One event per request |
| --- | --- | --- |
| Stored events | 84,000 | 12,000 |
| Failed orders | 98 | 98 |
| Failed orders grouped by app | no rows | android 83, ios 14, web 1 |
| android + 8.2 + coupon + new checkout | 0 | 90 (73 failed) |
| Same filter in the invocations view | 0 | 73 failed |
| Size returned by the API per order (sample of 500) | about 7 x 880 bytes | 1,061 bytes |
| Order throws in the middle | steps and the crash line | the event with status 500 |
| Platform stops the order at the CPU limit | steps before the stop | **nothing about the order** |

No single field is above 3.2% failures; the four together are at 81%.

What this supports: a filter works on one stored event at a time, so conditions written on different lines cannot be combined with filters.

### The lines can still be connected with SQL (measured later the same day)

The SQL API has no joins, but lines can be grouped by request: keep the lines that match any of the conditions, group them by `requestId`, and keep the groups that have one line per condition.

```sql
SELECT requestId, COUNT(*) AS n FROM logs.workersLogs
WHERE ... AND ((attributes['app_os'] = 'android' AND attributes['app_version'] = '8.2')
  OR attributes['coupon'] = 'used' OR attributes['checkout'] = 'new' OR attributes['status'] = 500)
GROUP BY requestId HAVING COUNT(*) = 4 LIMIT 1000
```

| Conditions | Requests found from the step lines |
| --- | --- |
| android + failed | 83 |
| android 8.2 + coupon + new checkout | 90 |
| the same + failed | 73 |

These are the same numbers as with one event per request. It works because each condition appears on exactly one line per request, and the query has to change whenever a condition is added. `countIf` on a log field was rejected (HTTP 422). The size is the JSON returned by the API, not the billed size. `extra.mjs` and `results/combinations-local.txt` were added after measuring.
