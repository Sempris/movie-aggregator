# Adding Google Analytics

RateMix has built-in support for Google Analytics 4 (GA4). It stays off until you give it a measurement
ID. When it's on:

- Visitors see a small banner with **Accept** and **Decline**. Nothing from Google loads and no cookie is
  set until someone clicks Accept. That is what German and EU law (GDPR, TDDDG) require for analytics
  cookies.
- The choice is remembered in the browser. Visitors can change it any time with **Cookie settings** in
  the footer. Declining removes the Google Analytics cookies.
- A page view is counted when someone opens a different page. Typing in the search box doesn't count.

## 1. Create a Google Analytics property

1. Go to [analytics.google.com](https://analytics.google.com) and sign in with your Google account.
2. Click **Start measuring** (or **Admin → Create → Account** if you already use Analytics).
3. **Account:** enter a name, e.g. `RateMix`. The data-sharing checkboxes are optional; you can untick
   them all.
4. **Property:** name `rate-mix.cc`, time zone **Germany**, currency **Euro**.
5. **Business details and objectives:** answer anything; it only changes which reports Google shows first.
6. Accept the terms. In the same flow (or later under **Admin → Account settings**) also accept the
   **data processing terms**. That is Google's data processing agreement, which you need under GDPR.
7. **Data collection:** choose **Web**, enter `https://rate-mix.cc` as the website URL and `RateMix` as
   the stream name, then click **Create stream**.

You now see the stream details. Copy the **Measurement ID** at the top right. It looks like
`G-AB12CD34EF`.

## 2. Turn off Google's automatic page tracking

RateMix counts page views itself. If Google counts them too, every page shows up twice.

1. On the stream details page, open **Enhanced measurement** (gear icon).
2. Under **Page views**, click **Show advanced settings**.
3. Turn off **Page changes based on browser history events**, then click **Save**.

Leave the rest of enhanced measurement as it is.

## 3. Recommended privacy settings

In **Admin**, under the property:

- **Data collection and modification → Data retention:** keep **2 months**.
- **Data collection and modification → Data collection:** keep **Google signals** off.

GA4 doesn't store visitors' IP addresses, so there is no separate IP anonymization setting.

## 4. Switch it on on the server

This needs the version of RateMix that contains this guide. Log in with `ssh root@<server-ip>` and run:

```bash
cd /opt/ratemix && git pull
```

Add your measurement ID to `/opt/ratemix/.env` (replace the example ID with yours):

```bash
grep -q '^GA_MEASUREMENT_ID=' .env && sed -i 's|^GA_MEASUREMENT_ID=.*|GA_MEASUREMENT_ID=G-AB12CD34EF|' .env || echo 'GA_MEASUREMENT_ID=G-AB12CD34EF' >> .env
```

The ID is built into the website's files, so the web image has to be rebuilt:

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile full up -d --build
```

## 5. Check that it works

1. Open `https://rate-mix.cc` in a **private window**. The banner should appear at the bottom.
2. Click **Accept** and open a movie or two.
3. In Google Analytics, open **Reports → Realtime**. Within a minute you should see 1 active user.

If nothing shows up, turn off ad blockers and privacy extensions for the test; most of them block Google
Analytics. Visitors who block it, or who click Decline, are not counted. Expect your numbers to be lower
than your real traffic.

## 6. Update your privacy policy

A public website in Germany needs an Impressum and a privacy policy (Datenschutzerklärung). With Google
Analytics on, the privacy policy must mention it: that GA4 is used, based on consent, that data goes to
Google (including possibly to the USA), the retention period, and how to withdraw consent (the Cookie
settings link). Generators such as [e-recht24.de](https://www.e-recht24.de) or
[datenschutz-generator.de](https://datenschutz-generator.de) produce this text. This is not legal advice.

Movie pages also embed **YouTube trailers**. They load only when a visitor presses Play (nothing is requested
from YouTube or Google before that), through YouTube's privacy-enhanced mode (`youtube-nocookie.com`). The
privacy policy should still mention YouTube embeds; the generators above have a ready-made YouTube section.

## Turning it off

Empty the value (`GA_MEASUREMENT_ID=`) in `/opt/ratemix/.env` and run the rebuild command from step 4.
The banner and the footer link disappear.

## Alternatives without a cookie banner

If you only want visit counts, cookieless tools need no consent banner. They're also not blocked as
often. Examples: [Cloudflare Web Analytics](https://www.cloudflare.com/web-analytics/) (free, works with
your Cloudflare account) or self-hosted [Umami](https://umami.is). RateMix doesn't include these, but each
is one script tag.
