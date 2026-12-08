-- Step 4: admin support. Run after step3.sql.
insert into storage.buckets(id, name, public) values ('production','production',false) on conflict do nothing;
create policy prod_files_admin on storage.objects for all using (bucket_id = 'production' and is_admin()) with check (bucket_id = 'production' and is_admin());
create policy nt_admin_insert on notifications for insert with check (is_admin());
-- To make someone an admin (run once per admin):
--   update profiles set role = 'admin' where id = '<auth user id>';
