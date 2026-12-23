// The page's Content-Security-Policy blocks eval. Zod 4 compiles object schemas
// with `new Function` unless told not to, and it reads this setting when a schema
// is created, so every schema must import `z` from here.

import { z } from 'zod'

z.config({ jitless: true })

export { z }
