-- =============================================================================
-- Stamply — Complete Supabase PostgreSQL Schema & Row Level Security (RLS)
-- Run this entire script in your Supabase Dashboard -> SQL Editor.
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- 1. MERCHANTS (public storefront settings; staff PIN stored separately below)
-- -----------------------------------------------------------------------------
create table if not exists public.merchants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  preset_id text not null default 'coffee' check (preset_id in ('coffee', 'salon', 'bakery', 'fitness')),
  slug text not null unique,
  business_name text not null,
  tagline text not null default '',
  category_label text not null default 'Specialty Coffee Shop',
  city text not null default '',
  country text not null default '',
  accent_color text not null default '#059669' check (accent_color ~ '^#[0-9A-Fa-f]{6}$'),
  logo_emoji text not null default '☕',
  stamp_label text not null default 'visit',
  stamp_goal integer not null default 8 check (stamp_goal between 5 and 12),
  reward_name text not null default 'Free Signature Reward',
  game_mode text not null default 'wheel' check (game_mode in ('wheel', 'scratch')),
  active_plan text not null default 'starter' check (active_plan in ('starter', 'growth', 'pro')),
  automations jsonb not null default '{
    "slowHourBooster": true,
    "slowHourWindow": "Tue–Thu, 2:00 PM – 4:30 PM",
    "visitStreakMultiplier": true,
    "streakWeeksRequired": 3,
    "streakBonusStamps": 2,
    "birthdayFreebie": true,
    "birthdayRewardText": "Free Birthday Treat",
    "autoReviewPrompt": true,
    "reviewPlatform": "Google",
    "reviewUrl": ""
  }'::jsonb,
  poster jsonb not null default '{
    "headline": "Scan to collect stamps — Powered by Stamply",
    "subline": "Collect stamps to unlock rewards and bonus spins.",
    "counterLabel": "Main Counter",
    "wifiNote": ""
  }'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_merchants_owner on public.merchants (owner_id);
create index if not exists idx_merchants_slug on public.merchants (slug);

-- -----------------------------------------------------------------------------
-- 2. MERCHANT SECRETS (hashed 4-digit Staff Verification PIN — owner-only)
-- -----------------------------------------------------------------------------
create table if not exists public.merchant_secrets (
  merchant_id uuid primary key references public.merchants (id) on delete cascade,
  staff_pin_hash text not null,
  updated_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 3. MERCHANT PRIZES (weighted Spin-the-Wheel / Scratch Card pool)
-- -----------------------------------------------------------------------------
create table if not exists public.merchant_prizes (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  title text not null,
  probability integer not null check (probability between 1 and 100),
  expiry_days integer not null default 14 check (expiry_days between 1 and 365),
  color text not null default '#059669' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  is_jackpot boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_merchant_prizes_merchant on public.merchant_prizes (merchant_id);

-- -----------------------------------------------------------------------------
-- 4. CUSTOMERS (per-merchant loyalty wallet memberships)
-- -----------------------------------------------------------------------------
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  name text not null,
  contact text not null,
  country text not null default '',
  current_stamps integer not null default 0 check (current_stamps >= 0),
  total_visits integer not null default 0 check (total_visits >= 0),
  lifetime_rewards integer not null default 0 check (lifetime_rewards >= 0),
  lifetime_spend numeric(12, 2) not null default 0 check (lifetime_spend >= 0),
  streak_weeks integer not null default 0 check (streak_weeks >= 0),
  tier text not null default 'Bronze' check (tier in ('Bronze', 'Silver', 'Gold')),
  gift_balance_usd numeric(12, 2) not null default 0 check (gift_balance_usd >= 0),
  referral_code text not null unique,
  referral_count integer not null default 0 check (referral_count >= 0),
  reward_unlocked boolean not null default false,
  last_visit_at timestamptz not null default now(),
  win_back_status text not null default 'pending' check (win_back_status in ('pending', 'sent')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_customers_merchant on public.customers (merchant_id);
create index if not exists idx_customers_user on public.customers (user_id);
create unique index if not exists idx_customers_merchant_user
  on public.customers (merchant_id, user_id)
  where user_id is not null;

-- -----------------------------------------------------------------------------
-- 5. STAMPS (immutable stamp-punch audit ledger)
-- -----------------------------------------------------------------------------
create table if not exists public.stamps (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  customer_id uuid not null references public.customers (id) on delete cascade,
  delta integer not null default 1 check (delta between -12 and 12),
  source text not null default 'pin' check (source in ('pin', 'qr', 'bonus', 'referral', 'manual')),
  note text not null default '',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_stamps_merchant on public.stamps (merchant_id, created_at desc);
create index if not exists idx_stamps_customer on public.stamps (customer_id, created_at desc);

-- -----------------------------------------------------------------------------
-- 6. REWARDS (redeemable QR vouchers unlocked by customers)
-- -----------------------------------------------------------------------------
create table if not exists public.rewards (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  customer_id uuid not null references public.customers (id) on delete cascade,
  code text not null unique,
  title text not null,
  source text not null check (source in ('Spin-the-Wheel', 'Scratch Card', 'Stamp Reward', 'Gift Card', 'Referral')),
  expires_at timestamptz not null,
  redeemed boolean not null default false,
  redeemed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_rewards_merchant on public.rewards (merchant_id, created_at desc);
create index if not exists idx_rewards_customer on public.rewards (customer_id, created_at desc);

-- -----------------------------------------------------------------------------
-- 7. GIFT CARDS & PREPAID PASS CATALOG (merchant products)
-- -----------------------------------------------------------------------------
create table if not exists public.gift_cards (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  title text not null,
  type text not null check (type in ('gift_card', 'prepaid_pass')),
  price numeric(10, 2) not null check (price >= 0),
  currency text not null default 'USD' check (currency in ('USD', 'INR', 'EUR', 'GBP', 'AED')),
  balance_value numeric(10, 2) not null check (balance_value >= 0),
  uses_total integer check (uses_total is null or uses_total >= 1),
  description text not null default '',
  validity_days integer not null default 90 check (validity_days >= 1),
  accent_color text not null default '#059669' check (accent_color ~ '^#[0-9A-Fa-f]{6}$'),
  sold_count integer not null default 0 check (sold_count >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_gift_cards_merchant on public.gift_cards (merchant_id);

-- -----------------------------------------------------------------------------
-- 8. GIFT CARD ISSUANCES (purchased or sent digital gift vouchers)
-- -----------------------------------------------------------------------------
create table if not exists public.gift_card_issuances (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  gift_card_id uuid references public.gift_cards (id) on delete set null,
  sender_user_id uuid references auth.users (id) on delete set null,
  code text not null unique,
  recipient_name text not null,
  recipient_contact text not null default '',
  amount numeric(10, 2) not null check (amount > 0),
  remaining_balance numeric(10, 2) not null check (remaining_balance >= 0),
  currency text not null default 'USD' check (currency in ('USD', 'INR', 'EUR', 'GBP', 'AED')),
  message text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_gc_issuances_merchant on public.gift_card_issuances (merchant_id, created_at desc);
create index if not exists idx_gc_issuances_sender on public.gift_card_issuances (sender_user_id);

-- -----------------------------------------------------------------------------
-- 9. ACTIVITY EVENTS (live merchant check-in & campaign feed)
-- -----------------------------------------------------------------------------
create table if not exists public.activity_events (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  customer_name text not null,
  action text not null,
  points_delta text,
  created_at timestamptz not null default now()
);

create index if not exists idx_activity_merchant on public.activity_events (merchant_id, created_at desc);

-- -----------------------------------------------------------------------------
-- UPDATED_AT TRIGGER HELPER
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_merchants_updated_at on public.merchants;
create trigger trg_merchants_updated_at
  before update on public.merchants
  for each row execute function public.set_updated_at();

drop trigger if exists trg_customers_updated_at on public.customers;
create trigger trg_customers_updated_at
  before update on public.customers
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- HELPER FUNCTION: Ownership Check
-- -----------------------------------------------------------------------------
create or replace function public.is_merchant_owner(p_merchant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.merchants m
    where m.id = p_merchant_id
      and m.owner_id = auth.uid()
  );
$$;

-- -----------------------------------------------------------------------------
-- SECURE RPC: Set / Rotate 4-Digit Staff PIN (stored as bcrypt hash)
-- -----------------------------------------------------------------------------
create or replace function public.set_merchant_staff_pin(
  p_merchant_id uuid,
  p_pin text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_merchant_owner(p_merchant_id) then
    raise exception 'Not authorized to update staff PIN for this merchant';
  end if;

  if p_pin !~ '^[0-9]{4}$' then
    raise exception 'Staff PIN must be exactly 4 digits';
  end if;

  insert into public.merchant_secrets (merchant_id, staff_pin_hash, updated_at)
  values (p_merchant_id, crypt(p_pin, gen_salt('bf')), now())
  on conflict (merchant_id)
  do update set staff_pin_hash = excluded.staff_pin_hash, updated_at = now();
end;
$$;

-- -----------------------------------------------------------------------------
-- SECURE RPC: Verify Staff PIN & Atomically Punch a Stamp
-- Raw PIN hash never leaves Postgres.
-- -----------------------------------------------------------------------------
create or replace function public.verify_and_punch_stamp(
  p_merchant_id uuid,
  p_customer_id uuid,
  p_pin text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hash text;
  v_goal integer;
  v_customer public.customers%rowtype;
  v_next_stamps integer;
  v_next_visits integer;
  v_unlocked boolean;
  v_tier text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select staff_pin_hash into v_hash
  from public.merchant_secrets
  where merchant_id = p_merchant_id;

  if v_hash is null or crypt(p_pin, v_hash) <> v_hash then
    return jsonb_build_object('ok', false, 'error', 'INVALID_PIN');
  end if;

  select stamp_goal into v_goal
  from public.merchants
  where id = p_merchant_id;

  select * into v_customer
  from public.customers
  where id = p_customer_id
    and merchant_id = p_merchant_id
    and (user_id = auth.uid() or public.is_merchant_owner(p_merchant_id))
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'CUSTOMER_NOT_FOUND');
  end if;

  v_next_stamps := least(v_goal, v_customer.current_stamps + 1);
  v_next_visits := v_customer.total_visits + 1;
  v_unlocked := v_next_stamps >= v_goal;
  v_tier := case
    when v_next_visits >= 18 then 'Gold'
    when v_next_visits >= 8 then 'Silver'
    else 'Bronze'
  end;

  update public.customers
  set current_stamps = v_next_stamps,
      total_visits = v_next_visits,
      tier = v_tier,
      reward_unlocked = (reward_unlocked or v_unlocked),
      streak_weeks = greatest(streak_weeks, 1),
      last_visit_at = now()
  where id = p_customer_id;

  insert into public.stamps (merchant_id, customer_id, delta, source, note, created_by)
  values (p_merchant_id, p_customer_id, 1, 'pin', 'Verified counter PIN stamp', auth.uid());

  insert into public.activity_events (merchant_id, customer_name, action, points_delta)
  values (
    p_merchant_id,
    v_customer.name,
    case when v_unlocked
      then format('Completed stamp card #%s (PIN verified)', v_goal)
      else format('Collected stamp #%s (PIN verified)', v_next_stamps)
    end,
    case when v_unlocked then 'Unlocked!' else '+1 stamp' end
  );

  return jsonb_build_object(
    'ok', true,
    'current_stamps', v_next_stamps,
    'total_visits', v_next_visits,
    'tier', v_tier,
    'reward_unlocked', v_unlocked
  );
end;
$$;

-- =============================================================================
-- ENABLE ROW LEVEL SECURITY (RLS) ON ALL TABLES
-- =============================================================================
alter table public.merchants enable row level security;
alter table public.merchant_secrets enable row level security;
alter table public.merchant_prizes enable row level security;
alter table public.customers enable row level security;
alter table public.stamps enable row level security;
alter table public.rewards enable row level security;
alter table public.gift_cards enable row level security;
alter table public.gift_card_issuances enable row level security;
alter table public.activity_events enable row level security;

-- MERCHANTS policies
create policy "Public can view merchant storefronts"
  on public.merchants for select
  using (true);

create policy "Authenticated users can create their own merchant"
  on public.merchants for insert
  with check (auth.uid() = owner_id);

create policy "Owners can update their own merchant"
  on public.merchants for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create policy "Owners can delete their own merchant"
  on public.merchants for delete
  using (auth.uid() = owner_id);

-- MERCHANT SECRETS policies (no client read or direct write of PIN hash; RPC-only)
drop policy if exists "Owners can read secret existence" on public.merchant_secrets;

-- Prevent customers from directly modifying stamp counts or balances outside RPC
create or replace function public.protect_customer_privileged_fields()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon')
     and not public.is_merchant_owner(new.merchant_id) then
    if new.total_visits <> old.total_visits
       or new.tier <> old.tier
       or new.gift_balance_usd <> old.gift_balance_usd
       or (new.current_stamps <> old.current_stamps and not (old.reward_unlocked and new.current_stamps = 0)) then
      raise exception 'Protected loyalty fields can only be updated by the merchant or verified RPC';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_customer_fields on public.customers;
create trigger trg_protect_customer_fields
  before update on public.customers
  for each row execute function public.protect_customer_privileged_fields();

-- MERCHANT PRIZES policies
create policy "Public can view merchant prize pools"
  on public.merchant_prizes for select
  using (true);

create policy "Owners can manage merchant prizes"
  on public.merchant_prizes for all
  using (public.is_merchant_owner(merchant_id))
  with check (public.is_merchant_owner(merchant_id));

-- CUSTOMERS policies
create policy "Owners and self can view customer records"
  on public.customers for select
  using (public.is_merchant_owner(merchant_id) or auth.uid() = user_id);

create policy "Authenticated users can join a merchant wallet or owner adds"
  on public.customers for insert
  with check (public.is_merchant_owner(merchant_id) or auth.uid() = user_id);

create policy "Owners and self can update safe customer fields"
  on public.customers for update
  using (public.is_merchant_owner(merchant_id) or auth.uid() = user_id)
  with check (public.is_merchant_owner(merchant_id) or auth.uid() = user_id);

create policy "Owners can delete customers"
  on public.customers for delete
  using (public.is_merchant_owner(merchant_id));

-- STAMPS policies (audit ledger: read by owner or self; direct inserts owner-only)
create policy "Owners and owning customers can view stamps"
  on public.stamps for select
  using (
    public.is_merchant_owner(merchant_id)
    or exists (
      select 1 from public.customers c
      where c.id = customer_id and c.user_id = auth.uid()
    )
  );

create policy "Owners can manually add stamp entries"
  on public.stamps for insert
  with check (public.is_merchant_owner(merchant_id));

-- REWARDS policies
create policy "Owners and owning customers can view rewards"
  on public.rewards for select
  using (
    public.is_merchant_owner(merchant_id)
    or exists (
      select 1 from public.customers c
      where c.id = customer_id and c.user_id = auth.uid()
    )
  );

create policy "Owners and owning customers can insert rewards"
  on public.rewards for insert
  with check (
    public.is_merchant_owner(merchant_id)
    or exists (
      select 1 from public.customers c
      where c.id = customer_id and c.user_id = auth.uid()
    )
  );

create policy "Owners and owning customers can mark rewards redeemed"
  on public.rewards for update
  using (
    public.is_merchant_owner(merchant_id)
    or exists (
      select 1 from public.customers c
      where c.id = customer_id and c.user_id = auth.uid()
    )
  )
  with check (
    public.is_merchant_owner(merchant_id)
    or exists (
      select 1 from public.customers c
      where c.id = customer_id and c.user_id = auth.uid()
    )
  );

-- GIFT CARDS catalog policies
create policy "Public can view active gift cards and passes"
  on public.gift_cards for select
  using (is_active = true or public.is_merchant_owner(merchant_id));

create policy "Owners can manage gift cards and passes"
  on public.gift_cards for all
  using (public.is_merchant_owner(merchant_id))
  with check (public.is_merchant_owner(merchant_id));

-- GIFT CARD ISSUANCES policies
create policy "Owners and senders can view issued gift cards"
  on public.gift_card_issuances for select
  using (public.is_merchant_owner(merchant_id) or auth.uid() = sender_user_id);

create policy "Authenticated users and owners can issue gift cards"
  on public.gift_card_issuances for insert
  with check (public.is_merchant_owner(merchant_id) or auth.uid() = sender_user_id);

-- ACTIVITY EVENTS policies
create policy "Owners can read activity feed"
  on public.activity_events for select
  using (public.is_merchant_owner(merchant_id));

create policy "Owners can log activity events"
  on public.activity_events for insert
  with check (public.is_merchant_owner(merchant_id));

-- Grant execute permissions on RPC functions to authenticated users only
revoke all on function public.set_merchant_staff_pin(uuid, text) from public;
grant execute on function public.set_merchant_staff_pin(uuid, text) to authenticated;

revoke all on function public.verify_and_punch_stamp(uuid, uuid, text) from public;
grant execute on function public.verify_and_punch_stamp(uuid, uuid, text) to authenticated;
