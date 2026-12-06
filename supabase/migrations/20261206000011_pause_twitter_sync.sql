-- X (Twitter) location sync is paused: X's Pay-Per-Use plan has no v1.1
-- account/update_profile, and the v2 API documents no way to change a profile
-- location. The Connect X card is hidden in the app (ShareProfileSection.jsx).
--
-- The hourly job stays scheduled but inactive. The location / home base
-- triggers stay; they only call X for connected accounts, and there are none.
-- To resume:
--   select cron.alter_job(jobid, active := true) from cron.job where jobname = 'waldo-twitter-sync';
select cron.alter_job(jobid, active := false) from cron.job where jobname = 'waldo-twitter-sync';
