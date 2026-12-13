DROP POLICY "Staff and authorized administrators can view selected job categories" ON public.staff_job_categories;
CREATE POLICY "Staff and authorized administrators can view selected job categories"
  ON public.staff_job_categories FOR SELECT TO authenticated
  USING (
    user_id = (select auth.uid())
    OR public.has_role((select auth.uid()), 'super_admin')
    OR public.has_permission((select auth.uid()), 'staff:view')
  );