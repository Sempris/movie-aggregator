-- One-time setup for the cookie-free visitor statistics (Umami), run by the umami-setup service
-- after Umami has created its tables. Safe to run on every deploy.
--   :pw      UMAMI_ADMIN_PASSWORD
--   :website UMAMI_WEBSITE_ID
--   :domain  DOMAIN

-- Umami's first start creates the user "admin" with the publicly known password "umami".
-- Replace it with UMAMI_ADMIN_PASSWORD, but only while that default is still in place, so a
-- password changed later in Umami's settings is kept. pgcrypto's bcrypt hashes are the same
-- format Umami checks passwords against.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

UPDATE "user"
SET password = crypt(:'pw', gen_salt('bf', 10))
WHERE username = 'admin'
  AND password = '$2b$10$BUli0c.muyCW1ErNJc3jL.vFRFtFJWrT8/GcR4A.sUdCznaXiqFXa';

-- Register the site under the ID the web app is built with, so nothing has to be copied out of
-- the dashboard. An existing website with this ID is left as it is.
INSERT INTO website (website_id, name, domain, user_id, created_by)
SELECT CAST(:'website' AS uuid), 'RateMix', :'domain', user_id, user_id
FROM "user"
WHERE username = 'admin'
ON CONFLICT (website_id) DO NOTHING;

-- Fail loudly if the default login is somehow still active.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "user"
    WHERE username = 'admin'
      AND password = '$2b$10$BUli0c.muyCW1ErNJc3jL.vFRFtFJWrT8/GcR4A.sUdCznaXiqFXa'
  ) THEN
    RAISE EXCEPTION 'Umami still has its default admin password';
  END IF;
END
$$;
