# Neon DB Connection Script for Cape Town Grocery Deals

**Purpose:** Database connection utility using environment variables (no hardcoded secrets).

## Environment Variables Required

| Variable | Source | Usage |
|---|---|---|
| `DATABASE_URL` | OpenBot Vault | Full Neon connection string |
| `GROCERY_DB_SCHEMA` | Local config | Schema name (default: `cape_town_grocery`) |

## Connection Script

```typescript
// lib/db/client.ts
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/pg-core';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error('DATABASE_URL not set in environment');
}

export const pool = new Pool({
  connectionString: databaseUrl,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

export const db = drizzle(pool, {
  schema: {
    // Import your schema here
    // ...
  },
});
```

## Running Migrations

### Generate migration files
```bash
npx drizzle-kit generate
```

### Apply migrations to Neon
```bash
npx drizzle-kit migrate
```

### Push schema directly (dev only)
```bash
npx drizzle-kit push
```

## Available in Vault

- `DATABASE_URL`: Pointing to Neon database `neondb` with `cape_town_grocery` schema
- Connection tested successfully on 2026-12-21

## Next Steps

1. Install `@neondatabase/neon` for neon-specific features
2. Add pooling configuration if using serverless
3. Configure connection limits in Neon dashboard