# Cookie-free visitor statistics (Umami)

RateMix counts visits, page views and visit duration with a self-hosted
[Umami](https://umami.is), alongside Google Analytics. It needs **no cookie banner**: nothing is
stored on or read from the visitor's device, and no data leaves your server. It counts everyone,
including visitors who decline Google Analytics, so its numbers will be higher than GA's.

How it stays consent-free:

- The site sends page views itself to `https://<your-domain>/insights/api/send`. There's no
  third-party script, no cookies and no browser storage.
- Umami identifies a visitor by an anonymous code made from the IP address and browser, which
  **changes every day** (`SALT_ROTATION=daily`). The IP address itself is never stored.
- Browsers sending **Do Not Track** or **Global Privacy Control** aren't counted.
- A page view counts when the page changes; typing in the search box doesn't. When the tab is
  hidden or closed a `visit-end` event is sent, so time on the last page counts towards the visit's
  duration. It appears under Events in the dashboard.

The dashboard is at `https://stats.<your-domain>`, user name `admin`.

## Setup (once)

**1. DNS.** Add an A record named `stats` pointing to your server's IP, next to the ones for `@`
and `www`. On Cloudflare, keep it **DNS only** (grey cloud).

**2. Settings.** On the server, add three values to `/opt/ratemix/.env`:

```bash
cd /opt/ratemix
echo "UMAMI_APP_SECRET=$(openssl rand -hex 32)" >> .env
echo "UMAMI_WEBSITE_ID=$(cat /proc/sys/kernel/random/uuid)" >> .env
echo 'UMAMI_ADMIN_PASSWORD=choose-a-long-password' >> .env
```

Then put in your own password (letters, digits and dashes only; replace `MyLongPassword-2026`):

```bash
sed -i 's/^UMAMI_ADMIN_PASSWORD=.*/UMAMI_ADMIN_PASSWORD=MyLongPassword-2026/' .env
grep UMAMI .env   # should list exactly three lines
```

`UMAMI_ADMIN_PASSWORD` replaces Umami's well-known default login (`admin` / `umami`) before the
dashboard is reachable. If you change the password later in Umami's settings, your change is
kept; the value in `.env` is only used while the default is still in place.

**3. Deploy** as usual:

```bash
git pull && docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile full up -d --build
```

This creates Umami's database inside the existing Postgres, starts Umami, replaces the default
password and registers the site, then rebuilds the web app with the website ID.

Then recreate Caddy so it picks up the new `stats.` address from `deploy/Caddyfile` (without this,
`https://stats.<your-domain>` is unreachable):

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile full up -d --force-recreate caddy
```

**4. Check.**

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile full ps umami umami-db umami-setup
```

`umami` should be `Up (healthy)`, `umami-db` and `umami-setup` `Exited (0)`. Then open
`https://stats.<your-domain>`, log in as `admin` with your password, and open the RateMix website.
Visit your site in another window; within a few seconds it shows up under **Realtime**.

## Privacy policy

Mention the statistics in your privacy policy (Datenschutzerklärung): self-hosted Umami, no
cookies, no data passed to third parties, anonymous visitor codes that change daily, IP addresses
not stored, legal basis legitimate interest (Art. 6(1)(f) GDPR). The generators listed in
[google-analytics.md](google-analytics.md) have a ready-made Umami section. This is not legal advice.

## Good to know

- **Updates:** the image is pinned to Umami `3.5` (bug fixes, no major upgrades). A rebuild picks
  up the latest 3.5.x.
- **Backups:** Umami's data lives in the `umami` database of the same Postgres. To include it in the
  nightly backup, add a second `pg_dump -U ratemix umami` next to the RateMix one.
- **Turning it off:** clear `UMAMI_WEBSITE_ID` (keep the other two values) and rebuild. The site stops
  sending page views; the dashboard and its data stay.
