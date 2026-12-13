export type StaffJobCategoryOption = {
  id: string;
  name: string;
};

const LEGACY_PREFERENCE_PATTERNS: Record<string, RegExp> = {
  accounts: /accounts/i,
  data_entry: /data entry/i,
  tele_calling: /tele-caller|tele caller|tele-calling/i,
  product_promo: /product promotion/i,
  customer_support: /customer support/i,
  complaints: /complaint/i,
  online_office: /online office/i,
  social_media: /social media/i,
  field_work: /field work/i,
};

export function resolveStaffJobPreferences(
  preferences: readonly string[],
  categories: readonly StaffJobCategoryOption[],
) {
  const selected: StaffJobCategoryOption[] = [];
  const unmatched: string[] = [];

  for (const preference of preferences) {
    const normalizedPreference = preference.trim().toLowerCase();
    const legacyKey = normalizedPreference.replace(/[\s-]+/g, "_");
    const legacyPattern = LEGACY_PREFERENCE_PATTERNS[legacyKey];
    const category = categories.find(
      (option) =>
        option.id === preference ||
        option.name.trim().toLowerCase() === normalizedPreference ||
        (legacyPattern?.test(option.name) ?? false),
    );

    if (!category) {
      unmatched.push(preference);
      continue;
    }

    if (!selected.some((item) => item.id === category.id)) {
      selected.push(category);
    }
  }

  return { selected, unmatched };
}