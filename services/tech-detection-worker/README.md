# Tech Detection Worker (Playwright on Render)

This service runs **Playwright** (Chromium) to detect website technologies when the main Seekter app cannot run a browser (e.g. on Vercel). The main app calls this worker over HTTP when `TECH_DETECTION_WORKER_URL` is set.

## What’s in this folder

| Item | Purpose |
|------|--------|
| `src/index.ts` | Express server: `POST /detect` (body: `{ "url": "https://..." }`) and `GET /health` |
| `src/detector.ts` | Same Playwright + pattern-matching logic as `lib/services/tech-detector.ts` in the main app |
| `Dockerfile` | Builds and runs the worker using a Playwright Docker image (Chromium included) |
| `package.json` / `tsconfig.json` | Node + TypeScript setup for the worker |

## What the main app does

- In **`lib/services/tech-detector.ts`**: when Playwright is needed, the app first checks **`TECH_DETECTION_WORKER_URL`**.
  - If set → it **POSTs** `{ "url": "<url>" }` to `{TECH_DETECTION_WORKER_URL}/detect` and uses the JSON result.
  - If not set (or request fails) → it runs Playwright **locally** (only works where Chromium can run, e.g. your machine).

So:
- **Local dev**: You can leave `TECH_DETECTION_WORKER_URL` unset and use local Playwright, or set it to `http://localhost:4000` and run this worker locally.
- **Production (Vercel)**: Set `TECH_DETECTION_WORKER_URL` to your Render (or Fly) worker URL so Playwright runs on Render instead of Vercel.

---

## What you need to do

### 1. Deploy this worker to Render.com

1. **Push the repo** (including the `services/tech-detection-worker` folder and its `Dockerfile`) to GitHub.

2. **Create a Web Service on Render**
   - Dashboard → **New** → **Web Service**.
   - Connect the same GitHub repo.
   - **Root directory**: set to **`services/tech-detection-worker`** (so Render uses this folder and its Dockerfile).
   - **Runtime**: **Docker** (Render will use the `Dockerfile` in that root).
   - **Instance type**: Free or paid (Free has cold starts after ~15 min idle).
   - Create the service. Render will run `docker build` and then start the container. The app listens on **PORT** (Render sets this; the Dockerfile uses 4000 as default).

3. **Note the worker URL**  
   After deploy you’ll get a URL like:
   - `https://tech-detection-worker-xxxx.onrender.com`  
   No trailing slash. This is your **worker base URL**.

### 2. Point the main app at the worker (Vercel)

1. In **Vercel** → your project → **Settings** → **Environment Variables**.
2. Add:
   - **Name**: `TECH_DETECTION_WORKER_URL`
   - **Value**: your Render worker URL, e.g. `https://tech-detection-worker-xxxx.onrender.com`
   - Apply to **Production** (and Preview if you want).

3. **Redeploy** the main app so the new env var is used.

After that, when someone uses Find Websites and the app needs Playwright, it will call your Render worker instead of trying to run Chromium on Vercel.

### 3. (Optional) Test the worker locally

From the **repo root**:

```bash
cd services/tech-detection-worker
npm install
npm run build
npm start
```

Then in another terminal, or from the main app:

- Health: `curl http://localhost:4000/health`
- Detect: `curl -X POST http://localhost:4000/detect -H "Content-Type: application/json" -d '{"url":"https://example.com"}'`

To test the main app against the local worker, set in `.env.local`:

```env
TECH_DETECTION_WORKER_URL=http://localhost:4000
```

**If you see "Executable doesn't exist" or "chromium_headless_shell" missing:**  
Run `npx playwright install chromium` inside `services/tech-detection-worker` (or run `npm install` there; the `postinstall` script installs Chromium).

---

## Summary

| You | Action |
|-----|--------|
| **Built** | Worker in `services/tech-detection-worker` (Express + Playwright in Docker). Main app in `lib/services/tech-detector.ts` calls it when `TECH_DETECTION_WORKER_URL` is set. |
| **You do** | 1) Deploy the worker to Render (Docker, root dir `services/tech-detection-worker`). 2) Set `TECH_DETECTION_WORKER_URL` in Vercel to the Render URL. 3) Redeploy the main app. |

If you want, we can next add a small “Deploy to Render” button or one-command deploy script; otherwise the steps above are enough to run Playwright on Render and use it from Vercel.
