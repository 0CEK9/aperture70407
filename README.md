# Aperture · Warsaw Photo Supply

Cihan Emre Karayigit (70407) runs [this shop](https://aperture70407.tuan-kurtulush1234.workers.dev). Partner Tughanbulut Kutulush (73454) runs [Grain](https://grain73454.tuan-kurtulush1234.workers.dev) ([partner repository](https://github.com/73454tughan/grain73454)).

Aperture manages cameras, lenses and accessories. Visitors can browse both catalogues. Shop administrators can add, edit and delete local products using the shop key. Use Refresh to see partner changes.

![Local and external products](catalogue.png)

## Architecture

```mermaid
flowchart LR
 A[Aperture Worker] <--> X[(Aperture D1)]
 B[Grain Worker] <--> Y[(Grain D1)]
 A -->|GET /api/products| B
 B -->|GET /api/products| A
```

Each browser requests its own backend. GET /api/partner sends an HTTP request through a Cloudflare service binding to the other Worker's public REST handler. Only local records are returned by /api/products, preventing recursion. After a partner failure or 3.5 second timeout the proxy returns 503 and the local list and forms remain usable.

## REST contract

Prices are whole PLN from 1 to 99999. Names contain 1 to 60 characters after trimming. IDs are local to each shop. Read requests are public. For writes set KEY privately to this shop's ADMIN_KEY. Examples use Bash.

```bash
base=https://aperture70407.tuan-kurtulush1234.workers.dev/api
curl "$base/products"
curl "$base/partner"
curl "$base/products/1"
curl -X POST "$base/products" -H "Authorization: Bearer $KEY" -H 'Content-Type: application/json' -d '{"name":"Photo case","price":55}'
# Replace 9 below with the returned id
curl -X PUT "$base/products/9" -H "Authorization: Bearer $KEY" -H 'Content-Type: application/json' -d '{"name":"Photo case","price":60}'
curl -X DELETE "$base/products/9" -H "Authorization: Bearer $KEY"
```

Both collection endpoints return arrays (200). Example with one record

```json
[{"id":1,"name":"Pentax K1000","price":790}]
```

GET by ID (200), POST (201) and PUT (200) return a single object. Example after creation

```json
{"id":9,"name":"Photo case","price":55}
```

DELETE returns 204 with no body. Errors include 400 invalid fields, 401 invalid key, 404 missing product and 503 partner failure, e.g. `{"error":"Partner unavailable"}`.

## Local setup

Install Node.js 24 and clone both repositories. In this directory create an ignored file named `.dev.vars` containing `ADMIN_KEY=local-demo`. In separate terminals follow each repository's own instructions. Initialize each fresh local database once.

```sh
npx wrangler@4 d1 execute aperture70407 --config local.json --local --file init.sql
npx wrangler@4 dev --config local.json --port 8787
```

Open http://localhost:8787 and use local-demo for edits. Stop the partner server and refresh the partner list to test outage handling. Local mode uses HTTP over localhost. Production uses wrangler.json and a separate secret configured with `npx wrangler secret put ADMIN_KEY`. Deploy updates from the authorized Cloudflare account with `npx wrangler deploy`.
