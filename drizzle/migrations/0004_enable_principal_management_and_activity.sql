CREATE OR REPLACE FUNCTION public.admin_school_ids()
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT school_id FROM public.school_members WHERE user_id = auth.uid() AND role IN ('school_admin', 'principal')
$$;

CREATE OR REPLACE FUNCTION public.staff_school_ids()
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT m.school_id FROM public.school_members m
  JOIN public.schools s ON s.id = m.school_id
  WHERE m.user_id = auth.uid() AND m.role IN ('school_admin', 'principal', 'teacher') AND s.status = 'active'
$$;

CREATE OR REPLACE FUNCTION public.can_mark_class(_class uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS(
    SELECT 1 FROM public.classes c
    JOIN public.schools s ON s.id = c.school_id
    WHERE c.id = _class AND s.status = 'active' AND (
      c.school_id IN (SELECT public.admin_school_ids())
      OR (c.teacher_id = auth.uid() AND EXISTS(
        SELECT 1 FROM public.school_members m
        WHERE m.school_id = c.school_id AND m.user_id = auth.uid() AND m.role = 'teacher'
      ))
    )
  )
$$;

DROP POLICY "Own conversations and active school administrators" ON public.school_messages;
CREATE POLICY "Own conversations and active school administrators" ON public.school_messages
FOR SELECT TO authenticated USING (
  school_id IN (SELECT public.user_school_ids())
  AND EXISTS(SELECT 1 FROM public.schools s WHERE s.id = school_messages.school_id AND s.status = 'active')
  AND (parent_id = (SELECT auth.uid()) OR school_id IN (SELECT public.admin_school_ids()))
);

DROP POLICY "Parents and administrators send school messages" ON public.school_messages;
CREATE POLICY "Parents and administrators send school messages" ON public.school_messages
FOR INSERT TO authenticated WITH CHECK (
  sender_id = (SELECT auth.uid())
  AND EXISTS(SELECT 1 FROM public.schools s WHERE s.id = school_messages.school_id AND s.status = 'active')
  AND EXISTS(SELECT 1 FROM public.school_members m WHERE m.school_id = school_messages.school_id AND m.user_id = school_messages.parent_id AND m.role = 'parent')
  AND (
    (parent_id = (SELECT auth.uid()) AND public.has_school_role(school_id, 'parent'))
    OR school_id IN (SELECT public.admin_school_ids())
  )
);

CREATE OR REPLACE FUNCTION public.notify_school_message()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.notifications(user_id, school_id, title, body)
  SELECT DISTINCT m.user_id, NEW.school_id, 'New school message', left(NEW.body, 200)
  FROM public.school_members m
  WHERE m.school_id = NEW.school_id AND m.user_id <> NEW.sender_id
    AND ((NEW.sender_id = NEW.parent_id AND m.role IN ('school_admin', 'principal')) OR (NEW.sender_id <> NEW.parent_id AND m.user_id = NEW.parent_id));
  RETURN NEW;
END
$$;

CREATE OR REPLACE FUNCTION public.on_school_created()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.school_members(school_id, user_id, role) VALUES (NEW.id, NEW.created_by, 'school_admin');
  INSERT INTO public.audit_logs(school_id, actor_id, action, details) VALUES (NEW.id, NEW.created_by, 'school.registered', jsonb_build_object('name', NEW.name));
  INSERT INTO public.notifications(user_id, school_id, title, body)
  SELECT user_id, NEW.id, 'School awaiting approval', NEW.name || ' registered and is waiting for review.' FROM public.user_roles WHERE role = 'super_admin';
  RETURN NEW;
END
$$;

CREATE OR REPLACE FUNCTION public.guard_school_update()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF (NEW.status IS DISTINCT FROM OLD.status OR NEW.plan IS DISTINCT FROM OLD.plan OR NEW.slug IS DISTINCT FROM OLD.slug)
     AND NOT public.has_role(auth.uid(), 'super_admin') AND coalesce(auth.role(), '') <> 'service_role' THEN
    RAISE EXCEPTION 'Only platform administrators can change status, plan or web address';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.audit_logs(school_id, actor_id, action, details)
    VALUES (NEW.id, auth.uid(), 'school.status', jsonb_build_object('from', OLD.status, 'to', NEW.status));
    INSERT INTO public.notifications(user_id, school_id, title, body)
    SELECT user_id, NEW.id, 'School status updated', NEW.name || ' is now ' || NEW.status || '.'
    FROM public.school_members WHERE school_id = NEW.id AND role IN ('school_admin', 'principal');
  END IF;
  RETURN NEW;
END
$$;

CREATE OR REPLACE FUNCTION public.audit_school_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _school uuid; _actor uuid; _record uuid;
BEGIN
  _school := CASE WHEN TG_OP = 'DELETE' THEN OLD.school_id ELSE NEW.school_id END;
  _actor := auth.uid();
  _record := CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END;
  INSERT INTO public.audit_logs(school_id, actor_id, action, details)
  VALUES (_school, _actor, TG_TABLE_NAME || '.' || lower(TG_OP), jsonb_build_object('record', _record));
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END
$$;

CREATE TRIGGER audit_classes AFTER INSERT OR UPDATE OR DELETE ON public.classes FOR EACH ROW EXECUTE FUNCTION public.audit_school_change();
CREATE TRIGGER audit_students AFTER INSERT OR UPDATE OR DELETE ON public.students FOR EACH ROW EXECUTE FUNCTION public.audit_school_change();
CREATE TRIGGER audit_invites AFTER INSERT OR DELETE ON public.school_invites FOR EACH ROW EXECUTE FUNCTION public.audit_school_change();
CREATE TRIGGER audit_announcements AFTER INSERT OR DELETE ON public.announcements FOR EACH ROW EXECUTE FUNCTION public.audit_school_change();
CREATE TRIGGER audit_messages AFTER INSERT ON public.school_messages FOR EACH ROW EXECUTE FUNCTION public.audit_school_change();

CREATE OR REPLACE FUNCTION public.platform_stats()
RETURNS json LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'super_admin') THEN RAISE EXCEPTION 'forbidden'; END IF;
  RETURN json_build_object(
    'schools', (SELECT count(*) FROM schools),
    'active', (SELECT count(*) FROM schools WHERE status = 'active'),
    'pending', (SELECT count(*) FROM schools WHERE status = 'pending'),
    'students', (SELECT count(*) FROM students),
    'teachers', (SELECT count(*) FROM school_members WHERE role = 'teacher'),
    'principals', (SELECT count(*) FROM school_members WHERE role = 'principal'),
    'parents', (SELECT count(*) FROM school_members WHERE role = 'parent'),
    'attendance_today', (SELECT count(*) FROM attendance WHERE date = current_date),
    'present_rate', (SELECT coalesce(round(100.0 * count(*) FILTER (WHERE status IN ('present', 'late')) / nullif(count(*), 0), 1), 0) FROM attendance WHERE date > current_date - 30)
  );
END
$$;