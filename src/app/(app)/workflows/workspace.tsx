"use client";

import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";

type Workflow = { id: string; name: string; triggerEvent: string; status: "ACTIVE" | "DISABLED"; version: number };

async function request<T>(path: string, method = "GET", data?: object): Promise<T> {
  const response = await fetch("/api/v1/workflows" + path, {
    method,
    headers: data ? { "Content-Type": "application/json" } : undefined,
    body: data ? JSON.stringify(data) : undefined,
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.issues?.join(", ") || result.error || "The workflow request failed.");
  return result;
}

export function WorkflowsWorkspace({ organisationId, canView, canManage }: {
  organisationId: string; canView: boolean; canManage: boolean;
}) {
  const [editor, setEditor] = useState<Workflow | "new" | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const records = useQuery({
    queryKey: ["workflow-definitions", organisationId],
    queryFn: () => request<{ items: Workflow[] }>("?pageSize=100"),
    enabled: canView,
  });
  const executions = useQuery({
    queryKey: ["workflow-executions", organisationId],
    queryFn: () => request<{ executions: { id: string; status: string; createdAt: string }[] }>("/executions"),
    enabled: canView,
  });

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor) return;
    setBusy(true);
    setError("");
    const fields = new FormData(event.currentTarget);
    const data = { name: fields.get("name"), triggerEvent: fields.get("trigger"), status: fields.get("status") };
    try {
      if (editor === "new") {
        const title = fields.get("taskTitle");
        await request("", "POST", { ...data, actions: [{ type: "create_task", params: { title } }] });
      } else {
        await request("/" + editor.id, "PATCH", data);
      }
      await records.refetch();
      setEditor(null);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Workflow could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="flex min-w-0 flex-col gap-5 p-4 sm:p-6">
    <PageHeader title="Workflows" description="Configure event-driven automation with auditable execution history."
      actions={canView && canManage && <Button onClick={() => { setError(""); setEditor("new"); }}>New workflow</Button>} />
    {!canView ? <p role="status">You do not have permission to view workflows.</p> : <>
      {editor && <Card>
        <CardHeader><CardTitle>{editor === "new" ? "New task workflow" : "Edit workflow"}</CardTitle></CardHeader>
        <CardContent>
          <form key={editor === "new" ? "new" : editor.id} onSubmit={(event) => void save(event)} className="grid gap-3 sm:grid-cols-2">
            <label>Workflow name<Input name="name" required maxLength={160} defaultValue={editor === "new" ? "" : editor.name} /></label>
            <label>Trigger event<Input name="trigger" required maxLength={120} defaultValue={editor === "new" ? "" : editor.triggerEvent} /></label>
            {editor === "new" && <label>Task title<Input name="taskTitle" required maxLength={200} /></label>}
            <label>Status<select className="block min-h-9 w-full rounded-md border border-input bg-background px-2" name="status" defaultValue={editor === "new" ? "DISABLED" : editor.status}>
              <option value="DISABLED">Disabled</option><option value="ACTIVE">Active</option>
            </select></label>
            {error && <p role="alert" className="sm:col-span-2">{error}</p>}
            <div className="flex gap-2 sm:col-span-2">
              <Button disabled={busy}>Save workflow</Button><Button type="button" variant="outline" disabled={busy} onClick={() => setEditor(null)}>Cancel</Button>
            </div>
          </form>
        </CardContent>
      </Card>}
      <Card>
        <CardHeader><CardTitle>Workflow definitions</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {records.isPending && <p role="status">Loading workflows…</p>}
          {records.isError && <div role="alert">Could not load workflows. <Button variant="outline" onClick={() => void records.refetch()}>Retry</Button></div>}
          {records.data?.items.length === 0 && <p>No workflows yet.</p>}
          <ul>{records.data?.items.map((flow) => <li key={flow.id} className="flex flex-wrap items-center justify-between gap-2 border-b p-3 last:border-b-0">
            <div className="min-w-0 break-words"><p className="font-medium">{flow.name}</p><p className="text-sm text-muted-foreground">{flow.triggerEvent} · {flow.status.toLowerCase()} · Version {flow.version}</p></div>
            {canManage && <Button variant="outline" aria-label={"Edit " + flow.name} onClick={() => { setError(""); setEditor(flow); }}>Edit</Button>}
          </li>)}</ul>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Recent executions</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm text-muted-foreground">
          {executions.isPending && <p role="status">Loading executions…</p>}
          {executions.isError && <div role="alert">Could not load executions. <Button variant="outline" onClick={() => void executions.refetch()}>Retry</Button></div>}
          {executions.data?.executions.length === 0 && <p>No workflow executions yet.</p>}
          {executions.data?.executions.slice(0, 10).map((execution) =>
            <p key={execution.id}>{execution.status} · {new Date(execution.createdAt).toLocaleString()}</p>)}
        </CardContent>
      </Card>
    </>}
  </div>;
}
