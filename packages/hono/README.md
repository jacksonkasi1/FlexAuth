# @flexauth/hono

Hono middleware for FlexAuth RBAC.

## Installation

```bash
npm install @flexauth/hono
# or
bun add @flexauth/hono
```

## Usage

```typescript
import { Hono } from "hono";
import { requirePermission } from "@flexauth/hono";

const app = new Hono();

app.get(
  "/api/resource",
  requirePermission("read", "resource"),
  (c) => c.text("Allowed")
);
```
