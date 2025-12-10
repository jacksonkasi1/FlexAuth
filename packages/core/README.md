# @flexauth/core

The core logic for FlexAuth, a flexible Role-Based Access Control (RBAC) system. This package handles permission checks, role management, and condition evaluation.

## Installation

```bash
npm install @flexauth/core
# or
bun add @flexauth/core
```

## Usage

```typescript
import { FlexAuth } from "@flexauth/core";
import { MemoryAdapter } from "@flexauth/core/adapters";

const auth = new FlexAuth({
  adapter: new MemoryAdapter()
});

// Check permissions
const allowed = await auth.can("user_123", "read", "document");
```
