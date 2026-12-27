# Legal notice and privacy policy

The footer links to a legal notice (`/impressum`) and a privacy policy (`/privacy`), both in German
and English. Visitors with a German browser see German first. The cookie banner and the sign-in page link
to them as well.

**This is not legal advice.** The texts describe what the software does, but have them checked before you
earn money with the site, for example by a lawyer or against a generator such as
[e-recht24.de](https://www.e-recht24.de) or [datenschutz-generator.de](https://datenschutz-generator.de).

## Your details (required)

Your name, address and email come from `/opt/ratemix/.env`, not from the code, because the repository is
public. Production builds stop with a message until they are set.

```bash
cat >> /opt/ratemix/.env <<'END'
LEGAL_NAME='First name Last name'
LEGAL_ADDRESS='Street 1; 12345 City; Germany'
LEGAL_EMAIL='you@example.com'
LEGAL_PHONE=''
END
```

Keep the single quotes and separate address lines with semicolons. Then deploy as usual.

Only this file on the server counts. Don't commit your details: an `.env.production` in the repository isn't read
by the deployment, and everyone could see it.

- **Address:** a real postal address where you can receive letters. A P.O. box is not enough.
- **Email:** one you read. Requests to see or delete data arrive there.
- **Phone:** optional here. German chambers of commerce say a second quick way to reach you is needed besides
  email; a phone number is the simplest one.

## Check that the policy matches your setup

| The policy says                                | Where to check                                                                                                                    |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| The server is hosted by netcup, on your behalf | Conclude the data processing agreement (AVV) in netcup's customer panel. Another host: change `PrivacyDe.vue` and `PrivacyEn.vue` |
| Google deletes usage data after 2 months       | Google Analytics → Admin → Data retention: 2 months. Also accept Google's data processing terms under Account settings            |
| Backups are kept for up to 14 days             | The backup job in [deploy-vps.md](deploy-vps.md)                                                                                  |

The Google Analytics and Buy Me a Coffee parts only appear when those are switched on. If you set
`VITE_SENTRY_DSN` (error reports to Sentry), the policy needs a section about it.

## Deleting an account

There is no delete button yet, so a visitor asks by email. Check that the request comes from the account's
own address, then run this on the server with their email:

```bash
cd /opt/ratemix && docker compose -f docker-compose.yml -f docker-compose.prod.yml exec postgres psql -U ratemix -c "DELETE FROM users WHERE lower(email) = lower('visitor@example.com')"
```

`DELETE 1` means the account, its mix and its sign-ins are gone.

## Changing the texts

They are in `apps/web/src/components/legal/PrivacyDe.vue` and `PrivacyEn.vue`, and
`apps/web/src/views/LegalNoticeView.vue`. Update both languages and the date whenever the site stores, logs
or loads something new. The access logs contain no IP addresses on purpose, because the policy says so.
