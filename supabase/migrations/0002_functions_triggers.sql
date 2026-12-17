create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin
 insert into public.profiles(id,name,email,role) values(new.id,coalesce(nullif(btrim(new.raw_user_meta_data->>'name'),''),split_part(new.email,'@',1)),new.email,'employee');
 return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
create or replace function public.sync_role_to_jwt() returns trigger language plpgsql security definer set search_path=public,auth as $$
begin update auth.users set raw_app_meta_data=coalesce(raw_app_meta_data,'{}'::jsonb)||jsonb_build_object('role',new.role::text) where id=new.id; return new; end $$;
create trigger trg_sync_role after insert or update of role on public.profiles for each row execute function public.sync_role_to_jwt();
create or replace function public.jwt_role() returns text language sql stable as $$ select coalesce(auth.jwt()->'app_metadata'->>'role','employee') $$;
create or replace function public.is_staff() returns boolean language sql stable as $$ select public.jwt_role() in ('admin','manager') $$;
create or replace function public.guard_profile_update() returns trigger language plpgsql as $$
begin
 if not public.is_staff() and auth.role()<>'service_role' then
  if new.role is distinct from old.role or new.weekly_target_hours is distinct from old.weekly_target_hours or new.is_active is distinct from old.is_active or new.email is distinct from old.email then raise exception 'not allowed to change protected profile fields'; end if;
 end if; return new;
end $$;
create trigger trg_guard_profile before update on public.profiles for each row execute function public.guard_profile_update();
