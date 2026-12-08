-- Step 3: proof workflow tightening + private proofs bucket. Run after schema.sql.
create or replace function on_approval() returns trigger language plpgsql security definer set search_path = public as $$
declare pv proof_versions; latest int; begin
  select * into pv from proof_versions where id = new.proof_id;
  select max(version) into latest from proof_versions where order_id = pv.order_id;
  if pv.version <> latest then raise exception 'Only the latest proof version can be answered'; end if;
  update proof_versions set status = new.decision::text::proof_status where id = new.proof_id;
  if new.decision = 'approved' then
    insert into production_jobs(order_id, files_unlocked) values (pv.order_id, true)
      on conflict (order_id) do update set files_unlocked = true, updated_at = now();
    update orders set status = 'production', updated_at = now() where id = pv.order_id;   -- approval gate -> production
  else
    update orders set status = 'artwork', updated_at = now() where id = pv.order_id;      -- back to artwork for v+1
  end if;
  return new; end $$;

insert into storage.buckets(id, name, public) values ('proofs','proofs',false) on conflict do nothing;
-- Proof files are stored as <order_id>/v<N>.png ; customers may read only their own orders' proofs.
create policy proofs_read on storage.objects for select using (
  bucket_id = 'proofs' and (is_admin() or owns_order(((storage.foldername(name))[1])::uuid)));
create policy proofs_admin_write on storage.objects for all using (bucket_id = 'proofs' and is_admin()) with check (bucket_id = 'proofs' and is_admin());
