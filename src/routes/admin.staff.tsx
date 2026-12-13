import { useState, useEffect, type FormEvent } from "react";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Route as AdminRoute } from "./admin";
 
import {
  Award,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Clock3,
  IndianRupee,
  KeyRound,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserRoundCheck,
  UserRoundX,
} from "lucide-react";
import { useServerFn } from "@tanstack/react-start";

import {
  AdminPageHeader,
  EmptyState,
  FormField,
  InlineError,
} from "@/components/admin/admin-shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { categoriesQueryOptions, locationsQueryOptions } from "@/lib/admin-data";
import { dashboardMetricsQueryOptions, staffDirectoryQueryOptions } from "@/lib/admin-queries";
import {
  createStaffAccount,
  updateStaffStatus,
  updateStaffMember,
  adminResetStaffPassword,
  deleteStaffMember,
  approveStaffMember,
} from "@/lib/backoffice.functions";
import type { StaffDirectoryMember } from "@/lib/backoffice.functions";
import { canAccessModule, staffCreateSchema } from "@/lib/backoffice.schemas";
import { createWardNumbers } from "@/lib/location-utils";
import { supabase } from "@/integrations/supabase/client";

type StaffAssignmentSummary = {
  job_id: string;
  title: string;
  work_status: string;
  work_type: string;
  applied_at: string;
};

export const Route = createFileRoute("/admin/staff")({
  beforeLoad: async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      throw redirect({ to: "/login" });
    }
  },
  loader: async ({ context }) => {
    const [locations, categories, staff] = await Promise.all([
      context.queryClient.ensureQueryData(locationsQueryOptions),
      context.queryClient.ensureQueryData(categoriesQueryOptions),
      context.queryClient.ensureQueryData(staffDirectoryQueryOptions),
    ]);
    return { locations, categories, staff };
  },
  component: AdminStaffPage,
});

const { access } = AdminRoute.useRouteContext();
const canManageStaff = canAccessModule(access.role, access.permissions, "staff:manage");


export function AdminStaffPage() {
  const queryClient = useQueryClient();
  const { data: locations } = useSuspenseQuery(locationsQueryOptions);
  const { data: categories } = useSuspenseQuery(categoriesQueryOptions);
  const { data: staff } = useSuspenseQuery(staffDirectoryQueryOptions);

  const [open, setOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<StaffDirectoryMember | null>(null);
  const [editFullName, setEditFullName] = useState("");
  const [editMobile, setEditMobile] = useState("");
  const [editDob, setEditDob] = useState<Date | undefined>(undefined);
  const [editPanchayath, setEditPanchayath] = useState("");
  const [editWard, setEditWard] = useState("");
  const [editCategory, setEditCategory] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [editBusy, setEditBusy] = useState(false);

  const [resetMember, setResetMember] = useState<StaffDirectoryMember | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetBusy, setResetBusy] = useState(false);

  const [deletingMember, setDeletingMember] = useState<StaffDirectoryMember | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const [performanceStaff, setPerformanceStaff] = useState<StaffDirectoryMember | null>(null);
  const [performanceJobs, setPerformanceJobs] = useState<StaffAssignmentSummary[]>([]);
  const [loadingPerformanceJobs, setLoadingPerformanceJobs] = useState(false);

  const [approvingUserId, setApprovingUserId] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [panchayathFilter, setPanchayathFilter] = useState("all");
  const [wardFilter, setWardFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [dob, setDob] = useState<Date | undefined>(undefined);
  const [selectedPanchayath, setSelectedPanchayath] = useState("");
  const [selectedWard, setSelectedWard] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [canManageStaff, setCanManageStaff] = useState(false);

  const createStaff = useServerFn(createStaffAccount);
  const changeStaffStatus = useServerFn(updateStaffStatus);
  const editStaff = useServerFn(updateStaffMember);
  const resetPassword = useServerFn(adminResetStaffPassword);
  const removeStaff = useServerFn(deleteStaffMember);
  const approveStaff = useServerFn(approveStaffMember);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        supabase
          .rpc("has_permission", { _user_id: data.user.id, _permission: "staff:manage" })
          .then(({ data: hasPerm }) => {
            setCanManageStaff(!!hasPerm);
          });
      }
    });
  }, []);

  useEffect(() => {
    if (!performanceStaff) {
      setPerformanceJobs([]);
      return;
    }
    setLoadingPerformanceJobs(true);
    supabase
      .from("job_applications")
      .select("job_id, status, work_status, applied_at, jobs(title, panchayath_id, ward_id, work_type)")
      .eq("staff_id", performanceStaff.user_id)
      .order("applied_at", { ascending: false })
      .then(({ data, error }) => {
        setLoadingPerformanceJobs(false);
        if (error || !data) return;
        setPerformanceJobs(
          data.map((row: any) => ({
            job_id: row.job_id,
            title: row.jobs?.title ?? "Unknown job",
            work_status: row.work_status ?? "assigned",
            work_type: row.jobs?.work_type ?? "on_field",
            applied_at: row.applied_at,
          }))
        );
      });
  }, [performanceStaff]);

  const panchayathName = (id: string) =>
    locations.panchayaths.find((p) => p.id === id)?.name ?? "—";
  const wardName = (id: string) => {
    const ward = locations.wards.find((w) => w.id === id);
    return ward ? String(ward.ward_number) : "—";
  };
  const categoryName = (id: string) =>
    categories.find((c) => c.id === id)?.name ?? "—";

  const availableWards = locations.wards.filter((w) => w.panchayath_id === selectedPanchayath);
  const filterWards = locations.wards.filter((w) => w.panchayath_id === panchayathFilter);
  const editAvailableWards = locations.wards.filter((w) => w.panchayath_id === editPanchayath);

  const filteredStaff = staff.filter((member) => {
    if (panchayathFilter !== "all" && member.panchayath_id !== panchayathFilter) return false;
    if (wardFilter !== "all" && member.ward_id !== wardFilter) return false;
    if (categoryFilter !== "all" && member.job_category_id !== categoryFilter) return false;

    if (statusFilter === "pending") {
      if (member.approval_status !== "pending") return false;
    } else if (statusFilter === "active") {
      if (member.approval_status === "pending" || !member.is_active) return false;
    } else if (statusFilter === "inactive") {
      if (member.approval_status === "pending" || member.is_active) return false;
    }

    if (!search.trim()) return true;
    const term = search.toLowerCase();
    const categoriesMatch = member.selected_categories?.some((c) =>
      c.name.toLowerCase().includes(term)
    );

    return (
      member.full_name.toLowerCase().includes(term) ||
      member.mobile_number.includes(term) ||
      panchayathName(member.panchayath_id).toLowerCase().includes(term) ||
      categoryName(member.job_category_id).toLowerCase().includes(term) ||
      !!categoriesMatch
    );
  });

  async function handleApprove(member: StaffDirectoryMember) {
    setApprovingUserId(member.user_id);
    try {
      await approveStaff({ data: { user_id: member.user_id } });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: staffDirectoryQueryOptions.queryKey }),
        queryClient.invalidateQueries({ queryKey: dashboardMetricsQueryOptions.queryKey }),
      ]);
    } catch (err: any) {
      alert(err.message || "Could not approve staff member.");
    } finally {
      setApprovingUserId(null);
    }
  }

  async function toggleStatus(member: (typeof staff)[number]) {
    await changeStaffStatus({
      data: {
        user_id: member.user_id,
        is_active: !member.is_active,
      },
    });
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: staffDirectoryQueryOptions.queryKey }),
      queryClient.invalidateQueries({ queryKey: dashboardMetricsQueryOptions.queryKey }),
    ]);
  }

  async function handleCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);
    const formData = new FormData(e.currentTarget);
    const result = staffCreateSchema.safeParse({
      full_name: String(formData.get("full_name") ?? ""),
      mobile_number: String(formData.get("mobile_number") ?? ""),
      date_of_birth: dob ? format(dob, "yyyy-MM-dd") : "",
      panchayath_id: selectedPanchayath,
      ward_id: selectedWard,
      job_category_id: selectedCategory,
      password: String(formData.get("password") ?? ""),
      confirm_password: String(formData.get("confirm_password") ?? ""),
    });
    if (!result.success) {
      setErrorMessage(result.error.issues[0]?.message ?? "Check the staff details and try again.");
      return;
    }
    setBusy(true);
    try {
      await createStaff({ data: result.data });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: staffDirectoryQueryOptions.queryKey }),
        queryClient.invalidateQueries({ queryKey: dashboardMetricsQueryOptions.queryKey }),
      ]);
      setOpen(false);
    } catch (err: any) {
      setErrorMessage(err.message || "Could not create staff account.");
    } finally {
      setBusy(false);
    }
  }

  function startEdit(member: StaffDirectoryMember) {
    setEditingMember(member);
    setEditFullName(member.full_name);
    setEditMobile(member.mobile_number);
    setEditDob(member.date_of_birth ? new Date(member.date_of_birth) : undefined);
    setEditPanchayath(member.panchayath_id);
    setEditWard(member.ward_id);
    setEditCategory(member.job_category_id);
    setEditError(null);
  }

  async function handleSaveEdit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingMember) return;
    setEditError(null);
    const fullName = editFullName.trim();
    if (!fullName) {
      setEditError("Full name is required.");
      return;
    }
    if (!editPanchayath) {
      setEditError("Please select a panchayath.");
      return;
    }
    if (!editWard) {
      setEditError("Please select a ward.");
      return;
    }
    if (!editCategory) {
      setEditError("Please select a job category.");
      return;
    }
    setEditBusy(true);
    try {
      await editStaff({
        data: {
          user_id: editingMember.user_id,
          full_name: fullName,
          date_of_birth: editDob ? format(editDob, "yyyy-MM-dd") : null,
          panchayath_id: editPanchayath,
          ward_id: editWard,
          job_category_id: editCategory,
        },
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: staffDirectoryQueryOptions.queryKey }),
        queryClient.invalidateQueries({ queryKey: dashboardMetricsQueryOptions.queryKey }),
      ]);
      setEditingMember(null);
    } catch (err: any) {
      setEditError(err.message || "Could not update staff member.");
    } finally {
      setEditBusy(false);
    }
  }

  async function handleResetPassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!resetMember) return;
    setResetError(null);
    if (!newPassword || newPassword.length < 6) {
      setResetError("Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setResetError("Passwords do not match.");
      return;
    }
    setResetBusy(true);
    try {
      await resetPassword({
        data: { user_id: resetMember.user_id, new_password: newPassword },
      });
      setResetMember(null);
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      setResetError(err.message || "Could not reset password.");
    } finally {
      setResetBusy(false);
    }
  }

  async function handleDeleteStaff() {
    if (!deletingMember) return;
    setDeleteError(null);
    setDeleteBusy(true);
    try {
      await removeStaff({ data: { user_id: deletingMember.user_id } });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: staffDirectoryQueryOptions.queryKey }),
        queryClient.invalidateQueries({ queryKey: dashboardMetricsQueryOptions.queryKey }),
      ]);
      setDeletingMember(null);
    } catch (err: any) {
      setDeleteError(err.message || "Could not delete staff member.");
    } finally {
      setDeleteBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Staff Directory"
        description="Registered local workforce across panchayaths and wards."
        action={
          canManageStaff && (
            <Button
              onClick={() => {
                setErrorMessage(null);
                setDob(undefined);
                setSelectedPanchayath("");
                setSelectedWard("");
                setSelectedCategory("");
                setOpen(true);
              }}
            >
              <Plus className="mr-1.5 size-4" /> Add staff
            </Button>
          )
        }
      />

      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative sm:col-span-2 lg:col-span-2">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by name, phone, panchayath…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={panchayathFilter} onValueChange={setPanchayathFilter}>
            <SelectTrigger>
              <SelectValue placeholder="All Panchayaths" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Panchayaths</SelectItem>
              {locations.panchayaths.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={wardFilter}
            onValueChange={setWardFilter}
            disabled={panchayathFilter === "all"}
          >
            <SelectTrigger>
              <SelectValue placeholder="All Wards" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Wards</SelectItem>
              {filterWards.map((w) => (
                <SelectItem key={w.id} value={w.id}>
                  Ward {w.ward_number}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger>
              <SelectValue placeholder="All Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="pending">Pending Approval</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {filteredStaff.length === 0 ? (
          <EmptyState
            title="No staff members found"
            description="Adjust your search filters or register a new staff member to populate this view."
          />
        ) : (
          <div className="overflow-hidden rounded-md border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Staff member</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Job category</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-52 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredStaff.map((member) => (
                  <TableRow key={member.user_id}>
                    <TableCell>
                      <div className="font-medium">{member.full_name}</div>
                      <div className="text-xs text-muted-foreground">
                        +91 {member.mobile_number}
                      </div>
                    </TableCell>
                    <TableCell>
                      {panchayathName(member.panchayath_id)}
                      <div className="text-xs text-muted-foreground">
                        Ward {wardName(member.ward_id)}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1 max-w-xs">
                        {member.selected_categories && member.selected_categories.length > 0 ? (
                          member.selected_categories.map((cat) => (
                            <Badge key={cat.id} variant="secondary" className="text-xs px-1.5 py-0.5">
                              {cat.name}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-sm">{categoryName(member.job_category_id)}</span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {member.approval_status === "pending" ? (
                        <Badge
                          variant="outline"
                          className="border-amber-500 text-amber-700 bg-amber-50 dark:bg-amber-950/40 dark:text-amber-300"
                        >
                          Pending Approval
                        </Badge>
                      ) : (
                        <Badge variant={member.is_active ? "secondary" : "outline"}>
                          {member.is_active ? "Active" : "Inactive"}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        {canManageStaff && member.approval_status === "pending" && (
                          <Button
                            variant="default"
                            size="sm"
                            className="bg-emerald-600 hover:bg-emerald-700 text-white h-8 px-2.5 gap-1 text-xs font-medium"
                            title="Approve staff registration"
                            disabled={approvingUserId === member.user_id}
                            onClick={() => void handleApprove(member)}
                          >
                            <CheckCircle2 className="size-3.5" />
                            {approvingUserId === member.user_id ? "Approving..." : "Approve"}
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          title="View staff performance"
                          aria-label={`View performance for ${member.full_name}`}
                          onClick={() => setPerformanceStaff(member)}
                        >
                          <BarChart3 className="size-4" />
                        </Button>
                        {canManageStaff && (
                          <>
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Edit staff details"
                              onClick={() => startEdit(member)}
                            >
                              <Pencil className="size-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Reset password"
                              onClick={() => {
                                setResetMember(member);
                                setResetError(null);
                                setNewPassword("");
                                setConfirmPassword("");
                              }}
                            >
                              <KeyRound className="size-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              title={member.is_active ? "Deactivate" : "Activate"}
                              onClick={() => void toggleStatus(member)}
                            >
                              {member.is_active ? (
                                <UserRoundX className="size-4" />
                              ) : (
                                <UserRoundCheck className="size-4" />
                              )}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:text-destructive"
                              title="Delete staff"
                              onClick={() => {
                                setDeletingMember(member);
                                setDeleteError(null);
                              }}
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* Performance Dialog */}
      <Dialog
        open={!!performanceStaff}
        onOpenChange={(isOpen) => !isOpen && setPerformanceStaff(null)}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Staff Performance</DialogTitle>
            <DialogDescription>
              Assignment history and approved rewards for {performanceStaff?.full_name}.
            </DialogDescription>
          </DialogHeader>
          {performanceStaff && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span>+91 {performanceStaff.mobile_number}</span>
                <Badge variant={performanceStaff.is_active ? "secondary" : "outline"}>
                  {performanceStaff.is_active ? "Active staff" : "Inactive staff"}
                </Badge>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <Card className="p-4">
                  <p className="text-sm text-muted-foreground">Jobs claimed</p>
                  <p className="mt-2 text-2xl font-semibold">
                    {performanceStaff.performance.totalClaimed}
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="text-sm text-muted-foreground">Completion rate</p>
                  <p className="mt-2 text-2xl font-semibold">
                    {performanceStaff.performance.completionRate}%
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {performanceStaff.performance.completedCount} completed
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="text-sm text-muted-foreground">Total payout</p>
                  <p className="mt-2 text-2xl font-semibold flex items-center">
                    <IndianRupee className="mr-0.5 size-5" />
                    {performanceStaff.performance.totalCashEarned.toLocaleString("en-IN")}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground flex items-center">
                    <Award className="mr-1 size-3 text-amber-500" />
                    {performanceStaff.performance.totalPointsEarned} points earned
                  </p>
                </Card>
              </div>

              <div className="space-y-3">
                <h4 className="text-sm font-semibold">Job assignments</h4>
                {loadingPerformanceJobs ? (
                  <p className="text-sm text-muted-foreground">Loading assignments…</p>
                ) : performanceJobs.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No jobs claimed yet.</p>
                ) : (
                  <div className="rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Job</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Applied</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {performanceJobs.map((job) => (
                          <TableRow key={job.job_id}>
                            <TableCell className="font-medium">{job.title}</TableCell>
                            <TableCell className="capitalize">
                              {job.work_type.replace("_", " ")}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={job.work_status === "completed" ? "secondary" : "outline"}
                                className="capitalize"
                              >
                                {job.work_status}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">
                              {format(new Date(job.applied_at), "dd MMM yyyy")}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Staff Dialog */}
      <Dialog open={!!editingMember} onOpenChange={(open) => !open && setEditingMember(null)}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleSaveEdit}>
            <DialogHeader>
              <DialogTitle>Edit Staff Member</DialogTitle>
              <DialogDescription>
                Update personal and location details for {editingMember?.full_name}.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <FormField id="edit-full-name" label="Full Name">
                <Input
                  id="edit-full-name"
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  placeholder="Staff member full name"
                  required
                />
              </FormField>

              <FormField id="edit-mobile-number" label="Mobile Number">
                <Input
                  id="edit-mobile-number"
                  value={editMobile}
                  disabled
                  className="bg-muted text-muted-foreground"
                />
              </FormField>

              <FormField id="edit-date-of-birth" label="Date of Birth">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      id="edit-date-of-birth"
                      variant="outline"
                      className="w-full justify-start text-left font-normal"
                    >
                      <CalendarDays className="mr-2 size-4" />
                      {editDob ? format(editDob, "PPP") : "Select date of birth"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={editDob}
                      onSelect={setEditDob}
                      captionLayout="dropdown"
                      fromYear={1950}
                      toYear={new Date().getFullYear()}
                    />
                  </PopoverContent>
                </Popover>
              </FormField>

              <div className="grid grid-cols-2 gap-3">
                <FormField id="edit-panchayath" label="Panchayath">
                  <Select
                    value={editPanchayath}
                    onValueChange={(val) => {
                      setEditPanchayath(val);
                      setEditWard("");
                    }}
                  >
                    <SelectTrigger id="edit-panchayath">
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      {locations.panchayaths.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>

                <FormField id="edit-ward" label="Ward">
                  <Select
                    value={editWard}
                    onValueChange={setEditWard}
                    disabled={!editPanchayath}
                  >
                    <SelectTrigger id="edit-ward">
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      {editAvailableWards.map((w) => (
                        <SelectItem key={w.id} value={w.id}>
                          Ward {w.ward_number}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              </div>

              <FormField id="edit-primary-category" label="Primary Category">
                <Select value={editCategory} onValueChange={setEditCategory}>
                  <SelectTrigger id="edit-primary-category">
                    <SelectValue placeholder="Select primary category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>

              {editError && <InlineError message={editError} />}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingMember(null)}
                disabled={editBusy}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={editBusy}>
                {editBusy ? "Saving…" : "Save Changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reset Password Dialog */}
      <Dialog open={!!resetMember} onOpenChange={(open) => !open && setResetMember(null)}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleResetPassword}>
            <DialogHeader>
              <DialogTitle>Reset Password</DialogTitle>
              <DialogDescription>
                Assign a new password for {resetMember?.full_name} (+91 {resetMember?.mobile_number}).
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <FormField id="reset-new-password" label="New Password">
                <Input
                  id="reset-new-password"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  required
                />
              </FormField>
              <FormField id="reset-confirm-password" label="Confirm Password">
                <Input
                  id="reset-confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  required
                />
              </FormField>
              {resetError && <InlineError message={resetError} />}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setResetMember(null)}
                disabled={resetBusy}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={resetBusy}>
                {resetBusy ? "Resetting…" : "Reset Password"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Alert */}
      <AlertDialog open={!!deletingMember} onOpenChange={(open) => !open && setDeletingMember(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Staff Member</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete {deletingMember?.full_name}? This action cannot be undone. Staff members with completed job records cannot be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError && <InlineError message={deleteError} />}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteBusy}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteBusy}
              onClick={(e) => {
                e.preventDefault();
                void handleDeleteStaff();
              }}
            >
              {deleteBusy ? "Deleting…" : "Delete Staff"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Create Staff Modal */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleCreate}>
            <DialogHeader>
              <DialogTitle>Add Staff Member</DialogTitle>
              <DialogDescription>
                Register a verified field staff member with ward assignments.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <FormField id="staff-full-name" label="Full Name">
                <Input id="staff-full-name" name="full_name" placeholder="Staff member name" required />
              </FormField>
              <FormField id="staff-mobile-number" label="Mobile Number">
                <Input id="staff-mobile-number" name="mobile_number" placeholder="10-digit Indian mobile" required />
              </FormField>
              <FormField id="staff-date-of-birth" label="Date of Birth">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      id="staff-date-of-birth"
                      variant="outline"
                      className="w-full justify-start text-left font-normal"
                    >
                      <CalendarDays className="mr-2 size-4" />
                      {dob ? format(dob, "PPP") : "Select date of birth"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={dob}
                      onSelect={setDob}
                      captionLayout="dropdown"
                      fromYear={1950}
                      toYear={new Date().getFullYear()}
                    />
                  </PopoverContent>
                </Popover>
              </FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField id="staff-panchayath" label="Panchayath">
                  <Select
                    value={selectedPanchayath}
                    onValueChange={(val) => {
                      setSelectedPanchayath(val);
                      setSelectedWard("");
                    }}
                  >
                    <SelectTrigger id="staff-panchayath">
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      {locations.panchayaths.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
                <FormField id="staff-ward" label="Ward">
                  <Select
                    value={selectedWard}
                    onValueChange={setSelectedWard}
                    disabled={!selectedPanchayath}
                  >
                    <SelectTrigger id="staff-ward">
                      <SelectValue placeholder="Select" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableWards.map((w) => (
                        <SelectItem key={w.id} value={w.id}>
                          Ward {w.ward_number}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              </div>
              <FormField id="staff-job-category" label="Job Category">
                <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                  <SelectTrigger id="staff-job-category">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <div className="grid grid-cols-2 gap-3">
                <FormField id="staff-password" label="Password">
                  <Input id="staff-password" type="password" name="password" required />
                </FormField>
                <FormField id="staff-confirm-password" label="Confirm Password">
                  <Input
                    id="staff-confirm-password"
                    type="password"
                    name="confirm_password"
                    required
                  />
                </FormField>
              </div>
              {errorMessage && <InlineError message={errorMessage} />}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Registering…" : "Register Staff"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
