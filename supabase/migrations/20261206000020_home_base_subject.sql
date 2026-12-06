-- The home base request subject used the friend's first name, and for contacts
-- saved without a name that was their email handle ("Where in the world are you
-- based, asterman?"). The new subject needs no name. Only replaces the old
-- default, so an admin's own edit is kept.
update public.email_templates
set subject = '{{requester_name}} asked where you''re based 🌍', updated_date = now()
where name = 'home_base_request'
  and subject = 'Where in the world are you based, {{friend_first_name}}? 🌍';
