# Going Live — Deploy Checklist

How the pieces fit:

| Piece | Where it lives | Cost |
|---|---|---|
| React site (what visitors see) | Cloudflare Pages | Free |
| Node API + live scoreboard (socket.io) | DigitalOcean App Platform | ~$5/mo |
| Database | MongoDB Atlas (free M0 cluster) | Free |
| Domain + DNS | Cloudflare (already set up) | Already owned |

The site and the API deploy straight from the GitHub repo
(`schmitty890/CarolinaWiffleLeague`), so pushing to `master` updates both.

**Secrets rule:** connection strings, the JWT secret, and any email password get
pasted directly into the hosting dashboards — never into chat, never committed.

Throughout this guide, `YOURDOMAIN.com` means the league's real domain.

---

## 1. MongoDB Atlas — the database

1. Log in at cloud.mongodb.com → **Create** a new cluster → pick **M0 (Free)**,
   provider AWS, region **us-east-1** (closest to Charlotte).
2. **Database Access** → Add New Database User → username `cwl-app`, click
   **Autogenerate Secure Password** and copy it somewhere safe for step 2 below.
   Role: *Read and write to any database*.
3. **Network Access** → Add IP Address → **Allow access from anywhere**
   (0.0.0.0/0). (DigitalOcean's basic apps don't have a fixed IP, so this is
   the standard setup; the password is what protects the database.)
4. **Connect** → *Drivers* → copy the connection string. Replace `<password>`
   with the real password and add the database name before the `?`:

   ```
   mongodb+srv://cwl-app:PASSWORD@cluster...mongodb.net/carolinawiffle?retryWrites=true&w=majority
   ```

## 2. DigitalOcean App Platform — the API server

1. DigitalOcean → **Apps** → Create App → connect GitHub → pick
   `schmitty890/CarolinaWiffleLeague`, branch `master`, autodeploy on.
2. Edit the detected component:
   - **Source directory:** `server`
   - **Type:** Web Service
   - **Build command:** `npm install` · **Run command:** `npm start`
   - **HTTP port:** `5001`
   - **Instance:** Basic, the cheapest size (~$5/mo)
3. **Environment variables** (mark each as *Encrypted*):

   | Key | Value |
   |---|---|
   | `MONGODB_URI` | the Atlas string from step 1 |
   | `JWT_SECRET` | a long random string — generate one with `openssl rand -base64 48` |
   | `CLIENT_URL` | `https://YOURDOMAIN.com` |
   | `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` / `EMAIL_FROM` | *(optional — see step 6)* |

4. Create the app and wait for the first deploy. Note the app's URL
   (something like `cwl-api-xxxxx.ondigitalocean.app`) — you need it for DNS.
5. Sanity check: open
   `https://<that-url>/api/seasons/signup` in a browser — JSON (even
   `{"season":null}`) means the server and database are talking.

## 3. Cloudflare Pages — the website

1. Cloudflare dashboard → **Workers & Pages** → Create → **Pages** →
   Connect to Git → pick the repo, branch `master`.
2. Build settings:
   - **Root directory:** `client`
   - **Build command:** `npm run build`
   - **Output directory:** `build`
3. **Environment variables** (build-time):
   - `REACT_APP_API_BASE` = `https://api.YOURDOMAIN.com`
   - `REACT_APP_PRELAUNCH` — leave it **unset** to launch in pre-launch mode:
     visitors see only the interest/signup landing experience (home page,
     survey, join-the-league, registration), while admins see the whole site.
     When you're ready to unveil the full site, set it to `false` and
     redeploy. That's the only switch.
4. Deploy. (Client-side routes like `/join-the-league` already work on refresh
   thanks to `client/public/_redirects`.)

## 4. DNS — point the domain at both

In Cloudflare DNS for the domain:

| Type | Name | Target |
|---|---|---|
| CNAME | `@` (root) | set via Pages → Custom domains → add `YOURDOMAIN.com` |
| CNAME | `www` | same — add `www.YOURDOMAIN.com` as a custom domain in Pages |
| CNAME | `api` | the DigitalOcean app hostname from step 2.4 — in DO, also add `api.YOURDOMAIN.com` under the app's **Settings → Domains** |

Give it a few minutes, then `https://YOURDOMAIN.com` is the site and
`https://api.YOURDOMAIN.com/api/seasons/signup` is the API.

## 5. First real content (no demo data in production!)

Never run the demo seed scripts against the production database — they're for
local preview only.

1. Register your own account on the live site.
2. Make yourself admin (one-time): Atlas → Browse Collections →
   `carolinawiffle.users` → find your user → edit `role` to `"admin"`.
   (Alternative: temporarily set `MONGODB_URI` in `server/.env` to the Atlas
   string and run `node scripts/promote-admin.js your@email`, then set it back.)
3. Log back in → `/admin`:
   - **Leagues:** create the league (name, Discord/Instagram links).
   - **Seasons:** create *2027 Season* — status **upcoming**, **registration
     open** checked, deadline **March 1, 2027**, start/end dates, candidate
     Saturdays.
   - **News:** publish the signup announcement post.
4. Set the pickup-day date (when picked) in
   `client/src/components/home/EventBanner.js` and push.

## 6. Email (optional, any time)

Without SMTP settings the site works fine — invited players just see invites
on the site instead of getting an email. To turn email on: create a Gmail App
Password (Google Account → Security → 2-Step Verification → App passwords),
then fill the five SMTP variables in the DigitalOcean app's environment
(SMTP_HOST `smtp.gmail.com`, SMTP_PORT `587`, SMTP_USER your Gmail,
SMTP_PASS the app password, EMAIL_FROM `Carolina Wiffle League <your@gmail>`).

## 7. Launch smoke test

On the live URL: register a test account → create a team (pay nothing yet) →
log out → submit the interest survey → log in as admin and check
`/admin/interest` and the signup banner on the home page. Then regenerate the
flyer with the real link:

```
node marketing/generate-flyer.mjs https://YOURDOMAIN.com/join-the-league
```

…and the announcement post is good to go.
