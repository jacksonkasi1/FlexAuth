# @flexauth/express

Express.js middleware for FlexAuth RBAC.

## Installation

```bash
npm install @flexauth/express
# or
bun add @flexauth/express
```

## Usage

```typescript
import express from "express";
import { requirePermission } from "@flexauth/express";

const app = express();

app.get(
  "/documents",
  requirePermission("read", "document"),
  (req, res) => {
    res.send("You have access!");
  }
);
```
