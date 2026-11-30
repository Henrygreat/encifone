"use client";

import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/page-header";

type Row = { id: string } & Record<string, unknown>;
type Option = { id: string; name: string };
type Field = [string, string, string, (boolean | string[])?];
type Props = {
  organisationId: string;
  endpoint: string;
  title: string;
  description: string;
  noun: string;
  canView: boolean;
  canManage: boolean;
  statuses: string[];
  columns: string[];
  fields: Field[];
};

const control = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm";
const label = (value: string) => value.toLowerCase().replaceAll("_", " ");

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: "no-store", ...init });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) throw new Error("You do not have permission for this operation.");
    const body = await response.json().catch(() => null);
    if (Array.isArray(body?.issues) && body.issues.every((issue: unknown) => typeof issue === "string")) {
      throw new Error(body.issues.join(". "));
    }
    throw new Error("The operation failed. Check your input and try again.");
  }
  return response.json();
}

function display(row: Row, path: string) {
  const [key, child] = path.split(".");
  const value = row[key];
  return String(child && value && typeof value === "object" ? (value as Record<string, unknown>)[child] ?? "" : value ?? "");
}

export function OperationsWorkspace(props: Props) {
  const { organisationId, endpoint, title, description, noun, canView, canManage, statuses, columns, fields } = props;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState<Row | "new" | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [categoryEditor, setCategoryEditor] = useState(false);
  const [selected, setSelected] = useState<Row | null>(null);
  const query = new URLSearchParams({ page: String(page) });
  if (search) query.set("search", search);
  if (status) query.set("status", status);
  const records = useQuery({
    queryKey: ["operations", organisationId, endpoint, search, status, page],
    queryFn: () => request<{ items: Row[]; total: number; totalPages: number }>(endpoint + "?" + query),
    enabled: canView,
  });
  const clients = useQuery({
    queryKey: ["operations-clients", organisationId],
    queryFn: () => request<{ items: Option[]; totalPages: number }>("/api/v1/clients?pageSize=100"),
    enabled: canView && canManage && editor !== null && fields.some(([, , kind]) => kind === "clients"),
  });
  const categories = useQuery({
    queryKey: ["operations-knowledge-categories", organisationId],
    queryFn: () => request<{ categories: Option[] }>("/api/v1/knowledge/categories"),
    enabled: canView && fields.some(([, , kind]) => kind === "categories"),
  });
  const hasDiscussion = noun === "request" || noun === "ticket";
  const hasHistory = noun === "article" || hasDiscussion;
  const details = useQuery({
    queryKey: ["operations-detail", organisationId, endpoint, selected?.id],
    queryFn: () => request<{
      versions?: { id: string; versionNumber: number; createdAt: string; title: string }[];
      comments?: { id: string; body: string; isInternal: boolean; createdAt: string }[];
    }>(endpoint + "/" + selected?.id),
    enabled: canView && hasHistory && selected !== null,
  });
  const current = editor === "new" ? null : editor;

  async function addComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setError("");
    setSaving(true);
    try {
      await request(endpoint + "/" + selected.id + "/comments", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: data.get("comment"), isInternal: data.has("isInternal") }),
      });
      form.reset();
      await details.refetch();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not add comment.");
    } finally {
      setSaving(false);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload: Record<string, unknown> = {};
    const formFields: Field[] = categoryEditor
      ? [["name", "Name", "required"], ["description", "Description", "textarea"]]
      : [...fields, ["status", "Status", "select", statuses]];
    for (const [name, , kind] of formFields) {
      const value = String(form.get(name) ?? "").trim();
      if (kind === "checkbox") payload[name] = form.has(name);
      else if (kind === "tags") payload[name] = value.split(",").map((tag) => tag.trim()).filter(Boolean);
      else if (value) payload[name] = kind === "datetime-local" ? new Date(value).toISOString() : kind === "number" ? Number(value) : value;
      else if (current && ["text", "textarea"].includes(kind)) payload[name] = "";
    }
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await request(categoryEditor ? "/api/v1/knowledge/categories" : current ? endpoint + "/" + current.id : endpoint, {
        method: current && !categoryEditor ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (categoryEditor) await categories.refetch();
      else await records.refetch();
      setNotice(categoryEditor ? "Category created." : current ? "Changes saved." : "Record created.");
      setSelected(null);
      setEditor(null);
      setCategoryEditor(false);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Unable to save.");
    } finally {
      setSaving(false);
    }
  }

  function open(row: Row | "new") {
    setSelected(null);
    setCategoryEditor(false);
    setEditor(row);
    setError("");
    setNotice("");
  }

  function renderField([name, caption, kind, options]: Field) {
    const value = current?.[name];
    const initial = value == null ? "" : String(value);
    const selectedOptions = kind === "clients" ? clients.data?.items : categories.data?.categories;
    const required = kind === "required" || options === true;
    return (
      <label key={name} className={kind === "textarea" ? "grid gap-1 sm:col-span-2" : "grid gap-1"}>
        <span className="text-sm font-medium">{caption}</span>
        {kind === "checkbox" ? <input name={name} type="checkbox" defaultChecked={Boolean(value)} className="size-4" />
          : kind === "textarea" ? <textarea name={name} className={control} rows={6} defaultValue={initial} required={required} />
          : kind === "select" ? <select name={name} className={control} defaultValue={initial || (Array.isArray(options) ? options[0] : "")}>
            {Array.isArray(options) && options.map((option) => <option key={option} value={option}>{label(option)}</option>)}
          </select>
          : kind === "clients" || kind === "categories" ? <select name={name} className={control} defaultValue={initial} required={required}>
            <option value="">{initial ? "Keep current selection" : "Select a " + (kind === "clients" ? "client" : "category")}</option>
            {initial && !selectedOptions?.some((option) => option.id === initial) && <option value={initial}>Current selection</option>}
            {selectedOptions?.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
          </select>
          : <Input name={name} type={["date", "datetime-local", "number"].includes(kind) ? kind : "text"} min={kind === "number" ? 0 : undefined} required={required}
            defaultValue={kind === "date" ? initial.slice(0, 10) : kind === "datetime-local" && initial
              ? new Date(new Date(initial).getTime() - new Date(initial).getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : initial} />}
      </label>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-5 p-4 sm:p-6">
      <PageHeader title={title} description={description} actions={canView && canManage && <>
        <Button onClick={() => open("new")}>Create {noun}</Button>
        {categories.isEnabled && <Button variant="outline" onClick={() => { setEditor(null); setSelected(null); setError(""); setCategoryEditor(true); }}>Create category</Button>}
      </>} />
      {!canView ? <p role="status">You do not have permission to view this module.</p> : <>
        {notice && <p role="status">{notice}</p>}
        {(editor || categoryEditor) && <Card>
          <CardHeader><CardTitle>{categoryEditor ? "New category" : current ? "Edit " + noun : "New " + noun}</CardTitle></CardHeader>
          <CardContent>
            <form key={categoryEditor ? "category" : current?.id ?? "new"} onSubmit={save} className="grid gap-4 sm:grid-cols-2">
              {categoryEditor ? <>
                {renderField(["name", "Name", "required"])}
                {renderField(["description", "Description", "textarea"])}
              </> : <>
                {fields.map(renderField)}
                {renderField(["status", "Status", "select", statuses])}
                {clients.isEnabled && clients.isError && <p role="alert">Client choices could not be loaded.</p>}
                {clients.isEnabled && clients.data?.items.length === 0 && <p>Create a client in CRM before linking this record.</p>}
                {clients.isEnabled && (clients.data?.totalPages ?? 0) > 1 && <p>The selector displays the first 100 clients.</p>}
                {categories.isEnabled && categories.isError && <p role="alert">Category choices could not be loaded.</p>}
              </>}
              {error && <p role="alert" className="sm:col-span-2">{error}</p>}
              <div className="flex gap-2 sm:col-span-2">
                <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
                <Button type="button" variant="outline" disabled={saving} onClick={() => { setEditor(null); setCategoryEditor(false); }}>Cancel</Button>
              </div>
            </form>
          </CardContent>
        </Card>}
        {selected && <Card>
          <CardHeader><CardTitle>{display(selected, columns[0])}</CardTitle></CardHeader>
          <CardContent className="space-y-3 break-words">
            <dl className="grid gap-3 sm:grid-cols-2">
              {fields.map(([name, caption, kind]) => {
                const value = display(selected, kind === "clients" ? "client.name" : kind === "categories" ? "category.name" : name);
                return value && <div key={name} className={kind === "textarea" ? "sm:col-span-2" : undefined}>
                  <dt className="font-medium">{caption}</dt>
                  <dd className="whitespace-pre-wrap text-muted-foreground">{kind === "checkbox" ? (value === "true" ? "Yes" : "No") : value}</dd>
                </div>;
              })}
            </dl>
            {hasHistory && <section className="space-y-3 border-t pt-3">
              <h3 className="font-medium">{noun === "article" ? "Recent versions" : "Discussion"}</h3>
              {details.isPending && <p role="status">Loading history…</p>}
              {details.isError && <p role="alert">History could not be loaded.</p>}
              {details.data?.versions?.map((version) => <p key={version.id} className="text-sm">
                Version {version.versionNumber} · {version.title} · {version.createdAt.slice(0, 10)}
              </p>)}
              {details.data?.comments?.length === 0 && <p className="text-sm text-muted-foreground">No comments yet.</p>}
              {details.data?.comments?.map((comment) => <div key={comment.id} className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">{comment.isInternal ? "Internal note" : "Client-visible comment"} · {comment.createdAt.slice(0, 10)}</p>
                <p className="whitespace-pre-wrap">{comment.body}</p>
              </div>)}
              {hasDiscussion && canManage && <form onSubmit={addComment} className="space-y-2">
                <label className="grid gap-1 text-sm">Comment<textarea name="comment" required maxLength={4000} rows={3} className={control} /></label>
                <label className="flex items-center gap-2 text-sm"><input name="isInternal" type="checkbox" defaultChecked /> Internal note</label>
                <Button disabled={saving}>Add comment</Button>
              </form>}
              {error && <p role="alert">{error}</p>}
            </section>}
            <Button variant="outline" onClick={() => setSelected(null)}>Close details</Button>
          </CardContent>
        </Card>}
        <Card>
          <CardHeader><CardTitle>{title} records</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              setPage(1);
              setSearch(String(data.get("search") ?? "").trim());
              setStatus(String(data.get("status") ?? ""));
            }}>
              <label className="grid gap-1 text-sm">Search<Input name="search" /></label>
              <label className="grid gap-1 text-sm">Status<select name="status" className={control}>
                <option value="">All statuses</option>
                {statuses.map((value) => <option key={value} value={value}>{label(value)}</option>)}
              </select></label>
              <Button type="submit" variant="outline">Apply filters</Button>
            </form>
            {records.isPending ? <p role="status">Loading records…</p> : records.isError ? <div className="flex flex-wrap items-center gap-2">
              <p role="alert">{records.error.message}</p><Button variant="outline" onClick={() => void records.refetch()}>Retry</Button>
            </div> : <>
              <p className="text-sm text-muted-foreground">{records.data.total} matching records</p>
              {records.data.items.length === 0 ? <div className="space-y-3">
                <p>{search || status ? "No records match these filters." : "No records yet."}</p>
                {!search && !status && canManage && !editor && <Button variant="outline" onClick={() => open("new")}>Create your first {noun}</Button>}
              </div> : <ul className="divide-y rounded-md border">
                {records.data.items.map((row) => <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                  <div className="min-w-0 break-words">
                    <p className="font-medium">{display(row, columns[0])}</p>
                    <p className="text-sm text-muted-foreground">{[...columns.slice(1).map((column) => display(row, column)), label(display(row, "status"))].filter(Boolean).join(" · ")}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={() => { setEditor(null); setCategoryEditor(false); setError(""); setSelected(row); }}>View<span className="sr-only"> {display(row, columns[0])}</span></Button>
                    {canManage && <Button variant="outline" onClick={() => open(row)}>Edit<span className="sr-only"> {display(row, columns[0])}</span></Button>}
                  </div>
                </li>)}
              </ul>}
              {records.data.totalPages > 1 && <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
                <span className="text-sm">Page {page} of {records.data.totalPages}</span>
                <Button variant="outline" disabled={page >= records.data.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
              </div>}
            </>}
          </CardContent>
        </Card>
      </>}
    </div>
  );
}
