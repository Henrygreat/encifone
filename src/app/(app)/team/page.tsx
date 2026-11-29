"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type FormEvent } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface MemberRow {
  id: string;
  role: string;
  user: { name: string | null; email: string };
  membershipProfile: { classification: string; skills: string[]; weeklyCapacityHours: number } | null;
}

interface Department { id: string; name: string }
interface Team {
  id: string;
  name: string;
  department: Department | null;
  members: { membershipId: string; membership: { user: MemberRow["user"] } }[];
}

async function loadWorkforce<T>(path: string): Promise<T> {
  const response = await fetch(`/api/v1/workforce/${path}`);
  if (!response.ok) throw new Error("Could not load workforce records.");
  return response.json();
}

export default function TeamPage() {
  const queryClient = useQueryClient();
  const directory = useQuery({
    queryKey: ["workforce-directory"],
    queryFn: () => loadWorkforce<{ members: MemberRow[]; canManage: boolean }>("directory"),
  });
  const departments = useQuery({
    queryKey: ["workforce-departments"],
    queryFn: () => loadWorkforce<{ departments: Department[] }>("departments"),
  });
  const teams = useQuery({
    queryKey: ["workforce-teams"],
    queryFn: () => loadWorkforce<{ teams: Team[] }>("teams"),
  });
  const save = useMutation({
    mutationFn: async ({ path, data, method = "POST" }: { path: string; data: Record<string, unknown>; method?: "POST" | "PATCH" }) => {
      const response = await fetch(`/api/v1/workforce/${path}`, {
        method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(typeof result?.error === "string" ? result.error : "Could not save workforce settings.");
      }
    },
    onError: (error) => toast.error(error.message),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["workforce-directory"] }),
        queryClient.invalidateQueries({ queryKey: ["workforce-departments"] }),
        queryClient.invalidateQueries({ queryKey: ["workforce-teams"] }),
      ]);
      toast.success("Workforce settings saved.");
    },
  });

  function submit(event: FormEvent<HTMLFormElement>, path: string) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if (data.departmentId === "") delete data.departmentId;
    save.mutate({ path, data }, { onSuccess: () => form.reset() });
  }

  function saveStaffProfile(event: FormEvent<HTMLFormElement>, membershipId: string) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const skills = String(data.get("skills") ?? "").split(",").map((skill) => skill.trim()).filter(Boolean);
    save.mutate({
      path: `profiles/${membershipId}`, method: "PATCH",
      data: { classification: data.get("classification"), skills, weeklyCapacityHours: Number(data.get("hours")) },
    });
  }

  const members = directory.data?.members ?? [];
  const canManage = directory.data?.canManage ?? false;
  return (
    <div className="flex flex-col gap-6 p-6">
      <PageHeader title="Team" description="Directory of staff and contractors with skills and capacity profiles." />
      {[directory, departments, teams].some(({ isPending }) => isPending) && <p role="status">Loading workforce records…</p>}
      {[directory, departments, teams].some(({ isError }) => isError) && <p role="alert">Some workforce records could not be loaded.</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Departments</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {departments.data?.departments.length === 0 && <p className="text-sm text-muted-foreground">No departments yet.</p>}
            <ul className="space-y-1">{departments.data?.departments.map((department) => <li key={department.id}>{department.name}</li>)}</ul>
            {canManage && <form className="space-y-2" onSubmit={(event) => submit(event, "departments")}>
              <Label htmlFor="department-name">Department name</Label>
              <Input id="department-name" name="name" required maxLength={140} />
              <Button disabled={save.isPending}>Create department</Button>
            </form>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Teams</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {teams.data?.teams.length === 0 && <p className="text-sm text-muted-foreground">No teams yet.</p>}
            {teams.data?.teams.map((team) => {
              const available = members.filter((member) => !team.members.some(({ membershipId }) => membershipId === member.id));
              return (
                <section key={team.id} className="space-y-2 border-b pb-3">
                  <h3 className="font-medium">{team.name}</h3>
                  {team.department && <p className="text-sm text-muted-foreground">{team.department.name}</p>}
                  {team.members.length > 0 ? <ul className="text-sm">{team.members.map(({ membershipId, membership: { user } }) =>
                    <li key={membershipId}>{user.name ?? user.email}</li>
                  )}</ul> : <p className="text-sm text-muted-foreground">No members assigned.</p>}
                  {canManage && available.length > 0 && <form className="flex flex-wrap items-center gap-2" onSubmit={(event) => submit(event, `teams/${team.id}/members`)}>
                    <select aria-label={`Member for ${team.name}`} name="membershipId" required defaultValue="" className="rounded-md border bg-background px-2 py-1">
                      <option value="" disabled>Select member</option>
                      {available.map(({ id, user }) => <option key={id} value={id}>{user.name ?? user.email}</option>)}
                    </select>
                    <Button disabled={save.isPending} size="sm">Assign member</Button>
                  </form>}
                </section>
              );
            })}
            {canManage && <form className="space-y-2" onSubmit={(event) => submit(event, "teams")}>
              <Label htmlFor="team-name">Team name</Label>
              <Input id="team-name" name="name" required maxLength={140} />
              <Label htmlFor="team-department">Department</Label>
              <select id="team-department" name="departmentId" className="block w-full rounded-md border bg-background px-2 py-1">
                <option value="">No department</option>
                {departments.data?.departments.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </select>
              <Button disabled={save.isPending}>Create team</Button>
            </form>}
          </CardContent>
        </Card>
      </div>
      <div className="grid gap-3">
        {directory.data?.members.length === 0 && <p className="text-sm text-muted-foreground">No active staff members.</p>}
        {members.map((member) => (
          <Card key={member.id}>
            <CardHeader>
              <CardTitle>{member.user.name ?? member.user.email}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-muted-foreground">
              <p>{member.role} • {member.membershipProfile?.classification ?? "Not profiled"}</p>
              {member.membershipProfile && <p>{member.membershipProfile.weeklyCapacityHours} hours/week{member.membershipProfile.skills.length > 0 && ` · ${member.membershipProfile.skills.join(", ")}`}</p>}
              {canManage && <details>
                <summary className="cursor-pointer">Edit staff profile</summary>
                <form onSubmit={(event) => saveStaffProfile(event, member.id)} className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor={`classification-${member.id}`}>Classification</Label>
                    <select id={`classification-${member.id}`} name="classification" defaultValue={member.membershipProfile?.classification ?? "EMPLOYEE"} className="block w-full rounded-md border bg-background px-2 py-1">
                      <option value="EMPLOYEE">Employee</option><option value="CONTRACTOR">Contractor</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`hours-${member.id}`}>Weekly capacity (hours)</Label>
                    <Input id={`hours-${member.id}`} name="hours" type="number" min={1} max={168} required defaultValue={member.membershipProfile?.weeklyCapacityHours ?? 40} />
                  </div>
                  <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor={`skills-${member.id}`}>Skills (comma separated)</Label>
                    <Input id={`skills-${member.id}`} name="skills" maxLength={4050} defaultValue={member.membershipProfile?.skills.join(", ") ?? ""} />
                  </div>
                  <div><Button disabled={save.isPending}>Save staff profile</Button></div>
                </form>
              </details>}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
