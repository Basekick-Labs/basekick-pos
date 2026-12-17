# POS demo

A point of sale for testing and demoing Basekick: ring up anything, take a (simulated) payment, see the receipt and the day's sales. It runs entirely on Basekick: an app, a Postgres and a nightly task.

## Owner's choices (2026-12-17)

- **Access:** an open demo. Anyone with the link can use it, writes are rate-limited, and a nightly task resets the data to sample products.
- **Scope:**
  - **Quick sale:** type any item and price.
  - **Product catalog:** products with price and optional stock; stock drops with each sale.
  - **Sales history:** today's total, count and average ticket, plus every receipt.
  - Tax and discounts are out of the first version.
- **Payments:** always simulated. Cash computes the change; card is "approved" with no network call. No card data is ever asked for.

## Shape

Project `pos-demo` (`prj_01ma2pk4t13dfyxezc708qaf4a`), play org.

| Piece | What |
|---|---|
| App `pos` (small) | Next.js 16 standalone, basekick.ai's look. Pages: `/` (register), `/products`, `/sales`, `/sales/[id]` (receipt). JSON routes under `/api`. |
| Postgres `pos-db` (small) | `products`, `sales`, `sale_items`. Money in integer cents (USD). |
| http task `reset`, `0 4 * * *` | `POST /_basekick/reset`, signed: empties the tables and loads the sample catalog. |

## Rules

- **Prices:** the server prices catalog items from the database, never from the client. A quick item's price is the client's, between $0.01 and $10,000.
- **Stock:** checkout runs in one transaction. A product with stock is decremented only if there's enough (`stock >= qty`); otherwise the sale is refused with 409 and nothing is written. Stock may be empty, meaning untracked.
- **Limits:**
  - Names are 1–60 characters, quantity 1–99 per line, 50 lines per sale.
  - Tendered cash must cover the total and be under $100,000.
  - At most 200 active products and 5,000 sales a day; past those, writes answer 429.
- **Rate limit:** 60 writes a minute per client address (the last `X-Forwarded-For` hop, the one the edge adds, so a client cannot forge it), in memory. One replica, so that's enough.
- **Output:** text is rendered as text (React escapes it); nothing a visitor types is ever interpreted as HTML.
- **Banner:** "Demo: payments are simulated and data resets every night at 04:00 UTC."

## Out of scope

Accounts, taxes, discounts, refunds, real payments, multiple registers.

## Deployed (2026-12-17)

- **App:** `pos` (`app_01ma2pwb5mz070kvbwcb577p3h`), small, at https://pos-bjlr.stl.basekick.dev. Live since 19:20Z.
- **Database:** `pos-db` (`db_01ma2pwcferhrh0rrqfz3edhgk`), small, internal only, attached as `DATABASE_URL`.
- **Task:** `reset` (`tsk_01ma2py11trx2rfxeyg86sxfwr`), `0 4 * * *`. Its first run is 2026-12-18 04:00Z.
