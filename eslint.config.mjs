import next from "eslint-config-next/core-web-vitals"
import nextTypescript from "eslint-config-next/typescript"

// Flat config straight from eslint-config-next: the Next.js rules plus
// react-hooks, jsx-a11y, import and typescript-eslint — the previous config
// wired up only the @next/next plugin, so hook-dependency bugs went unreported.
const config = [
  ...next,
  ...nextTypescript,
  {
    ignores: [".next/", "node_modules/", "out/", "next-env.d.ts"],
  },
]

export default config
