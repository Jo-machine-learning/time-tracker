create extension if not exists pgcrypto;
create extension if not exists btree_gist;
create type public.user_role as enum ('employee','manager','admin');
create type public.entry_status as enum ('pending','approved','corrected');
create type public.shift_status as enum ('planned','cancelled');
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 name text not null check (char_length(name) between 2 and 100), email text not null,
 role public.user_role not null default 'employee', weekly_target_hours numeric(5,2) not null default 40 check (weekly_target_hours between 0 and 168),
 avatar_url text, expo_push_token text, is_active boolean not null default true,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index profiles_email_key on public.profiles(lower(email));
create table public.shifts (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
 planned_start timestamptz not null, planned_end timestamptz not null,
 location text not null check (char_length(location) between 1 and 120), status public.shift_status not null default 'planned',
 created_by uuid references public.profiles(id), created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 constraint shifts_end_after_start check(planned_end > planned_start),
 constraint shifts_max_length check(planned_end - planned_start <= interval '16 hours'),
 constraint shifts_no_overlap exclude using gist(user_id with =, tstzrange(planned_start,planned_end) with &&) where(status='planned')
);
create index shifts_user_start_idx on public.shifts(user_id,planned_start);
create table public.time_entries (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
 shift_id uuid references public.shifts(id) on delete set null, clock_in timestamptz not null default now(), clock_out timestamptz,
 status public.entry_status not null default 'pending', corrected_by uuid references public.profiles(id), corrected_at timestamptz, correction_note text,
 approved_by uuid references public.profiles(id), approved_at timestamptz, is_late boolean not null default false, late_minutes integer not null default 0 check(late_minutes>=0),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 constraint entries_out_after_in check(clock_out is null or clock_out>clock_in),
 constraint entries_correction_needs_note check(status<>'corrected' or (correction_note is not null and char_length(btrim(correction_note))>=3))
);
create unique index time_entries_one_open_per_user on public.time_entries(user_id) where clock_out is null;
create index time_entries_user_in_idx on public.time_entries(user_id,clock_in desc);
create index time_entries_status_idx on public.time_entries(status);
create table public.breaks (
 id uuid primary key default gen_random_uuid(), time_entry_id uuid not null references public.time_entries(id) on delete cascade,
 start_at timestamptz not null default now(), end_at timestamptz, auto_closed boolean not null default false, created_at timestamptz not null default now(),
 constraint breaks_end_after_start check(end_at is null or end_at>start_at)
);
create unique index breaks_one_open_per_entry on public.breaks(time_entry_id) where end_at is null;
create table public.break_rules (
 id uuid primary key default gen_random_uuid(), min_work_minutes integer not null check(min_work_minutes>0), required_break_minutes integer not null check(required_break_minutes>0), is_active boolean not null default true, created_at timestamptz not null default now()
);
insert into public.break_rules(min_work_minutes,required_break_minutes) values(360,30),(540,45);
create or replace function public.set_updated_at() returns trigger language plpgsql as $$ begin new.updated_at=now(); return new; end $$;
create trigger trg_profiles_updated before update on public.profiles for each row execute function public.set_updated_at();
create trigger trg_shifts_updated before update on public.shifts for each row execute function public.set_updated_at();
create trigger trg_entries_updated before update on public.time_entries for each row execute function public.set_updated_at();
