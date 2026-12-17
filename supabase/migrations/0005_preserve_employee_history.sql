-- Protect attendance and shift history from accidental account deletion.
-- Managers/admins can deactivate an employee while retaining all operational records.
alter table public.shifts drop constraint shifts_user_id_fkey;
alter table public.shifts
  add constraint shifts_user_id_fkey foreign key (user_id)
  references public.profiles(id) on delete restrict;

alter table public.time_entries drop constraint time_entries_user_id_fkey;
alter table public.time_entries
  add constraint time_entries_user_id_fkey foreign key (user_id)
  references public.profiles(id) on delete restrict;

-- Keep audit rows intact if a staff account that created/approved/corrected them is deleted.
alter table public.shifts drop constraint shifts_created_by_fkey;
alter table public.shifts
  add constraint shifts_created_by_fkey foreign key (created_by)
  references public.profiles(id) on delete set null;

alter table public.time_entries drop constraint time_entries_corrected_by_fkey;
alter table public.time_entries
  add constraint time_entries_corrected_by_fkey foreign key (corrected_by)
  references public.profiles(id) on delete set null;

alter table public.time_entries drop constraint time_entries_approved_by_fkey;
alter table public.time_entries
  add constraint time_entries_approved_by_fkey foreign key (approved_by)
  references public.profiles(id) on delete set null;
