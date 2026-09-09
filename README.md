# SAMVAD Frontend

Next.js (App Router) + TypeScript + Tailwind dashboard. See [`../docs/02-frontend.md`](../docs/02-frontend.md).

## Dev

```bash
npm install
npm run dev        # http://localhost:3000
```

Set `NEXT_PUBLIC_API_BASE_URL` in `.env.local` (see `../infra/env/frontend.env.example`).

## Layout

```
app/           App Router routes (dashboard shell now; screens wired in later phases)
components/    UI components (ApiStatus now; graph/timeline/charts later)
lib/           api base helper (typed OpenAPI client added later)
```

Graph viz (sigma.js), timeline scrubber, charts, and the typed API client arrive in Phases 2–6.
