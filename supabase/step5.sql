-- Step 5: private bucket for customer-uploaded finished artwork (PDF/SVG/AI/PNG). Files live under <user id>/...
insert into storage.buckets(id, name, public) values ('artwork','artwork',false) on conflict do nothing;
create policy artwork_own_insert on storage.objects for insert with check (bucket_id = 'artwork' and (storage.foldername(name))[1] = auth.uid()::text);
create policy artwork_own_read on storage.objects for select using (bucket_id = 'artwork' and ((storage.foldername(name))[1] = auth.uid()::text or is_admin()));
