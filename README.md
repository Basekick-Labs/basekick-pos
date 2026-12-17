# POS demo

A point of sale for testing and demoing [Basekick](https://basekick.ai):

- **Register:** ring up anything with a quick sale (any item, any price), or tap catalog products.
- **Payment:** cash (with the change computed) or card. Every payment is simulated.
- **Receipt:** printable.
- **Sales:** today's totals and every sale.

It runs on Basekick as one app, one Postgres (attached as `DATABASE_URL`) and an http task that resets the demo every night:

```
task create --app <app> --name reset --schedule "0 4 * * *" --path /_basekick/reset
```

## Build yours on Basekick

This POS is one app, one Postgres and a nightly task. Your coding agent can ship the same on Basekick: apps, Postgres and scheduled tasks, from the CLI or its MCP server. Fork this one and make it your shop.

**[Get early access at basekick.ai](https://basekick.ai/#early-access)**, then read [the docs](https://basekick.ai/docs) to deploy your first app.

## Run locally

```sh
docker run -d --rm --name pos-pg -e POSTGRES_PASSWORD=pw -p 55433:5432 postgres:17-alpine
DATABASE_URL=postgres://postgres:pw@localhost:55433/postgres npm run dev
```

The tables and the sample café catalog are created on first use.

## Limits

These keep the open demo tidy:

- 60 writes a minute per client address.
- 200 products, 5,000 sales a day.
- 50 lines a sale, quantity up to 99.
- Prices up to $10,000.
