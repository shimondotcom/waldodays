-- Waldo Pro / custom domains are switched off for now (PRO_ENABLED = false in
-- _shared/plans.js). The table and columns stay; only the 10-minute check job
-- is removed. To bring it back, reschedule it as in 20261211000001_custom_domains.sql.
do $$
begin
  if exists (select 1 from cron.job where jobname = 'waldo-custom-domains') then
    perform cron.unschedule('waldo-custom-domains');
  end if;
end $$;
