-- Comments are inserted by the server only after Turnstile verification.
drop policy if exists "Allow insert for everyone" on "public"."blog_comments";
