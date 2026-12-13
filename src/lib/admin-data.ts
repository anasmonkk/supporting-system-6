import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface PanchayathRecord {
  id: string;
  name: string;
  district: string;
  ward_count: number;
  is_active: boolean;
  is_demo: boolean;
}

export const categoriesQueryOptions = queryOptions({
  queryKey: ["backoffice", "categories"],
  staleTime: 60_000,
  queryFn: async () => {
    const { data, error } = await supabase
      .from("job_categories")
      .select("id, name, description, is_active, is_demo, created_at, updated_at")
      .order("name");
    if (error) throw new Error("Could not load job categories.");
    return data;
  },
});

export const locationsQueryOptions = queryOptions({
  queryKey: ["backoffice", "locations"],
  staleTime: 300_000, // 5 minutes cache
  queryFn: async () => {
    const [
      { data: panchayaths, error: panchayathsError },
      { data: wards, error: wardsError },
    ] = await Promise.all([
      supabase
        .from("panchayaths")
        .select("id, name, district, ward_count, is_active, is_demo")
        .order("name"),
      supabase
        .from("wards")
        .select("id, panchayath_id, ward_number, ward_name, is_active")
        .order("ward_number"),
    ]);

    if (panchayathsError) {
      throw new Error("Could not load panchayaths.");
    }
    if (wardsError) {
      throw new Error("Could not load wards.");
    }

    return {
      panchayaths: (panchayaths ?? []).map((p) => ({
        ...p,
        ward_count: p.ward_count ?? 1,
      })) as PanchayathRecord[],
      wards: wards ?? [],
    };
  },
});
