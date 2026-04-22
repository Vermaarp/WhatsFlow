# WhatsApp Flows

A self-hosted dashboard to send automated **WhatsApp** messages to your customers using the official **WhatsApp Cloud API** — no per-message markup, no third-party subscription, no vendor lock-in.

Pair it with **Shopify Flow** (or any webhook source) for order confirmations, shipping updates, delivery alerts, refund notices, and post-purchase follow-ups.

- ✅ Free to run on **Vercel / Netlify / Deno Deploy / any Node host**
- ✅ Bring your own WhatsApp Cloud API credentials (direct from Meta — you control costs)
- ✅ Add/pause/delete flows from the UI — no code changes, no redeploys
- ✅ Built-in send logs
- ✅ Next.js 14 + Tailwind CSS

---

## Table of Contents

1. [What it does](#what-it-does)
2. [How the pieces fit together](#how-the-pieces-fit-together)
3. [Quick deploy (5 minutes)](#quick-deploy-5-minutes)
4. [Get your WhatsApp Cloud API credentials](#get-your-whatsapp-cloud-api-credentials)
5. [Create your first flow](#create-your-first-flow)
6. [Wire it up in Shopify Flow](#wire-it-up-in-shopify-flow)
7. [Local development](#local-development)
8. [Environment variables](#environment-variables)
9. [API reference](#api-reference)
10. [Cost comparison](#cost-comparison)
11. [FAQ / troubleshooting](#faq--troubleshooting)

---

## What it does

You place an order on your Shopify store → 4 days later the customer gets a branded WhatsApp message: "Hi! Your order is on the way…"

No support tickets. No manual messaging. No third-party Shopify app taking a cut.

Every message flow (confirmation, shipping, delivered, refund…) is configured from the dashboard. Copy a JSON snippet into Shopify Flow and you're done.

## How the pieces fit together

```
Shopify order
     │
     ▼
Shopify Flow  (waits N days — you define)
     │  POST with x-webhook-secret header
     ▼
Your deployment  /api/send-whatsapp
     │  (looks up config, forwards to Meta)
     ▼
WhatsApp Cloud API  (Meta)
     │
     ▼
Customer's WhatsApp
```

Three persisted objects (stored in Upstash Redis):
- `config` — your WhatsApp credentials, webhook secret, brand name
- `flows` — list of flows you've created in the UI
- `logs` — last 200 send attempts

## Quick deploy (5 minutes)

### 1. Fork this repo

Click **Fork** at the top-right on GitHub.

### 2. Create a free Upstash Redis database

- Go to [upstash.com](https://upstash.com) → sign in → **Create Database**
- Any region is fine. Free tier = 10K commands/day (plenty for order webhooks).
- Copy the **`UPSTASH_REDIS_REST_URL`** and **`UPSTASH_REDIS_REST_TOKEN`** shown on the database page.

### 3. Deploy to Vercel

- Go to [vercel.com/new](https://vercel.com/new) → import your fork
- Set environment variables:

  | Name | Value |
  |---|---|
  | `ADMIN_PASSWORD` | A password you'll use to sign in |
  | `UPSTASH_REDIS_REST_URL` | From step 2 |
  | `UPSTASH_REDIS_REST_TOKEN` | From step 2 |

- Click **Deploy**

*(Netlify / Deno Deploy / Render work the same way — same env vars.)*

### 4. Sign in and configure

Open your deployment URL → sign in with the password → go to **Settings** → paste your WhatsApp credentials (next section explains how to get them).

## Get your WhatsApp Cloud API credentials

1. Go to [developers.facebook.com](https://developers.facebook.com/) → **My Apps** → **Create App** → choose **Business**
2. Add the **WhatsApp** product
3. From the WhatsApp → **API Setup** page, copy the **Phone Number ID**
4. Create a **permanent access token**:
   - Go to **Business Settings** → **System Users** → create one with Admin role
   - Assign it to your WhatsApp Business Account
   - Generate a token with `whatsapp_business_messaging` + `whatsapp_business_management` scopes
   - Copy it (starts with `EAAG…`)
5. Get your message templates **approved**:
   - WhatsApp → **Message Templates** → **Create**
   - Pick category **Utility** (cheapest) or **Marketing**
   - Approval usually takes ~1–24 hours

Paste Phone Number ID + Access Token into the dashboard **Settings** page. Also set a **Webhook Secret** — any random string (e.g. run `openssl rand -hex 16`). You'll reuse it in Shopify Flow.

## Create your first flow

In the dashboard → **+ Add Flow**:

| Field | What to enter |
|---|---|
| **Flow Name** | Human label, e.g. "Shipping Confirmation" |
| **Trigger Event** | Informational — e.g. "Order Shipped" |
| **Delay** | Informational — actual timing is set in Shopify Flow |
| **Meta Template Name** | Must match an approved template **exactly**, e.g. `order_shipped_update` |
| **Message Preview** | Paste the template text for your own reference |

Click **Create Flow**. Then click the flow card to see the **Shopify Flow HTTP body** snippet you'll need.

## Wire it up in Shopify Flow

In Shopify admin → **Apps** → **Flow** → **Create workflow**:

1. **Trigger**: e.g. *Order created*
2. *(Optional)* **Wait** step: e.g. 4 days
3. **Action** → **Send HTTP request**:

   - **URL**: `https://your-deployment.vercel.app/api/send-whatsapp`
   - **Method**: `POST`
   - **Headers**:
     ```
     Content-Type: application/json
     x-webhook-secret: <the secret you saved in Settings>
     ```
   - **Body**:
     ```json
     {
       "phone": "{{order.customer.phone}}",
       "order_name": "{{order.name}}",
       "template": "order_shipped_update"
     }
     ```

4. **Turn on** the workflow

Every send is tracked in the **Logs** tab with status, error, and Meta message ID.

## Run with Docker

The easiest way to self-host on your own server (VPS, home lab, Coolify, Dokploy, Railway, Fly.io, etc.).

### Option A — `docker compose` (recommended)

```bash
cp .env.example .env.local
# edit .env.local: set ADMIN_PASSWORD + Upstash keys
docker compose up -d --build
```

Open [http://localhost:3000](http://localhost:3000). Logs: `docker compose logs -f`. Stop: `docker compose down`.

### Option B — plain `docker`

```bash
# build
docker build -t whatsflow .

# run
docker run -d --name whatsflow --restart unless-stopped -p 3000:3000 \
  -e ADMIN_PASSWORD=change-me \
  -e UPSTASH_REDIS_REST_URL=https://... \
  -e UPSTASH_REDIS_REST_TOKEN=... \
  whatsflow
```

### Behind a reverse proxy (Caddy example)

```caddy
whatsflow.example.com {
  reverse_proxy localhost:3000
}
```

(Nginx/Traefik work the same way — just forward to port 3000.)

### Image details

- Base: `node:20-alpine` (small, ~150MB final image)
- Multi-stage build using Next.js **standalone** output (no `node_modules` in the final image)
- Runs as non-root user `nextjs` (uid 1001)
- Exposes port `3000`

## Local development

```bash
git clone https://github.com/<you>/whatsapp-dashboard.git
cd whatsapp-dashboard
cp .env.example .env.local
# edit .env.local — at minimum set ADMIN_PASSWORD
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). If you skip Upstash, data lives in memory and resets every restart (fine for testing the UI).

**Requirements:** Node.js 18.17+ (Next.js 14 minimum).

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `ADMIN_PASSWORD` | **Yes** | Password for the dashboard. Leave unset only if you want it public (not recommended). |
| `UPSTASH_REDIS_REST_URL` | Recommended | Upstash REST URL. Without it, data is ephemeral. |
| `UPSTASH_REDIS_REST_TOKEN` | Recommended | Upstash REST token. |
| `SESSION_SECRET` | No | HMAC secret for session cookies. Defaults to `ADMIN_PASSWORD`. |
| `WHATSAPP_PHONE_NUMBER_ID` | No | Fallback if not set in Settings UI. |
| `WHATSAPP_ACCESS_TOKEN` | No | Fallback if not set in Settings UI. |
| `WEBHOOK_SECRET` | No | Fallback if not set in Settings UI. |

**Recommended:** set only `ADMIN_PASSWORD` + the two Upstash vars, and manage WhatsApp credentials from the Settings UI. Changes apply instantly with no redeploy.

## API reference

### `POST /api/send-whatsapp`

The only public endpoint. Call this from Shopify Flow (or any webhook source).

**Headers**
```
Content-Type: application/json
x-webhook-secret: <your secret>
```

**Body**
```json
{
  "phone": "+919876543210",
  "order_name": "#1234",
  "template": "order_shipped_update",
  "language": "en"   // optional, defaults to "en"
}
```

**Responses**
- `200 { "success": true, "message_id": "..." }` — queued with Meta
- `200 { "skipped": true, "reason": "Flow is paused" }` — flow exists but is paused
- `400` — missing `phone` or `template`
- `401` — wrong or missing `x-webhook-secret`
- `500` — credentials not configured
- `502` — Meta rejected the request (wrong template, expired token, etc.) — full error in logs

### Other routes

All other `/api/*` routes are for the dashboard UI and require the signed-in session cookie.

## Cost comparison

| Component | Cost |
|---|---|
| Vercel hosting | Free (Hobby) |
| Upstash Redis | Free (10K commands/day) |
| Shopify Flow | Included with Shopify |
| WhatsApp Cloud API (India, utility category) | ~₹0.50 / conversation |

**Realistic example — 500 orders/month:**
- This app: ~₹250/month (WhatsApp only)
- Typical third-party Shopify → WhatsApp apps: **₹3,000–15,000/month** + per-message fees

## FAQ / troubleshooting

**"WhatsApp send failed" in logs**
Click the row — the exact Meta error is shown. Most common causes:
- Template name doesn't match exactly (case-sensitive)
- Template not yet approved
- Access token expired (regenerate a permanent one via System User)
- Phone number not on an allowed list (in dev, add test recipients in Meta app setup)

**"Unauthorized" from the webhook**
The `x-webhook-secret` header in Shopify Flow doesn't match the one in Settings. They must be byte-identical.

**My dashboard shows "Storage: in-memory"**
You didn't set the Upstash env vars, or they're wrong. All flows/logs will disappear on the next cold start. Fix it in your host's env settings and redeploy.

**Can I send template variables ({{1}}, {{2}})?**
Not yet — the current send endpoint only handles templates with no parameters. Open an issue or PR if you need this.

**Can multiple teammates use it?**
There's a single admin password. For multi-user access you'd add proper auth (beyond this project's scope).

**Can I use it for non-Shopify sources?**
Yes — `/api/send-whatsapp` is a plain JSON webhook. Call it from Zapier, n8n, Make, your own backend, anywhere.

## License

MIT — fork it, modify it, resell it. Attribution appreciated but not required.
