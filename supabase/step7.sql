-- Step 7: approved proof marks the order's saved designs as approved (PRD: "approved artwork is stored for repeat ordering").
create or replace function on_approval_design() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.decision = 'approved' then
    update saved_designs set approved = true where id in (
      select oi.design_id from order_items oi join proof_versions pv on pv.order_id = oi.order_id where pv.id = new.proof_id and oi.design_id is not null);
  end if; return new; end $$;
create trigger approvals_design after insert on approvals for each row execute function on_approval_design();
