ALTER TABLE public.staff_members
  ADD COLUMN approval_status text NOT NULL DEFAULT 'approved'
  CHECK (approval_status IN ('pending', 'approved'));

CREATE TABLE public.staff_job_categories (
  user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES public.job_categories(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, category_id)
);
GRANT SELECT ON public.staff_job_categories TO authenticated;
GRANT ALL ON public.staff_job_categories TO service_role;
ALTER TABLE public.staff_job_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff and authorized administrators can view selected job categories"
  ON public.staff_job_categories FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_role(auth.uid(), 'super_admin')
    OR public.has_permission(auth.uid(), 'staff:view')
  );
CREATE TRIGGER staff_job_categories_updated_at
  BEFORE UPDATE ON public.staff_job_categories
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX staff_job_categories_category_id_idx
  ON public.staff_job_categories(category_id);

WITH preferences AS (
  SELECT sm.user_id, pref.value AS selected_value
  FROM public.staff_members AS sm
  JOIN auth.users AS auth_user ON auth_user.id = sm.user_id
  CROSS JOIN LATERAL jsonb_array_elements_text(
    CASE
      WHEN jsonb_typeof(auth_user.raw_user_meta_data -> 'job_preferences') = 'array'
        THEN auth_user.raw_user_meta_data -> 'job_preferences'
      ELSE '[]'::jsonb
    END
  ) AS pref(value)
), normalized AS (
  SELECT
    user_id,
    CASE lower(selected_value)
      WHEN 'accounts' THEN 'accounts'
      WHEN 'data_entry' THEN 'data_entry'
      WHEN 'tele_calling' THEN 'tele_caller_jobs'
      WHEN 'product_promo' THEN 'product_promotion'
      WHEN 'customer_support' THEN 'customer_support'
      WHEN 'complaints' THEN 'complaint_handling'
      WHEN 'online_office' THEN 'online_office_work'
      WHEN 'social_media' THEN 'social_media_promotion'
      WHEN 'field_work' THEN 'field_work'
      ELSE lower(selected_value)
    END AS selected_key
  FROM preferences
)
INSERT INTO public.staff_job_categories (user_id, category_id)
SELECT DISTINCT normalized.user_id, categories.id
FROM normalized
JOIN public.job_categories AS categories
  ON categories.id::text = normalized.selected_key
  OR lower(regexp_replace(categories.name, '[^a-zA-Z0-9]+', '_', 'g')) = normalized.selected_key
ON CONFLICT (user_id, category_id) DO NOTHING;