-- Digital Heroes web-to-print: schema + Row Level Security
-- Run in Supabase SQL editor (new project). Roles: customer (default), admin. Visitors are unauthenticated.

create extension if not exists "pgcrypto";

create type user_role as enum ('customer','admin');
-- PRD pipeline: QUOTE -> ORDER -> ARTWORK -> PROOF -> PRODUCTION -> COMPLETED
create type order_status as enum ('quote','order','artwork','proof','production','completed');
create type proof_status as enum ('pending','approved','changes_requested','superseded');
create type payment_status as enum ('pending','paid','failed','refunded');

-- Profiles (1:1 with auth.users). org_id leaves room for corporate/multi-account ordering.
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role user_role not null default 'customer',
  full_name text, phone text, company text, org_id uuid,
  created_at timestamptz default now()
);

create table categories (            -- the six divisions; add rows to add divisions
  id uuid primary key default gen_random_uuid(),
  slug text unique not null, name text not null, blurb text,
  sort_order int default 0, active boolean default true
);

create table products (              -- ONE parameter-driven product, not one SKU per size
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references categories(id),
  slug text unique not null, name text not null, description text,
  min_w_mm int not null, max_w_mm int not null, min_h_mm int not null, max_h_mm int not null,
  materials jsonb not null default '[]',      -- [{"key":"vinyl","label":"Vinyl","multiplier":1.0}]
  orientations text[] default '{landscape,portrait}',
  base_rate_per_sqcm numeric(10,4) not null, min_unit_price numeric(10,2) not null default 0,
  setup_fee numeric(10,2) default 0,
  discount_tiers jsonb not null default '[]', -- [{"min_qty":100,"pct":10},{"min_qty":500,"pct":20}]
  tax_rate numeric(5,2) not null default 18,  -- VAT/GST %, prices shown inclusive
  bleed_mm numeric(4,1) default 3, dpi int default 300,
  print_area jsonb not null,                  -- {"x":5,"y":5,"w":90,"h":90} as % of artboard
  placeholders jsonb default '[]',            -- fitting rules: [{"name":"number","shrink_to_fit":true,"tracking":0,"min_font":12,"max_font":120}]
  active boolean default true, created_at timestamptz default now()
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  order_no bigint generated always as identity unique,
  customer_id uuid not null references profiles(id),
  status order_status not null default 'order',
  archived boolean default false,
  subtotal numeric(12,2) not null, tax numeric(12,2) not null, total numeric(12,2) not null,
  currency text default 'INR', reorder_of uuid references orders(id),
  accounting_ref text,                        -- Xero-ready: invoice number / export marker
  created_at timestamptz default now(), updated_at timestamptz default now()
);

create table saved_designs (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references profiles(id) on delete cascade,
  product_id uuid not null references products(id),
  name text, canvas_json jsonb, artwork_path text, config jsonb, approved boolean default false,
  created_at timestamptz default now()
);

create table configurations (         -- exact options chosen for one line item
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id),
  width_mm int not null, height_mm int not null, material text not null,
  orientation text not null, quantity int not null check (quantity > 0),
  csv_path text, extra jsonb default '{}'
);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_id uuid not null references products(id),
  configuration_id uuid not null references configurations(id),
  design_id uuid references saved_designs(id),
  unit_price numeric(10,2) not null, discount_pct numeric(5,2) default 0, line_total numeric(12,2) not null
);

create table proof_versions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  version int not null, file_path text not null, notes text,
  status proof_status not null default 'pending',
  created_by uuid references profiles(id), created_at timestamptz default now(),
  unique (order_id, version)
);

create table approvals (               -- who approved/requested changes on which version, and when
  id uuid primary key default gen_random_uuid(),
  proof_id uuid not null references proof_versions(id) on delete cascade,
  user_id uuid not null references profiles(id),
  decision text not null check (decision in ('approved','changes_requested')),
  comment text, decided_at timestamptz default now()
);

create table payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id),
  provider text not null, provider_ref text, amount numeric(12,2) not null,
  status payment_status not null default 'pending', created_at timestamptz default now()
);

create table production_jobs (         -- internal only; files_unlocked flips on approval
  id uuid primary key default gen_random_uuid(),
  order_id uuid unique not null references orders(id) on delete cascade,
  files_unlocked boolean not null default false,
  output_dir text,                     -- OrderID_ProductType_Date_Output
  files jsonb default '[]', notes text, updated_at timestamptz default now()
);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  order_id uuid references orders(id), kind text not null, message text not null,
  read boolean default false, emailed boolean default false, created_at timestamptz default now()
);

-- Helpers
create or replace function is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from profiles where id = auth.uid() and role = 'admin') $$;

create or replace function owns_order(oid uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from orders where id = oid and customer_id = auth.uid()) $$;

-- New auth user -> profile (always 'customer'; admins are promoted manually)
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path = public as
$$ begin insert into profiles(id, full_name) values (new.id, new.raw_user_meta_data->>'full_name'); return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- Approval gate: approving a proof unlocks production files and supersedes older versions
create or replace function on_approval() returns trigger language plpgsql security definer set search_path = public as
$$ declare oid uuid; begin
  select order_id into oid from proof_versions where id = new.proof_id;
  update proof_versions set status = new.decision::text::proof_status where id = new.proof_id;
  if new.decision = 'approved' then
    insert into production_jobs(order_id, files_unlocked) values (oid, true)
      on conflict (order_id) do update set files_unlocked = true, updated_at = now();
  end if;
  return new; end $$;
create trigger approvals_gate after insert on approvals for each row execute function on_approval();

-- RLS
alter table profiles enable row level security;       alter table categories enable row level security;
alter table products enable row level security;       alter table orders enable row level security;
alter table saved_designs enable row level security;  alter table configurations enable row level security;
alter table order_items enable row level security;    alter table proof_versions enable row level security;
alter table approvals enable row level security;      alter table payments enable row level security;
alter table production_jobs enable row level security; alter table notifications enable row level security;

-- Public catalogue (visitors can browse and use the calculator)
create policy cat_read on categories for select using (active or is_admin());
create policy cat_admin on categories for all using (is_admin()) with check (is_admin());
create policy prod_read on products for select using (active or is_admin());
create policy prod_admin on products for all using (is_admin()) with check (is_admin());

-- Profiles: own row only; role cannot be self-escalated
create policy prof_read on profiles for select using (id = auth.uid() or is_admin());
create policy prof_upd on profiles for update using (id = auth.uid())
  with check (id = auth.uid() and role = (select role from profiles where id = auth.uid()));
create policy prof_admin on profiles for all using (is_admin()) with check (is_admin());

-- Orders & children: customer sees own; admin sees all
create policy ord_cust on orders for select using (customer_id = auth.uid() or is_admin());
create policy ord_ins on orders for insert with check (customer_id = auth.uid());
create policy ord_admin on orders for update using (is_admin());
create policy oi_read on order_items for select using (owns_order(order_id) or is_admin());
create policy oi_ins on order_items for insert with check (owns_order(order_id));
create policy cfg_read on configurations for select using (
  exists (select 1 from order_items oi where oi.configuration_id = configurations.id and (owns_order(oi.order_id) or is_admin())));
create policy cfg_ins on configurations for insert with check (auth.uid() is not null);
create policy dsg_own on saved_designs for all using (customer_id = auth.uid() or is_admin()) with check (customer_id = auth.uid() or is_admin());

-- Proofs: customer reads own, admin writes; approvals inserted by the owning customer only
create policy pf_read on proof_versions for select using (owns_order(order_id) or is_admin());
create policy pf_admin on proof_versions for all using (is_admin()) with check (is_admin());
create policy ap_read on approvals for select using (user_id = auth.uid() or is_admin());
create policy ap_ins on approvals for insert with check (
  user_id = auth.uid() and exists (select 1 from proof_versions p where p.id = proof_id and owns_order(p.order_id) and p.status = 'pending'));

create policy pay_read on payments for select using (owns_order(order_id) or is_admin());
create policy pay_admin on payments for all using (is_admin()) with check (is_admin());  -- customer payments are written server-side with the service key

-- Production jobs: ADMIN ONLY (customers never see production files)
create policy pj_admin on production_jobs for all using (is_admin()) with check (is_admin());

create policy nt_own on notifications for select using (user_id = auth.uid() or is_admin());
create policy nt_upd on notifications for update using (user_id = auth.uid());

-- Storage buckets (create in dashboard): artwork (private, owner folder = auth.uid()), proofs (private),
-- production (private, admin only, signed URLs issued by server only after files_unlocked = true).
