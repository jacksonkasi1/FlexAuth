# @flexauth/drizzle

Drizzle ORM schemas and integration for FlexAuth.

## Installation

```bash
npm install @flexauth/drizzle drizzle-orm
# or
bun add @flexauth/drizzle drizzle-orm
```

## Usage

```typescript
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "@flexauth/drizzle/schema";

const db = drizzle(client, { schema });

// Use the schema in your migrations and queries
```
