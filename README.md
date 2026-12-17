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
