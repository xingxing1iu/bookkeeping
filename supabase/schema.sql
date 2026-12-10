-- 小账本 v2 · 家庭账本 / 固定收支 / 借还 / 信用卡
-- 幂等脚本：在 Supabase 控制台 -> SQL Editor 中整段执行（可重复执行）

create extension if not exists pgcrypto;

-- ============================================================
-- 1. 账本与成员
-- ============================================================

create table if not exists public.ledgers (
  id uuid primary key default gen_random_uuid(),
  name text not null default '我的账本',
  owner_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.ledger_members (
  ledger_id uuid not null references public.ledgers (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'viewer' check (role in ('owner', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (ledger_id, user_id)
);

create index if not exists ledger_members_user_idx
  on public.ledger_members (user_id);

-- 共享账本的自定义名称（只影响自己的显示，不改对方账本）
create table if not exists public.ledger_aliases (
  user_id uuid not null references auth.users (id) on delete cascade,
  ledger_id uuid not null references public.ledgers (id) on delete cascade,
  alias text not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, ledger_id)
);

-- ============================================================
-- 2. 旧表挂到账本上
-- ============================================================

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  ledger_id uuid references public.ledgers (id) on delete cascade,
  type text not null check (type in ('expense', 'income')),
  amount numeric(12, 2) not null check (amount > 0),
  category text not null,
  note text,
  occurred_at date not null default current_date,
  external_id text,
  created_at timestamptz not null default now()
);

create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  ledger_id uuid references public.ledgers (id) on delete cascade,
  month date not null,
  category text not null default '',
  amount numeric(12, 2) not null check (amount >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, month, category)
);

alter table public.transactions add column if not exists ledger_id uuid references public.ledgers (id) on delete cascade;
alter table public.budgets add column if not exists ledger_id uuid references public.ledgers (id) on delete cascade;

-- 每个已注册用户至少有一个账本
insert into public.ledgers (name, owner_id)
select '我的账本', u.id
from auth.users u
where not exists (select 1 from public.ledgers l where l.owner_id = u.id);

insert into public.ledger_members (ledger_id, user_id, role)
select l.id, l.owner_id, 'owner'
from public.ledgers l
on conflict (ledger_id, user_id) do nothing;

-- 把旧数据归到用户自己的第一个账本
update public.transactions t
set ledger_id = (
  select l.id from public.ledgers l
  where l.owner_id = t.user_id
  order by l.created_at
  limit 1
)
where t.ledger_id is null;

update public.budgets b
set ledger_id = (
  select l.id from public.ledgers l
  where l.owner_id = b.user_id
  order by l.created_at
  limit 1
)
where b.ledger_id is null;

alter table public.transactions alter column ledger_id set not null;
alter table public.budgets alter column ledger_id set not null;

-- 预算唯一约束改为按账本
alter table public.budgets drop constraint if exists budgets_user_id_month_category_key;
create unique index if not exists budgets_ledger_month_category_idx
  on public.budgets (ledger_id, month, category);
create index if not exists budgets_ledger_month_idx
  on public.budgets (ledger_id, month);

create index if not exists transactions_ledger_date_idx
  on public.transactions (ledger_id, occurred_at desc);
create unique index if not exists transactions_user_external_idx
  on public.transactions (user_id, external_id);

-- 情绪标签（仅支出使用）：happy 开心 / impulse 冲动 / regret 后悔 / necessary 必要
alter table public.transactions add column if not exists emotion text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'transactions_emotion_check'
  ) then
    alter table public.transactions
      add constraint transactions_emotion_check
      check (emotion in ('happy', 'impulse', 'regret', 'necessary'));
  end if;
end $$;

-- ============================================================
-- 3. 新业务表
-- ============================================================

-- 固定收支规则
create table if not exists public.recurring_rules (
  id uuid primary key default gen_random_uuid(),
  ledger_id uuid not null references public.ledgers (id) on delete cascade,
  type text not null check (type in ('expense', 'income')),
  amount numeric(12, 2) not null check (amount > 0),
  category text not null,
  note text,
  day_of_month int not null default 1 check (day_of_month between 1 and 31),
  active boolean not null default true,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists recurring_rules_ledger_idx
  on public.recurring_rules (ledger_id);

-- 借还台账（不计入收支统计）
create table if not exists public.debts (
  id uuid primary key default gen_random_uuid(),
  ledger_id uuid not null references public.ledgers (id) on delete cascade,
  direction text not null check (direction in ('lend', 'borrow')),
  counterparty text not null,
  amount numeric(12, 2) not null check (amount > 0),
  paid_amount numeric(12, 2) not null default 0 check (paid_amount >= 0),
  due_date date,
  note text,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists debts_ledger_idx
  on public.debts (ledger_id, direction);

-- 信用卡
create table if not exists public.credit_cards (
  id uuid primary key default gen_random_uuid(),
  ledger_id uuid not null references public.ledgers (id) on delete cascade,
  name text not null,
  bill_day int not null default 1 check (bill_day between 1 and 31),
  due_day int not null default 20 check (due_day between 1 and 31),
  active boolean not null default true,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists credit_cards_ledger_idx
  on public.credit_cards (ledger_id);

-- 自定义分类（内置分类之外，用户自己新增，按账本共享）
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  ledger_id uuid not null references public.ledgers (id) on delete cascade,
  type text not null check (type in ('expense', 'income')),
  name text not null,
  color text not null default '#0f7a63',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (ledger_id, type, name)
);

create index if not exists categories_ledger_idx
  on public.categories (ledger_id);

-- 是否已经初始化过默认分类（初始化后允许删除内置分类，不重复补回）
alter table public.ledgers add column if not exists categories_ready boolean not null default false;

-- 给还没有初始化过分类的账本补一次默认分类（重复执行不会把删掉的分类补回来）
insert into public.categories (ledger_id, type, name, color, created_by)
select l.id, v.type, v.name, v.color, l.owner_id
from public.ledgers l
cross join (
  values
    ('expense', '餐饮', '#df5a3f'),
    ('expense', '交通', '#4e8dd8'),
    ('expense', '购物', '#c77dbb'),
    ('expense', '居住', '#8a9a72'),
    ('expense', '娱乐', '#e0a94e'),
    ('expense', '医疗', '#6fa8a1'),
    ('expense', '教育', '#8b7bd8'),
    ('expense', '人情', '#d98c6b'),
    ('expense', '通讯', '#6e9bb8'),
    ('expense', '其他', '#9aa1a0'),
    ('income', '工资', '#2f9468'),
    ('income', '奖金', '#4fa97c'),
    ('income', '理财', '#3d8f6a'),
    ('income', '兼职', '#6bb08d'),
    ('income', '红包', '#c9a227'),
    ('income', '其他', '#9aa1a0')
) as v(type, name, color)
where l.categories_ready = false
on conflict (ledger_id, type, name) do nothing;

update public.ledgers set categories_ready = true;

-- ============================================================
-- 4. 权限辅助函数（security definer，避免 RLS 递归）
-- ============================================================

create or replace function public.can_view_ledger(p_ledger uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.ledger_members m
    where m.ledger_id = p_ledger and m.user_id = auth.uid()
  ) or exists (
    -- 家人关联：我是某个账本的创建者，对方是该账本的只读成员，
    -- 那么对方的主账本对我只读可见（不复制成员行，查询时计算）
    select 1
    from public.ledgers l
    join public.ledger_members guest
      on guest.user_id = l.owner_id and guest.role = 'viewer'
    join public.ledger_members mine
      on mine.ledger_id = guest.ledger_id and mine.user_id = auth.uid() and mine.role = 'owner'
    where l.id = p_ledger
      and l.owner_id <> auth.uid()
      and l.id = (
        select l2.id from public.ledgers l2
        where l2.owner_id = l.owner_id
        order by l2.created_at
        limit 1
      )
  );
$$;

create or replace function public.can_edit_ledger(p_ledger uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.ledger_members m
    where m.ledger_id = p_ledger
      and m.user_id = auth.uid()
      and m.role = 'owner'
  );
$$;

grant execute on function public.can_view_ledger(uuid) to authenticated;
grant execute on function public.can_edit_ledger(uuid) to authenticated;

-- ============================================================
-- 5. 行级权限
-- ============================================================

alter table public.ledgers enable row level security;
alter table public.ledger_members enable row level security;
alter table public.transactions enable row level security;
alter table public.budgets enable row level security;
alter table public.recurring_rules enable row level security;
alter table public.debts enable row level security;
alter table public.credit_cards enable row level security;

-- 账本
drop policy if exists ledgers_select_member on public.ledgers;
create policy ledgers_select_member on public.ledgers
  for select using (public.can_view_ledger(id));

drop policy if exists ledgers_insert_owner on public.ledgers;
create policy ledgers_insert_owner on public.ledgers
  for insert with check (auth.uid() = owner_id);

drop policy if exists ledgers_update_owner on public.ledgers;
create policy ledgers_update_owner on public.ledgers
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists ledgers_delete_owner on public.ledgers;
create policy ledgers_delete_owner on public.ledgers
  for delete using (auth.uid() = owner_id);

-- 成员
drop policy if exists ledger_members_select on public.ledger_members;
create policy ledger_members_select on public.ledger_members
  for select using (user_id = auth.uid() or public.can_view_ledger(ledger_id));

drop policy if exists ledger_members_insert on public.ledger_members;
create policy ledger_members_insert on public.ledger_members
  for insert with check (public.can_edit_ledger(ledger_id));

drop policy if exists ledger_members_update on public.ledger_members;
create policy ledger_members_update on public.ledger_members
  for update using (public.can_edit_ledger(ledger_id))
  with check (public.can_edit_ledger(ledger_id));

drop policy if exists ledger_members_delete on public.ledger_members;
create policy ledger_members_delete on public.ledger_members
  for delete using (public.can_edit_ledger(ledger_id) or user_id = auth.uid());

-- 收支
drop policy if exists transactions_select_own on public.transactions;
drop policy if exists transactions_insert_own on public.transactions;
drop policy if exists transactions_update_own on public.transactions;
drop policy if exists transactions_delete_own on public.transactions;

drop policy if exists transactions_select_ledger on public.transactions;
create policy transactions_select_ledger on public.transactions
  for select using (public.can_view_ledger(ledger_id));

drop policy if exists transactions_insert_ledger on public.transactions;
create policy transactions_insert_ledger on public.transactions
  for insert with check (public.can_edit_ledger(ledger_id) and auth.uid() = user_id);

drop policy if exists transactions_update_ledger on public.transactions;
create policy transactions_update_ledger on public.transactions
  for update using (public.can_edit_ledger(ledger_id))
  with check (public.can_edit_ledger(ledger_id));

drop policy if exists transactions_delete_ledger on public.transactions;
create policy transactions_delete_ledger on public.transactions
  for delete using (public.can_edit_ledger(ledger_id));

-- 预算
drop policy if exists budgets_select_own on public.budgets;
drop policy if exists budgets_insert_own on public.budgets;
drop policy if exists budgets_update_own on public.budgets;
drop policy if exists budgets_delete_own on public.budgets;

drop policy if exists budgets_select_ledger on public.budgets;
create policy budgets_select_ledger on public.budgets
  for select using (public.can_view_ledger(ledger_id));

drop policy if exists budgets_insert_ledger on public.budgets;
create policy budgets_insert_ledger on public.budgets
  for insert with check (public.can_edit_ledger(ledger_id) and auth.uid() = user_id);

drop policy if exists budgets_update_ledger on public.budgets;
create policy budgets_update_ledger on public.budgets
  for update using (public.can_edit_ledger(ledger_id))
  with check (public.can_edit_ledger(ledger_id));

drop policy if exists budgets_delete_ledger on public.budgets;
create policy budgets_delete_ledger on public.budgets
  for delete using (public.can_edit_ledger(ledger_id));

-- 固定收支
drop policy if exists recurring_rules_select on public.recurring_rules;
create policy recurring_rules_select on public.recurring_rules
  for select using (public.can_view_ledger(ledger_id));

drop policy if exists recurring_rules_insert on public.recurring_rules;
create policy recurring_rules_insert on public.recurring_rules
  for insert with check (public.can_edit_ledger(ledger_id));

drop policy if exists recurring_rules_update on public.recurring_rules;
create policy recurring_rules_update on public.recurring_rules
  for update using (public.can_edit_ledger(ledger_id))
  with check (public.can_edit_ledger(ledger_id));

drop policy if exists recurring_rules_delete on public.recurring_rules;
create policy recurring_rules_delete on public.recurring_rules
  for delete using (public.can_edit_ledger(ledger_id));

-- 借还
drop policy if exists debts_select on public.debts;
create policy debts_select on public.debts
  for select using (public.can_view_ledger(ledger_id));

drop policy if exists debts_insert on public.debts;
create policy debts_insert on public.debts
  for insert with check (public.can_edit_ledger(ledger_id));

drop policy if exists debts_update on public.debts;
create policy debts_update on public.debts
  for update using (public.can_edit_ledger(ledger_id))
  with check (public.can_edit_ledger(ledger_id));

drop policy if exists debts_delete on public.debts;
create policy debts_delete on public.debts
  for delete using (public.can_edit_ledger(ledger_id));

-- 信用卡
drop policy if exists credit_cards_select on public.credit_cards;
create policy credit_cards_select on public.credit_cards
  for select using (public.can_view_ledger(ledger_id));

drop policy if exists credit_cards_insert on public.credit_cards;
create policy credit_cards_insert on public.credit_cards
  for insert with check (public.can_edit_ledger(ledger_id));

drop policy if exists credit_cards_update on public.credit_cards;
create policy credit_cards_update on public.credit_cards
  for update using (public.can_edit_ledger(ledger_id))
  with check (public.can_edit_ledger(ledger_id));

drop policy if exists credit_cards_delete on public.credit_cards;
create policy credit_cards_delete on public.credit_cards
  for delete using (public.can_edit_ledger(ledger_id));

-- 自定义分类
alter table public.categories enable row level security;

drop policy if exists categories_select on public.categories;
create policy categories_select on public.categories
  for select using (public.can_view_ledger(ledger_id));

drop policy if exists categories_insert on public.categories;
create policy categories_insert on public.categories
  for insert with check (public.can_edit_ledger(ledger_id));

drop policy if exists categories_update on public.categories;
create policy categories_update on public.categories
  for update using (public.can_edit_ledger(ledger_id)) with check (public.can_edit_ledger(ledger_id));

drop policy if exists categories_delete on public.categories;
create policy categories_delete on public.categories
  for delete using (public.can_edit_ledger(ledger_id));

-- 账本自定义名称：只能改自己的
alter table public.ledger_aliases enable row level security;

drop policy if exists ledger_aliases_select on public.ledger_aliases;
create policy ledger_aliases_select on public.ledger_aliases
  for select using (user_id = auth.uid());

drop policy if exists ledger_aliases_insert on public.ledger_aliases;
create policy ledger_aliases_insert on public.ledger_aliases
  for insert with check (user_id = auth.uid());

drop policy if exists ledger_aliases_update on public.ledger_aliases;
create policy ledger_aliases_update on public.ledger_aliases
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists ledger_aliases_delete on public.ledger_aliases;
create policy ledger_aliases_delete on public.ledger_aliases
  for delete using (user_id = auth.uid());

-- ============================================================
-- 6. 业务 RPC
-- ============================================================

-- 新用户自动创建「我的账本」
create or replace function public.handle_new_user_ledger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  insert into public.ledgers (name, owner_id)
  values ('我的账本', new.id)
  returning id into v_id;

  insert into public.ledger_members (ledger_id, user_id, role)
  values (v_id, new.id, 'owner')
  on conflict (ledger_id, user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_ledger on auth.users;
create trigger on_auth_user_created_ledger
  after insert on auth.users
  for each row execute function public.handle_new_user_ledger();

-- 兜底：当前用户没有任何账本时创建一个
create or replace function public.ensure_my_ledger()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  select l.id into v_id
  from public.ledgers l
  join public.ledger_members m on m.ledger_id = l.id
  where m.user_id = auth.uid()
  order by l.created_at
  limit 1;

  if v_id is not null then
    return v_id;
  end if;

  insert into public.ledgers (name, owner_id)
  values ('我的账本', auth.uid())
  returning id into v_id;

  insert into public.ledger_members (ledger_id, user_id, role)
  values (v_id, auth.uid(), 'owner');

  return v_id;
end;
$$;

-- 初始化默认分类（每个账本只执行一次，之后删除内置分类不会被补回）
create or replace function public.ensure_default_categories(p_ledger uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.can_edit_ledger(p_ledger) then
    return;
  end if;

  if coalesce((select categories_ready from public.ledgers where id = p_ledger), true) then
    return;
  end if;

  insert into public.categories (ledger_id, type, name, color, created_by)
  values
    (p_ledger, 'expense', '餐饮', '#df5a3f', auth.uid()),
    (p_ledger, 'expense', '交通', '#4e8dd8', auth.uid()),
    (p_ledger, 'expense', '购物', '#c77dbb', auth.uid()),
    (p_ledger, 'expense', '居住', '#8a9a72', auth.uid()),
    (p_ledger, 'expense', '娱乐', '#e0a94e', auth.uid()),
    (p_ledger, 'expense', '医疗', '#6fa8a1', auth.uid()),
    (p_ledger, 'expense', '教育', '#8b7bd8', auth.uid()),
    (p_ledger, 'expense', '人情', '#d98c6b', auth.uid()),
    (p_ledger, 'expense', '通讯', '#6e9bb8', auth.uid()),
    (p_ledger, 'expense', '其他', '#9aa1a0', auth.uid()),
    (p_ledger, 'income', '工资', '#2f9468', auth.uid()),
    (p_ledger, 'income', '奖金', '#4fa97c', auth.uid()),
    (p_ledger, 'income', '理财', '#3d8f6a', auth.uid()),
    (p_ledger, 'income', '兼职', '#6bb08d', auth.uid()),
    (p_ledger, 'income', '红包', '#c9a227', auth.uid()),
    (p_ledger, 'income', '其他', '#9aa1a0', auth.uid())
  on conflict (ledger_id, type, name) do nothing;

  update public.ledgers set categories_ready = true where id = p_ledger;
end;
$$;

-- 新建账本（同时写入 owner 成员并初始化默认分类）
create or replace function public.create_ledger(p_name text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  insert into public.ledgers (name, owner_id)
  values (coalesce(nullif(trim(p_name), ''), '我的账本'), auth.uid())
  returning id into v_id;

  insert into public.ledger_members (ledger_id, user_id, role)
  values (v_id, auth.uid(), 'owner');

  perform public.ensure_default_categories(v_id);

  return v_id;
end;
$$;

-- 邀请已注册用户加入账本（只读 viewer，只存一条关系，可见性靠查询计算）
create or replace function public.invite_to_ledger(p_ledger_id uuid, p_email text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid;
begin
  if not public.can_edit_ledger(p_ledger_id) then
    raise exception '只有账本创建者可以邀请成员';
  end if;

  select u.id into v_user
  from auth.users u
  where lower(u.email) = lower(trim(p_email))
  limit 1;

  if v_user is null then
    raise exception '该邮箱还没有注册小账本，请先让对方注册';
  end if;

  insert into public.ledger_members (ledger_id, user_id, role)
  values (p_ledger_id, v_user, 'viewer')
  on conflict (ledger_id, user_id) do nothing;

  return 'ok';
end;
$$;

-- 我可访问的账本列表：自己的 / 被邀请的 + 家人的主账本（查询计算，不复制成员行）
drop function if exists public.sync_family_ledgers();

create or replace function public.list_my_ledgers()
returns table (id uuid, name text, owner_id uuid, created_at timestamptz, role text)
language sql
stable
security definer
set search_path = public
as $$
  with mine as (
    select l.id,
           coalesce(a.alias, l.name) as name,
           l.owner_id,
           l.created_at,
           m.role
    from public.ledger_members m
    join public.ledgers l on l.id = m.ledger_id
    left join public.ledger_aliases a on a.ledger_id = l.id and a.user_id = auth.uid()
    where m.user_id = auth.uid()
  ),
  family as (
    select l.id,
           coalesce(a.alias, l.name) as name,
           l.owner_id,
           l.created_at,
           'viewer'::text as role
    from public.ledgers l
    left join public.ledger_aliases a on a.ledger_id = l.id and a.user_id = auth.uid()
    where l.owner_id <> auth.uid()
      and l.id = (
        select l2.id from public.ledgers l2
        where l2.owner_id = l.owner_id
        order by l2.created_at
        limit 1
      )
      and exists (
        select 1
        from public.ledger_members guest
        join public.ledger_members me on me.ledger_id = guest.ledger_id
        where guest.user_id = l.owner_id
          and guest.role = 'viewer'
          and me.user_id = auth.uid()
          and me.role = 'owner'
      )
      and not exists (
        select 1 from public.ledger_members x
        where x.ledger_id = l.id and x.user_id = auth.uid()
      )
  )
  select * from mine
  union all
  select * from family
  order by created_at;
$$;

-- 成员列表（带邮箱）
create or replace function public.list_ledger_members(p_ledger_id uuid)
returns table (user_id uuid, email text, role text, created_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select m.user_id, u.email::text, m.role, m.created_at
  from public.ledger_members m
  join auth.users u on u.id = m.user_id
  where m.ledger_id = p_ledger_id
    and public.can_view_ledger(p_ledger_id)
  order by (m.role = 'owner') desc, m.created_at;
$$;

-- 生成当月固定收支（幂等，靠 external_id 去重）
create or replace function public.generate_recurring(p_ledger_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := current_date;
  v_month text := to_char(current_date, 'YYYY-MM');
  v_last_day int;
  v_day int;
  v_date date;
  v_count int := 0;
  r record;
begin
  if not public.can_edit_ledger(p_ledger_id) then
    raise exception '只有账本创建者可以生成固定收支';
  end if;

  v_last_day := extract(day from (date_trunc('month', v_today) + interval '1 month - 1 day'))::int;

  for r in
    select * from public.recurring_rules
    where ledger_id = p_ledger_id and active
  loop
    v_day := least(r.day_of_month, v_last_day);
    v_date := make_date(
      extract(year from v_today)::int,
      extract(month from v_today)::int,
      v_day
    );

    continue when v_date > v_today;

    insert into public.transactions (user_id, ledger_id, type, amount, category, note, occurred_at, external_id)
    values (
      auth.uid(),
      p_ledger_id,
      r.type,
      r.amount,
      r.category,
      coalesce(nullif(r.note, ''), '固定收支'),
      v_date,
      'recurring:' || r.id::text || ':' || v_month
    )
    on conflict (user_id, external_id) do nothing;

    if found then
      v_count := v_count + 1;
    end if;
  end loop;

  return v_count;
end;
$$;

grant execute on function public.ensure_my_ledger() to authenticated;
grant execute on function public.create_ledger(text) to authenticated;
grant execute on function public.ensure_default_categories(uuid) to authenticated;
grant execute on function public.invite_to_ledger(uuid, text) to authenticated;
grant execute on function public.list_my_ledgers() to authenticated;
grant execute on function public.list_ledger_members(uuid) to authenticated;
grant execute on function public.generate_recurring(uuid) to authenticated;

-- 7. 头像存储：公开读取，登录用户可上传/覆盖/删除
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do update set public = true;

drop policy if exists avatars_read on storage.objects;
create policy avatars_read on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars');

drop policy if exists avatars_insert on storage.objects;
create policy avatars_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars');

drop policy if exists avatars_update on storage.objects;
create policy avatars_update on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars');

drop policy if exists avatars_delete on storage.objects;
create policy avatars_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars');
