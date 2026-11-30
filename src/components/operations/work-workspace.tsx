"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";

export type WorkKind = "projects" | "tasks";
type Option = { id: string; name: string };
type Staff = { membershipId: string; membership: { user: { name: string | null; email: string } } };
type TaskLink = { id: string; title: string; status: string };
type Row = {
  id: string; name?: string; title?: string; description?: string; status: string; priority: string;
  startDate?: string; dueDate?: string; projectId?: string; clientId?: string; projectManagerId?: string;
  progressPercent?: number; budgetMinor?: number; currency?: string; archivedAt?: string;
  project?: Option & { client?: Option }; client?: Option;
  projectManager?: Staff["membership"]; members?: Staff[]; assignees?: Staff[];
  milestones?: { id: string; title: string; status: string; dueDate?: string }[];
  tasks?: TaskLink[]; subtasks?: TaskLink[];
  timeEntries?: { id: string; workDate: string; minutes: number }[];
  checklistItems?: { id: string; label: string; isDone: boolean }[];
  comments?: { id: string; body: string }[];
  attachments?: { id: string; label: string; url: string }[];
  isRecurring?: boolean; recurrenceRule?: string;
};
type Props = {
  kind: WorkKind; id?: string; organisationId: string; canView: boolean;
  canManage: boolean; canManageTasks: boolean; members: Option[]; options: Option[];
};

const projectStatuses = ["DRAFT", "ACTIVE", "ON_HOLD", "COMPLETED"];
const taskStatuses = ["TODO", "IN_PROGRESS", "BLOCKED", "APPROVAL_PENDING", "DONE", "REOPENED"];
const priorities = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
const selectClass = "min-h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm";
const human = (value: string) => value.replaceAll("_", " ").toLowerCase().replace(/^./, (char) => char.toUpperCase());

async function request<T>(url: string, method = "GET", data?: object): Promise<T> {
  const response = await fetch(url, {
    cache: "no-store", method, headers: data ? { "Content-Type": "application/json" } : undefined,
    body: data ? JSON.stringify(data) : undefined,
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.issues?.join(", ") || result.error || "The request could not be completed.");
  return result;
}

function Select({ name, label, values, initial, placeholder }: { name: string; label: string; values: string[]; initial?: string; placeholder?: string }) {
  return <select name={name} aria-label={label} className={selectClass} defaultValue={initial ?? ""}>
    {placeholder && <option value="">{placeholder}</option>}
    {values.map((value) => <option key={value} value={value}>{human(value)}</option>)}
  </select>;
}

function Choices({ name, label, options, initial, placeholder }: { name: string; label: string; options: Option[]; initial?: string; placeholder: string }) {
  return <select name={name} aria-label={label} className={selectClass} defaultValue={initial ?? ""}>
    <option value="">{placeholder}</option>
    {initial && !options.some((option) => option.id === initial) && <option value={initial}>Current selection</option>}
    {options.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
  </select>;
}

function WorkEditor({ project, row, members, options, busy, onSave, onCancel }: {
  project: boolean; row?: Row; members: Option[]; options: Option[]; busy: boolean;
  onSave: (data: object) => void; onCancel: () => void;
}) {
  const assigned = row?.[project ? "members" : "assignees"] ?? [];
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const data: Record<string, unknown> = Object.fromEntries(form);
    delete data.staff;
    for (const key of ["clientId", "projectManagerId", "projectId", "startDate", "dueDate", "budgetMinor"]) {
      if (!data[key]) {
        if (row && form.has(key)) data[key] = null;
        else delete data[key];
      }
    }
    if (data.budgetMinor) data.budgetMinor = Number(data.budgetMinor);
    if (!project && !data.recurrenceRule) data.recurrenceRule = null;
    data[project ? "memberIds" : "assigneeIds"] = form.getAll("staff");
    onSave(data);
  }

  return <Card>
    <CardHeader><CardTitle>{row ? "Edit" : "New"} {project ? "project" : "task"}</CardTitle></CardHeader>
    <CardContent>
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={submit}>
        <label>{project ? "Project name" : "Task title"}<Input name={project ? "name" : "title"} required maxLength={200} defaultValue={row?.name ?? row?.title} /></label>
        <label>Status<Select name="status" label="Status" values={project ? projectStatuses : taskStatuses} initial={row?.status ?? (project ? "DRAFT" : "TODO")} /></label>
        <label>Priority<Select name="priority" label="Priority" values={priorities} initial={row?.priority ?? "MEDIUM"} /></label>
        <label>{project ? "Client" : "Project"}<Choices name={project ? "clientId" : "projectId"} label={project ? "Client" : "Project"} options={options} initial={project ? row?.clientId : row?.projectId} placeholder={project ? "No client" : "Standalone task"} /></label>
        {project && <label>Project manager<Choices name="projectManagerId" label="Project manager" options={members} initial={row?.projectManagerId} placeholder="Unassigned" /></label>}
        <label>Start date<Input name="startDate" type="date" defaultValue={row?.startDate?.slice(0, 10)} /></label>
        <label>{project ? "End date" : "Due date"}<Input name="dueDate" type="date" defaultValue={row?.dueDate?.slice(0, 10)} /></label>
        {!project && <label>Repeat on completion<Select name="recurrenceRule" label="Repeat on completion" values={["DAILY", "WEEKLY"]}
          initial={row?.isRecurring ? row.recurrenceRule : undefined} placeholder="Does not repeat" /></label>}
        {project && <>
          <label>Budget (minor units)<Input name="budgetMinor" type="number" min={0} max={2147483647} defaultValue={row?.budgetMinor ?? undefined} /></label>
          <label>Budget currency<Input name="currency" required minLength={3} maxLength={3} defaultValue={row?.currency ?? "GBP"} /></label>
        </>}
        <label className="sm:col-span-2">Description<textarea name="description" className={selectClass} rows={3} maxLength={8000} defaultValue={row?.description ?? ""} /></label>
        <fieldset className="flex flex-wrap gap-3 sm:col-span-2">
          <legend className="mb-2">{project ? "Team members" : "Assignees"}</legend>
          {[...members, ...assigned.filter((staff) => !members.some((member) => member.id === staff.membershipId))
            .map(({ membershipId, membership }) => ({ id: membershipId, name: membership.user.name || membership.user.email }))].map((member) =>
            <label key={member.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="staff" value={member.id} defaultChecked={assigned.some((staff) => staff.membershipId === member.id)} />{member.name}
            </label>)}
        </fieldset>
        <div className="flex gap-2 sm:col-span-2">
          <Button disabled={busy}>Save {project ? "project" : "task"}</Button>
          <Button variant="outline" type="button" onClick={onCancel}>Cancel</Button>
        </div>
      </form>
    </CardContent>
  </Card>;
}

function DetailSection({ title, children }: { title: string; children: React.ReactNode }) {
  return <Card><CardHeader><CardTitle><h2>{title}</h2></CardTitle></CardHeader><CardContent className="space-y-3">{children}</CardContent></Card>;
}

export function WorkWorkspace({ kind, id, organisationId, canView, canManage, canManageTasks, members, options }: Props) {
  const project = kind === "projects";
  const title = project ? "Projects" : "Tasks";
  const noun = project ? "project" : "task";
  const statuses = project ? projectStatuses : taskStatuses;
  const endpoint = "/api/v1/" + kind;
  const detailUrl = endpoint + "/" + id;
  const router = useRouter();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [mine, setMine] = useState(false);
  const [alternate, setAlternate] = useState(false);
  const key = ["work-management", organisationId];
  const query = new URLSearchParams({ ...filters, page: String(page), pageSize: "30" });
  if (mine) query.set("assignedToMe", "true");

  const records = useQuery({
    queryKey: [...key, kind, query.toString()],
    queryFn: () => request<{ items: Row[]; total: number; totalPages: number; countsByStatus: Record<string, number> }>(endpoint + "?" + query),
    enabled: canView && !id,
  });
  const detail = useQuery({
    queryKey: [...key, kind, id],
    queryFn: () => request<Row>(detailUrl),
    enabled: canView && Boolean(id),
    retry: false,
  });
  const row = detail.data;
  const rows = records.data?.items ?? [];
  const counts = records.data?.countsByStatus;
  const finished = project ? "COMPLETED" : "DONE";
  const hasFilters = Object.keys(filters).length > 0 || mine;

  async function mutate(url: string, method: string, data?: object, after?: () => void) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await request(url, method, data);
      after?.();
      await queryClient.invalidateQueries({ queryKey: key });
      setNotice("Changes saved.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Changes could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  function action(event: FormEvent<HTMLFormElement>, url: string, payload: (form: FormData) => object) {
    event.preventDefault();
    const form = event.currentTarget;
    void mutate(url, "POST", payload(new FormData(form)), () => form.reset());
  }

  function renderRecord(record: Row) {
    const content = <>
      <Link className="min-w-0 break-words font-semibold hover:underline" href={"/" + kind + "/" + record.id}>{record.name ?? record.title}</Link>
      <div className="flex flex-wrap gap-2"><Badge variant="secondary">{human(record.status)}</Badge><Badge variant="outline">{human(record.priority)}</Badge></div>
      <span className="text-sm text-muted-foreground">{project ? record.client?.name ?? "No client" : record.project?.name ?? "Standalone task"}</span>
      <span className="text-sm text-muted-foreground">{record.dueDate?.slice(0, 10) ?? "No due date"}</span>
      {project && <label className="grid text-sm">{record.progressPercent ?? 0}% complete<progress className="w-full" value={record.progressPercent ?? 0} max={100} /></label>}
    </>;
    return <li key={record.id} className={alternate ? "grid min-w-0 gap-2 rounded-md border p-4" : "grid min-w-0 gap-2 border-b p-3 last:border-b-0 sm:grid-cols-2 xl:grid-cols-5 xl:items-center"}>{content}</li>;
  }

  return <div className="flex min-w-0 flex-col gap-5 p-4 sm:p-6">
    <PageHeader title={row?.name ?? row?.title ?? title}
      description={id ? undefined : project ? "Track project delivery, milestones and progress." : "Manage tasks, assignees and due dates."}
      actions={canManage && !id && <Button onClick={() => setEditing(true)}>New {project ? "Project" : "Task"}</Button>} />
    {id && <Link className="text-sm underline" href={"/" + kind}>Back to {title.toLowerCase()}</Link>}
    {!canView && <p role="status">You do not have permission to view {title.toLowerCase()}.</p>}
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {canView && editing && <WorkEditor key={row?.id ?? "new"} {...{ project, row, members, options, busy }}
      onCancel={() => setEditing(false)} onSave={(data) => void mutate(id ? detailUrl : endpoint, id ? "PATCH" : "POST", data, () => setEditing(false))} />}
    {canView && !id && <>
      <section aria-label={title + " summary"} className="grid grid-cols-3 gap-2 sm:gap-3">
        {[
          ["Matching " + title.toLowerCase(), records.data?.total],
          ["In progress", counts?.[project ? "ACTIVE" : "IN_PROGRESS"] ?? (counts && 0)],
          ["Completed", counts?.[finished] ?? (counts && 0)],
        ].map(([label, value]) => <Card key={label} className="py-0"><CardContent className="p-3 sm:p-4">
          <p className="text-sm text-muted-foreground">{label}</p><p className="text-2xl font-semibold">{value ?? "—"}</p>
        </CardContent></Card>)}
      </section>
      <DetailSection title={project ? "Project records" : "Task records"}>
        <form className="grid items-end gap-2 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setPage(1);
          setFilters(Object.fromEntries([...data].map(([key, value]) => [key, String(value).trim()]).filter(([, value]) => value)));
        }}>
          <label>Search {title.toLowerCase()}<Input name="search" type="search" /></label>
          <label>Status filter<Select name="status" label="Status filter" values={statuses} placeholder="Any status" /></label>
          <label>Priority filter<Select name="priority" label="Priority filter" values={priorities} placeholder="Any priority" /></label>
          <Button variant="outline">Apply filters</Button>
        </form>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" aria-pressed={!alternate} onClick={() => setAlternate(false)}>List view</Button>
          <Button variant="outline" aria-pressed={alternate} onClick={() => setAlternate(true)}>{project ? "Grid view" : "Kanban view"}</Button>
          {!project && <>
            <Button variant="outline" aria-pressed={!mine} onClick={() => { setMine(false); setPage(1); }}>All tasks</Button>
            <Button variant="outline" aria-pressed={mine} onClick={() => { setMine(true); setPage(1); }}>My tasks</Button>
          </>}
        </div>
        {records.isPending && <p role="status">Loading {title.toLowerCase()}…</p>}
        {records.isError && <div role="alert">Could not load {title.toLowerCase()}. <Button variant="outline" onClick={() => void records.refetch()}>Retry</Button></div>}
        {records.isSuccess && rows.length === 0 && <p>{hasFilters ? "No " + title.toLowerCase() + " match these filters." : "No " + title.toLowerCase() + " yet."}</p>}
        {alternate && !project && rows.length > 0
          ? <div aria-label="Task board" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{statuses.map((status) => <section key={status} className="min-w-0 rounded-md bg-muted/50 p-3">
            <h3 className="mb-2 font-medium">{human(status)}</h3>
            <ul className="grid gap-2">{rows.filter((item) => item.status === status).map(renderRecord)}</ul>
          </section>)}</div>
          : <ul className={alternate ? "grid gap-3 sm:grid-cols-2 xl:grid-cols-3" : ""}>{rows.map(renderRecord)}</ul>}
        {(records.data?.totalPages ?? 0) > 1 && <div className="flex items-center gap-2">
          <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
          <span>Page {page} of {records.data?.totalPages}</span>
          <Button variant="outline" disabled={page === records.data?.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
        </div>}
      </DetailSection>
    </>}
    {canView && id && detail.isPending && <p role="status">Loading {noun}…</p>}
    {canView && id && detail.isError && <div role="alert">Could not load this {noun}. <Button variant="outline" onClick={() => void detail.refetch()}>Retry</Button></div>}
    {row && <>
      <DetailSection title={project ? "Project overview" : "Task overview"}>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary">{human(row.status)}</Badge><Badge variant="outline">{human(row.priority)}</Badge>
          {(row.dueDate || row.startDate) && <span>{row.startDate?.slice(0, 10) ?? "Undated start"} to {row.dueDate?.slice(0, 10) ?? "Undated end"}</span>}
        </div>
        {row.description && <p className="whitespace-pre-wrap break-words">{row.description}</p>}
        {(row.client ?? row.project?.client) && <p>Client · {(row.client ?? row.project?.client)?.name}</p>}
        {row.project && <Link className="underline" href={"/projects/" + row.project.id}>{row.project.name}</Link>}
        {row.projectManager && <p>Project manager · {row.projectManager.user.name || row.projectManager.user.email}</p>}
        <p>{project ? "Team members" : "Assignees"} · {(row.members ?? row.assignees ?? []).map(({ membership }) => membership.user.name || membership.user.email).join(", ") || "Unassigned"}</p>
        {project && <label className="grid max-w-md gap-1">{row.progressPercent ?? 0}% complete<progress className="w-full" value={row.progressPercent ?? 0} max={100} /></label>}
        {row.budgetMinor != null && <p>Budget · {row.currency} {(row.budgetMinor / 100).toFixed(2)}</p>}
        {row.isRecurring && row.recurrenceRule && <p>Repeats on completion · {human(row.recurrenceRule)}</p>}
        {canManage && !row.archivedAt && <div className="flex flex-wrap gap-2">
          <Button onClick={() => setEditing(true)}>Edit {noun}</Button>
          {project && <Button variant="outline" disabled={busy} onClick={() => {
            if (window.confirm("Archive this project?")) void mutate(detailUrl, "DELETE", undefined, () => router.push("/projects"));
          }}>Archive project</Button>}
          {!project && row.status !== "DONE" && <Button variant="outline" disabled={busy} onClick={() => void mutate(detailUrl, "PATCH", { status: "DONE" })}>Complete task</Button>}
        </div>}
      </DetailSection>
      {project && <DetailSection title="Milestones">
        {row.milestones?.length === 0 && <p>No milestones yet.</p>}
        {row.milestones?.map((item) => <p key={item.id}>{item.title} · {human(item.status)} {item.dueDate?.slice(0, 10)}</p>)}
        {canManage && !row.archivedAt && <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => action(event, detailUrl, (form) => ({
          title: form.get("title"), dueDate: form.get("dueDate") || undefined,
        }))}>
          <label>Milestone title<Input name="title" required maxLength={200} /></label>
          <label>Milestone due date<Input name="dueDate" type="date" /></label>
          <Button disabled={busy}>Add milestone</Button>
        </form>}
      </DetailSection>}
      <DetailSection title={project ? "Project tasks" : "Subtasks"}>
        {(row.tasks ?? row.subtasks)?.length === 0 && <p>{project ? "No project tasks yet." : "No subtasks yet."}</p>}
        {(row.tasks ?? row.subtasks)?.map((task) => <p key={task.id}><Link className="underline" href={"/tasks/" + task.id}>{task.title}</Link> · {human(task.status)}</p>)}
        {canManageTasks && !row.archivedAt && <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => action(event, "/api/v1/tasks", (form) => ({
          title: form.get("title"), ...(project ? { projectId: row.id } : { parentTaskId: row.id }),
        }))}>
          <label>{project ? "Project task title" : "Subtask title"}<Input name="title" required maxLength={200} /></label>
          <Button disabled={busy}>{project ? "Add project task" : "Add subtask"}</Button>
        </form>}
      </DetailSection>
      {!project && <>
        <DetailSection title="Checklist">
          {row.checklistItems?.length === 0 && <p>No checklist items yet.</p>}
          {row.checklistItems?.map((item) => <label key={item.id} className="flex items-center gap-2">
            <input type="checkbox" checked={item.isDone} disabled={!canManage || busy} onChange={(event) => void mutate(detailUrl, "POST", {
              action: "toggle", id: item.id, isDone: event.target.checked,
            })} />{item.label}
          </label>)}
          {canManage && <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => action(event, detailUrl, (form) => ({ action: "checklist", label: form.get("label") }))}>
            <label>Checklist item<Input name="label" required maxLength={200} /></label><Button disabled={busy}>Add item</Button>
          </form>}
        </DetailSection>
        <DetailSection title="Comments">
          {row.comments?.length === 0 && <p>No comments yet.</p>}
          {row.comments?.map((comment) => <p className="whitespace-pre-wrap break-words" key={comment.id}>{comment.body}</p>)}
          {canManage && <form className="space-y-2" onSubmit={(event) => action(event, detailUrl, (form) => ({ action: "comment", body: form.get("comment") }))}>
            <label>Comment<textarea className={selectClass} name="comment" required maxLength={4000} /></label><Button disabled={busy}>Add comment</Button>
          </form>}
        </DetailSection>
      </>}
      <DetailSection title={project ? "Project documents" : "Attachments"}>
        {row.attachments?.length === 0 && <p>No {project ? "documents" : "attachments"} linked yet.</p>}
        {row.attachments?.map((attachment) => <p key={attachment.id} className="break-words">
          <a className="underline" href={attachment.url} target="_blank" rel="noreferrer">{attachment.label}</a>
        </p>)}
        {canManage && !row.archivedAt && <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => action(event, "/api/v1/work-attachments", (form) => ({
          kind, id: row.id, label: form.get("label"), url: form.get("url"),
        }))}>
          <label>Link name<Input name="label" required maxLength={200} /></label>
          <label>HTTPS URL<Input name="url" type="url" required maxLength={2048} /></label>
          <Button disabled={busy}>Add {project ? "document" : "attachment"} link</Button>
        </form>}
      </DetailSection>
      <DetailSection title="My time entries">
        {row.timeEntries?.length === 0 && <p>No time logged yet.</p>}
        {row.timeEntries?.map((entry) => <p key={entry.id}>{entry.workDate.slice(0, 10)} · {entry.minutes} minutes</p>)}
        {canManageTasks && !row.archivedAt && <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => action(event, "/api/v1/time-entries", (form) => ({
          workDate: form.get("workDate"), minutes: Number(form.get("minutes")), ...(project ? { projectId: row.id } : { taskId: row.id }),
        }))}>
          <label>Work date<Input name="workDate" type="date" required /></label>
          <label>Minutes<Input name="minutes" type="number" min={1} max={1440} required /></label>
          <Button disabled={busy}>Log time</Button>
        </form>}
      </DetailSection>
    </>}
  </div>;
}
