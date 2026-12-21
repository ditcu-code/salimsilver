-- Automatically revalidate Next.js blog cache when published posts change.
-- Requires `pg_net` and a Vault secret named `revalidation_secret`.

CREATE SCHEMA IF NOT EXISTS private;

CREATE OR REPLACE FUNCTION private.notify_revalidate_posts()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_secret text;
  v_should_revalidate boolean := false;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_should_revalidate := COALESCE(NEW.published, false);
  ELSIF TG_OP = 'DELETE' THEN
    v_should_revalidate := COALESCE(OLD.published, false);
  ELSIF TG_OP = 'UPDATE' THEN
    -- Skip views-only increments; revalidate only when published visibility or visible content changes
    IF (COALESCE(NEW.published, false) OR COALESCE(OLD.published, false)) AND (
      OLD.published IS DISTINCT FROM NEW.published OR
      OLD.published_at IS DISTINCT FROM NEW.published_at OR
      OLD.slug IS DISTINCT FROM NEW.slug OR
      OLD.title IS DISTINCT FROM NEW.title OR
      OLD.title_en IS DISTINCT FROM NEW.title_en OR
      OLD.excerpt IS DISTINCT FROM NEW.excerpt OR
      OLD.excerpt_en IS DISTINCT FROM NEW.excerpt_en OR
      OLD.content IS DISTINCT FROM NEW.content OR
      OLD.content_en IS DISTINCT FROM NEW.content_en OR
      OLD.cover_image_url IS DISTINCT FROM NEW.cover_image_url OR
      OLD.featured IS DISTINCT FROM NEW.featured OR
      OLD.tags IS DISTINCT FROM NEW.tags OR
      OLD.meta_title IS DISTINCT FROM NEW.meta_title OR
      OLD.meta_title_en IS DISTINCT FROM NEW.meta_title_en OR
      OLD.meta_description IS DISTINCT FROM NEW.meta_description OR
      OLD.meta_description_en IS DISTINCT FROM NEW.meta_description_en
    ) THEN
      v_should_revalidate := true;
    END IF;
  END IF;

  IF NOT v_should_revalidate THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  SELECT decrypted_secret
  INTO v_secret
  FROM vault.decrypted_secrets
  WHERE name = 'revalidation_secret'
  LIMIT 1;

  IF v_secret IS NOT NULL AND v_secret <> '' THEN
    PERFORM net.http_post(
      url := 'https://salimsilver.com/api/revalidate?tag=posts&secret=' || v_secret,
      headers := '{"Content-Type": "application/json"}'::jsonb,
      body := '{}'::jsonb
    );
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_revalidate_posts ON public.posts;

CREATE TRIGGER trg_revalidate_posts
AFTER INSERT OR UPDATE OR DELETE ON public.posts
FOR EACH ROW
EXECUTE FUNCTION private.notify_revalidate_posts();
