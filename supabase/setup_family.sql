-- Run once after schema.sql. Replace the two emails, then run.
with f as (insert into families (child_name) values ('CHILD_NAME_HERE') returning id)
insert into members (family_id, email, role)
select id, e, 'parent' from f, unnest(array['MOM_EMAIL_HERE','DAD_OUTLOOK_EMAIL_HERE']) e;
