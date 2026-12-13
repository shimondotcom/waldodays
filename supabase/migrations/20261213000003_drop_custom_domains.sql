-- The custom domain feature was removed: drop its table and lookup function
-- (from 20261211000001_custom_domains.sql and 20261212000001_custom_domain_brand_style.sql).
-- users.pro_monthly_emails and the plan check stay: they belong to Pro billing.
drop function if exists public.waldo_custom_domain_site(text);
drop table if exists public.custom_domains;
