
create type public.app_role as enum ('super_admin');
create type public.school_role as enum ('school_admin','teacher','parent');
create type public.school_status as enum ('pending','active','suspended','rejected');
create type public.attendance_status as enum ('present','absent','late','excused');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  phone text,
  created_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "own roles" on public.user_roles for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create table public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  email text not null,
  phone text not null default '',
  address text not null default '',
  school_type text not null default 'Primary',
  logo_url text,
  banner_url text,
  primary_color text not null default '#6366F1',
  academic_year text not null default '',
  status school_status not null default 'pending',
  plan text not null default 'starter',
  created_by uuid not null,
  created_at timestamptz not null default now()
);
create index on public.schools (created_by);
grant select on public.schools to anon;
grant select, insert, update on public.schools to authenticated;
grant all on public.schools to service_role;
alter table public.schools enable row level security;

create table public.school_members (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  user_id uuid not null,
  role school_role not null,
  created_at timestamptz not null default now(),
  unique (school_id, user_id, role)
);
create index on public.school_members (user_id, school_id);
grant select, insert, delete on public.school_members to authenticated;
grant all on public.school_members to service_role;
alter table public.school_members enable row level security;

create or replace function public.user_school_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select school_id from public.school_members where user_id = auth.uid()
$$;
create or replace function public.has_school_role(_school uuid, _role school_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.school_members where school_id = _school and user_id = auth.uid() and role = _role)
$$;
create or replace function public.admin_school_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select school_id from public.school_members where user_id = auth.uid() and role = 'school_admin'
$$;
revoke execute on function public.user_school_ids() from public, anon;
revoke execute on function public.has_school_role(uuid, school_role) from public, anon;
revoke execute on function public.admin_school_ids() from public, anon;
grant execute on function public.user_school_ids() to authenticated, service_role;
grant execute on function public.has_school_role(uuid, school_role) to authenticated, service_role;
grant execute on function public.admin_school_ids() to authenticated, service_role;

create policy "public active schools" on public.schools for select to anon using (status = 'active');
create policy "read schools" on public.schools for select to authenticated using (
  status = 'active' or created_by = (select auth.uid()) or id in (select public.user_school_ids())
  or (select public.has_role((select auth.uid()), 'super_admin')));
create policy "register school" on public.schools for insert to authenticated with check (
  created_by = (select auth.uid()) and status = 'pending');
create policy "update school" on public.schools for update to authenticated using (
  id in (select public.admin_school_ids()) or (select public.has_role((select auth.uid()), 'super_admin')))
  with check (id in (select public.admin_school_ids()) or (select public.has_role((select auth.uid()), 'super_admin')));

create policy "read members" on public.school_members for select to authenticated using (
  user_id = (select auth.uid()) or school_id in (select public.user_school_ids())
  or (select public.has_role((select auth.uid()), 'super_admin')));
create policy "admins delete members" on public.school_members for delete to authenticated using (
  school_id in (select public.admin_school_ids()) and user_id <> (select auth.uid()));

create policy "read profiles" on public.profiles for select to authenticated using (
  id = (select auth.uid())
  or id in (select user_id from public.school_members where school_id in (select public.user_school_ids()))
  or (select public.has_role((select auth.uid()), 'super_admin')));
create policy "insert own profile" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "update own profile" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, full_name, email)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''), coalesce(new.email, ''))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create table public.school_invites (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  email text not null,
  role school_role not null,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (school_id, email, role)
);
create index on public.school_invites (lower(email));
grant select, insert, delete on public.school_invites to authenticated;
grant all on public.school_invites to service_role;
alter table public.school_invites enable row level security;
create policy "admins read invites" on public.school_invites for select to authenticated using (school_id in (select public.admin_school_ids()));
create policy "admins add invites" on public.school_invites for insert to authenticated with check (school_id in (select public.admin_school_ids()));
create policy "admins delete invites" on public.school_invites for delete to authenticated using (school_id in (select public.admin_school_ids()));

create or replace function public.accept_invites()
returns integer language plpgsql security definer set search_path = public as $$
declare _email text; _n integer;
begin
  select lower(email) into _email from auth.users where id = auth.uid() and email_confirmed_at is not null;
  if _email is null then return 0; end if;
  insert into public.school_members(school_id, user_id, role)
    select school_id, auth.uid(), role from public.school_invites where lower(email) = _email and accepted_at is null
    on conflict do nothing;
  update public.school_invites set accepted_at = now() where lower(email) = _email and accepted_at is null;
  get diagnostics _n = row_count;
  return _n;
end $$;
revoke execute on function public.accept_invites() from public, anon;
grant execute on function public.accept_invites() to authenticated;

create or replace function public.claim_platform_owner()
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.user_roles where role = 'super_admin') then return false; end if;
  insert into public.user_roles(user_id, role) values (auth.uid(), 'super_admin');
  return true;
end $$;
create or replace function public.platform_owner_exists()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where role = 'super_admin')
$$;
revoke execute on function public.claim_platform_owner() from public, anon;
grant execute on function public.claim_platform_owner() to authenticated;
grant execute on function public.platform_owner_exists() to authenticated;

create table public.classes (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  name text not null,
  department text not null default '',
  teacher_id uuid,
  schedule text not null default '',
  created_at timestamptz not null default now()
);
create index on public.classes (school_id);
create index on public.classes (teacher_id);
grant select, insert, update, delete on public.classes to authenticated;
grant all on public.classes to service_role;
alter table public.classes enable row level security;
create policy "members read classes" on public.classes for select to authenticated using (school_id in (select public.user_school_ids()));
create policy "admins insert classes" on public.classes for insert to authenticated with check (school_id in (select public.admin_school_ids()));
create policy "admins update classes" on public.classes for update to authenticated using (school_id in (select public.admin_school_ids())) with check (school_id in (select public.admin_school_ids()));
create policy "admins delete classes" on public.classes for delete to authenticated using (school_id in (select public.admin_school_ids()));

create table public.students (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  class_id uuid references public.classes(id) on delete set null,
  full_name text not null,
  admission_no text not null default '',
  created_at timestamptz not null default now()
);
create index on public.students (school_id);
create index on public.students (class_id);
grant select, insert, update, delete on public.students to authenticated;
grant all on public.students to service_role;
alter table public.students enable row level security;

create table public.parent_students (
  parent_id uuid not null,
  student_id uuid not null references public.students(id) on delete cascade,
  school_id uuid not null references public.schools(id) on delete cascade,
  primary key (parent_id, student_id)
);
create index on public.parent_students (student_id);
create index on public.parent_students (school_id);
grant select, insert, delete on public.parent_students to authenticated;
grant all on public.parent_students to service_role;
alter table public.parent_students enable row level security;
create policy "read links" on public.parent_students for select to authenticated using (
  parent_id = (select auth.uid()) or school_id in (select public.admin_school_ids()));
create policy "admins link" on public.parent_students for insert to authenticated with check (school_id in (select public.admin_school_ids()));
create policy "admins unlink" on public.parent_students for delete to authenticated using (school_id in (select public.admin_school_ids()));

create or replace function public.my_child_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select student_id from public.parent_students where parent_id = auth.uid()
$$;
create or replace function public.staff_school_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select school_id from public.school_members where user_id = auth.uid() and role in ('school_admin','teacher')
$$;
revoke execute on function public.my_child_ids() from public, anon;
revoke execute on function public.staff_school_ids() from public, anon;
grant execute on function public.my_child_ids() to authenticated, service_role;
grant execute on function public.staff_school_ids() to authenticated, service_role;

create policy "read students" on public.students for select to authenticated using (
  school_id in (select public.staff_school_ids()) or id in (select public.my_child_ids()));
create policy "admins insert students" on public.students for insert to authenticated with check (school_id in (select public.admin_school_ids()));
create policy "admins update students" on public.students for update to authenticated using (school_id in (select public.admin_school_ids())) with check (school_id in (select public.admin_school_ids()));
create policy "admins delete students" on public.students for delete to authenticated using (school_id in (select public.admin_school_ids()));

create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  class_id uuid references public.classes(id) on delete set null,
  date date not null default current_date,
  status attendance_status not null,
  note text not null default '',
  marked_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  unique (student_id, date)
);
create index on public.attendance (school_id, date desc);
create index on public.attendance (class_id, date);
grant select, insert, update on public.attendance to authenticated;
grant all on public.attendance to service_role;
alter table public.attendance enable row level security;

create or replace function public.can_mark_class(_class uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.classes c where c.id = _class and (c.teacher_id = auth.uid()
    or c.school_id in (select school_id from public.school_members where user_id = auth.uid() and role = 'school_admin')))
$$;
revoke execute on function public.can_mark_class(uuid) from public, anon;
grant execute on function public.can_mark_class(uuid) to authenticated, service_role;

create policy "read attendance" on public.attendance for select to authenticated using (
  school_id in (select public.staff_school_ids()) or student_id in (select public.my_child_ids()));
create policy "mark attendance" on public.attendance for insert to authenticated with check (
  public.can_mark_class(class_id) and marked_by = (select auth.uid())
  and exists (select 1 from public.students s where s.id = student_id and s.class_id = attendance.class_id and s.school_id = attendance.school_id));
create policy "update attendance" on public.attendance for update to authenticated using (public.can_mark_class(class_id)) with check (public.can_mark_class(class_id));

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  title text not null,
  body text not null default '',
  event_date date,
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);
create index on public.announcements (school_id, created_at desc);
grant select, insert, delete on public.announcements to authenticated;
grant all on public.announcements to service_role;
alter table public.announcements enable row level security;
create policy "members read announcements" on public.announcements for select to authenticated using (school_id in (select public.user_school_ids()));
create policy "admins post" on public.announcements for insert to authenticated with check (school_id in (select public.admin_school_ids()));
create policy "admins remove" on public.announcements for delete to authenticated using (school_id in (select public.admin_school_ids()));

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  school_id uuid references public.schools(id) on delete cascade,
  title text not null,
  body text not null default '',
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.notifications (user_id, created_at desc);
grant select, update on public.notifications to authenticated;
grant all on public.notifications to service_role;
alter table public.notifications enable row level security;
create policy "own notifications" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "mark read" on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table public.support_requests (
  id uuid primary key default gen_random_uuid(),
  school_id uuid references public.schools(id) on delete cascade,
  user_id uuid not null default auth.uid(),
  subject text not null,
  message text not null,
  status text not null default 'open',
  created_at timestamptz not null default now()
);
create index on public.support_requests (user_id);
grant select, insert, update on public.support_requests to authenticated;
grant all on public.support_requests to service_role;
alter table public.support_requests enable row level security;
create policy "read support" on public.support_requests for select to authenticated using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'super_admin')));
create policy "send support" on public.support_requests for insert to authenticated with check (user_id = (select auth.uid()));
create policy "resolve support" on public.support_requests for update to authenticated using ((select public.has_role((select auth.uid()), 'super_admin'))) with check ((select public.has_role((select auth.uid()), 'super_admin')));

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  school_id uuid references public.schools(id) on delete cascade,
  actor_id uuid,
  action text not null,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index on public.audit_logs (school_id, created_at desc);
grant select on public.audit_logs to authenticated;
grant all on public.audit_logs to service_role;
alter table public.audit_logs enable row level security;
create policy "read audit" on public.audit_logs for select to authenticated using (
  school_id in (select public.admin_school_ids()) or (select public.has_role((select auth.uid()), 'super_admin')));

create or replace function public.guard_school_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.status is distinct from old.status or new.plan is distinct from old.plan or new.slug is distinct from old.slug)
     and not public.has_role(auth.uid(), 'super_admin') and coalesce(auth.role(),'') <> 'service_role' then
    raise exception 'Only platform administrators can change status, plan or web address';
  end if;
  if new.status is distinct from old.status then
    insert into public.audit_logs(school_id, actor_id, action, details)
    values (new.id, auth.uid(), 'school.status', jsonb_build_object('from', old.status, 'to', new.status));
  end if;
  return new;
end $$;
create or replace function public.on_school_created()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.school_members(school_id, user_id, role) values (new.id, new.created_by, 'school_admin');
  insert into public.audit_logs(school_id, actor_id, action, details) values (new.id, new.created_by, 'school.registered', jsonb_build_object('name', new.name));
  return new;
end $$;
create trigger school_guard before update on public.schools for each row execute function public.guard_school_update();
create trigger school_created after insert on public.schools for each row execute function public.on_school_created();

create or replace function public.notify_attendance()
returns trigger language plpgsql security definer set search_path = public as $$
declare _name text;
begin
  if new.status in ('absent','late') and (tg_op = 'INSERT' or new.status is distinct from old.status) then
    select full_name into _name from public.students where id = new.student_id;
    insert into public.notifications(user_id, school_id, title, body)
      select ps.parent_id, new.school_id,
        _name || case when new.status = 'absent' then ' was marked absent' else ' arrived late' end,
        'Attendance for ' || to_char(new.date, 'Dy DD Mon YYYY') || case when new.note <> '' then ' — ' || new.note else '' end
      from public.parent_students ps where ps.student_id = new.student_id;
  end if;
  insert into public.audit_logs(school_id, actor_id, action, details)
    values (new.school_id, auth.uid(), 'attendance.' || lower(tg_op), jsonb_build_object('student', new.student_id, 'status', new.status, 'date', new.date));
  return new;
end $$;
create trigger attendance_notify after insert or update on public.attendance for each row execute function public.notify_attendance();

create or replace function public.notify_announcement()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications(user_id, school_id, title, body)
    select distinct user_id, new.school_id, 'New announcement: ' || new.title, left(new.body, 200)
    from public.school_members where school_id = new.school_id and user_id <> new.created_by;
  return new;
end $$;
create trigger announcement_notify after insert on public.announcements for each row execute function public.notify_announcement();

create or replace function public.platform_stats()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'super_admin') then raise exception 'forbidden'; end if;
  return json_build_object(
    'schools', (select count(*) from schools),
    'active', (select count(*) from schools where status='active'),
    'pending', (select count(*) from schools where status='pending'),
    'students', (select count(*) from students),
    'teachers', (select count(*) from school_members where role='teacher'),
    'parents', (select count(*) from school_members where role='parent'),
    'attendance_today', (select count(*) from attendance where date = current_date),
    'present_rate', (select coalesce(round(100.0*count(*) filter (where status in ('present','late'))/nullif(count(*),0),1),0) from attendance where date > current_date - 30)
  );
end $$;
revoke execute on function public.platform_stats() from public, anon;
grant execute on function public.platform_stats() to authenticated;

create policy "read school assets" on storage.objects for select to anon, authenticated using (bucket_id = 'school-assets');
create policy "upload own assets" on storage.objects for insert to authenticated with check (bucket_id = 'school-assets' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "update own assets" on storage.objects for update to authenticated using (bucket_id = 'school-assets' and (storage.foldername(name))[1] = (select auth.uid())::text);
