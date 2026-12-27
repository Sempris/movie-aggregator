# Deploying RateMix on one VPS

This is the cheapest way to run the whole site: one small Linux server runs Postgres, Redis, the API, the
ingestion worker and the web app with Docker Compose. [Caddy](https://caddyserver.com) sits in front and gets
free HTTPS certificates from Let's Encrypt.

Expected cost: about €5–6 a month for the server plus about $10 a year for a `.com` domain.

The setup uses three files:

| File                      | Purpose                                                                  |
| ------------------------- | ------------------------------------------------------------------------ |
| `docker-compose.prod.yml` | Production overrides: no public database ports, HTTPS URLs, auto-restart |
| `deploy/Caddyfile`        | HTTPS and the `www.` → bare-domain redirect                              |
| `.env.production.example` | Template for `.env`: your domain and the database password               |

## 1. Get the API keys

Follow [Getting API keys](../README.md#getting-api-keys) for TMDB, OMDb and Trakt. Only TMDB is strictly
required; without OMDb and Trakt those rating columns stay empty.

## 2. Buy a domain

Any registrar works. [Cloudflare Registrar](https://www.cloudflare.com/products/registrar/) sells at cost
(about $10.50 a year for `.com`, same price to renew) and includes free DNS. Avoid endings that are cheap
the first year and expensive to renew.

## 3. Rent a server

Pick a VPS with **at least 2 vCPU and 4 GB of RAM** and **Ubuntu 24.04**, for example OVHcloud VPS-1,
netcup VPS 500 or Hetzner CX23. 2 GB of RAM is too little for Postgres, Redis and two Node processes plus
image builds.

Add your SSH public key when you create it, then note the server's IPv4 address.

## 4. Point the domain at the server

In your DNS provider, add two records:

| Type | Name  | Value              |
| ---- | ----- | ------------------ |
| A    | `@`   | your server's IPv4 |
| A    | `www` | your server's IPv4 |

On Cloudflare, set both to **DNS only** (grey cloud). Caddy then handles HTTPS by itself. You can turn the
orange-cloud proxy on later, but then also set SSL/TLS mode to **Full (strict)**.

Wait until `ping yourdomain.com` shows your server's address before step 7.

## 5. Prepare the server

Log in with `ssh root@<server-ip>` and run:

```bash
apt update && apt upgrade -y
curl -fsSL https://get.docker.com | sh
ufw allow OpenSSH && ufw allow 80/tcp && ufw allow 443 && ufw --force enable
```

Optional but useful on a 4 GB server: add 2 GB of swap so image builds can't run out of memory.

```bash
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile && echo '/swapfile none swap sw 0 0' >> /etc/fstab
```

## 6. Get the code and configure it

```bash
git clone https://github.com/<you>/<repo>.git /opt/ratemix
cd /opt/ratemix
```

For a private repository, use a [deploy key](https://docs.github.com/en/authentication/connecting-to-github-with-ssh/managing-deploy-keys)
or a fine-grained personal access token.

**Domain and database password** (`/opt/ratemix/.env`):

```bash
cp .env.production.example .env
sed -i "s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$(openssl rand -hex 24)/" .env
nano .env        # set DOMAIN=yourdomain.com
```

**API settings** (`/opt/ratemix/apps/api/.env`):

```bash
cp apps/api/.env.example apps/api/.env
sed -i "s/^JWT_ACCESS_SECRET=.*/JWT_ACCESS_SECRET=$(openssl rand -hex 32)/" apps/api/.env
nano apps/api/.env   # fill in TMDB_API_KEY, OMDB_API_KEY, TRAKT_CLIENT_ID
```

You don't need to change the database, Redis, URL or cookie settings in `apps/api/.env`.
`docker-compose.prod.yml` sets those from `DOMAIN` and `POSTGRES_PASSWORD`, and its values take precedence.

## 7. Start it

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile full up -d --build
```

The first build takes a few minutes. Compose starts Postgres and Redis, runs the database migrations, then
starts the API, the worker, nginx and Caddy. Caddy requests the certificate on first start.

Check that everything is up:

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile full ps
```

`migrate` should show `Exited (0)`; everything else `Up`. Then open `https://yourdomain.com`. The catalog
fills in over the first few minutes as the worker pulls from TMDB.

To avoid typing the file list every time, add this to `~/.bashrc`:

```bash
alias dc='docker compose -f /opt/ratemix/docker-compose.yml -f /opt/ratemix/docker-compose.prod.yml --profile full'
```

The rest of this guide uses `dc`.

## 8. Optional: GitHub and Google sign-in

Create the OAuth apps as described in [Getting API keys](../README.md#getting-api-keys), but with production
callback URLs:

- GitHub: `https://yourdomain.com/auth/oauth/github/callback`
- Google: `https://yourdomain.com/auth/oauth/google/callback`

Put the IDs and secrets in `apps/api/.env`, then run `dc up -d`.

## 9. Optional: Google Analytics

See [google-analytics.md](google-analytics.md). It includes the cookie consent banner that German and EU
law require.

## 10. Optional: Buy Me a Coffee button

Add your Buy Me a Coffee page name (the part after `buymeacoffee.com/`) to `/opt/ratemix/.env`, then rebuild:

```bash
echo 'BUYMEACOFFEE_USERNAME=yourname' >> /opt/ratemix/.env
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile full up -d --build
```

A yellow button appears in the footer, and a compact one in the header on tablets and desktops. It's a plain
link, so nothing loads from Buy Me a Coffee until someone clicks it.

## 11. Cookie-free visitor statistics

Self-hosted Umami counts visits, page views and visit duration without a cookie banner. It needs
three values in `.env` and a DNS record for `stats.<domain>`: see [visitor-stats.md](visitor-stats.md).

## 12. Legal notice and privacy policy

Your name, address and email are required in `.env` before the site can be built: see
[legal-pages.md](legal-pages.md).

## Updating

```bash
cd /opt/ratemix && git pull && dc up -d --build && docker image prune -f
```

New database migrations run automatically before the API restarts.

If the update changed `deploy/Caddyfile` (for example a new subdomain), also recreate Caddy.
`git pull` replaces the file, but the running Caddy container keeps reading the old copy:

```bash
dc up -d --force-recreate caddy
```

Not sure whether it changed? Running it anyway is harmless; the site is unreachable for a few
seconds while Caddy restarts.

## Backups

The database is the only state worth keeping (Redis holds caches and job queues that rebuild themselves).
A nightly dump kept for 14 days:

```bash
mkdir -p /opt/backups
crontab -e
```

Add this line:

```cron
30 3 * * * cd /opt/ratemix && docker compose -f docker-compose.yml -f docker-compose.prod.yml exec -T postgres pg_dump -U ratemix ratemix | gzip > /opt/backups/ratemix-$(date +\%F).sql.gz && find /opt/backups -name '*.sql.gz' -mtime +14 -delete
```

These stay on the same server, so also copy them elsewhere now and then, or turn on your VPS provider's
backup option (usually about 20% of the server price).

Restore a dump (this replaces everything in the database):

```bash
dc stop api worker
dc exec -T postgres psql -U ratemix -d ratemix -c 'DROP SCHEMA public CASCADE; CREATE SCHEMA public;'
gunzip -c /opt/backups/ratemix-YYYY-MM-DD.sql.gz | dc exec -T postgres psql -U ratemix -d ratemix
dc up -d
```

## Troubleshooting

| Symptom                                          | What to check                                                                                                                                                                                                |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Browser shows a certificate error                | `dc logs caddy`. Usually DNS doesn't point at the server yet, or ports 80/443 are closed.                                                                                                                    |
| `set LEGAL_NAME in the .env file` (or `LEGAL_…`) | Your details for the legal notice are missing: see [legal-pages.md](legal-pages.md).                                                                                                                         |
| `set DOMAIN in .env` / `set POSTGRES_PASSWORD`   | `.env` is missing in `/opt/ratemix`, or the value is empty.                                                                                                                                                  |
| `api` keeps restarting                           | `dc logs api`. A placeholder `JWT_ACCESS_SECRET` is refused in production.                                                                                                                                   |
| Site loads but no movies                         | `dc logs worker`. Look for a missing or wrong `TMDB_API_KEY`.                                                                                                                                                |
| `password authentication failed`                 | Postgres keeps the password from its first start. If you changed `POSTGRES_PASSWORD` afterwards, change it inside Postgres too: `dc exec postgres psql -U ratemix -c "ALTER USER ratemix PASSWORD '<new>'"`. |
| Build is killed or freezes                       | Out of memory: add the swap file from step 5.                                                                                                                                                                |
