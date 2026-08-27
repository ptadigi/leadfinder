-- Fix api_keys.user_id to allow NULL for server-generated keys
ALTER TABLE public.api_keys ALTER COLUMN user_id DROP NOT NULL;
