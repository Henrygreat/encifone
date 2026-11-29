"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Rule = { field: string; value: string };
type Preview = { total: number } | { error: string };
const selectClass = "h-9 rounded-md border bg-background px-2 text-sm";

export function RuleBuilder({ options, initial, match, limit, preview }: {
  options: [string, string][];
  initial?: Rule[];
  match?: string;
  limit: number;
  preview: (form: FormData) => Promise<Preview>;
}) {
  const [rows, setRows] = useState(() => (initial ?? [{ field: "tag", value: "" }]).map((rule, key) => ({ ...rule, key })));
  const nextKey = useRef(rows.length);
  const revision = useRef(0);
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<Preview | null>(null);
  function clearPreview() {
    revision.current++;
    setResult(null);
  }
  function update(key: number, rule: Rule) {
    clearPreview();
    setRows((previous) => previous.map((item) => item.key === key ? { ...rule, key } : item));
  }

  return <fieldset className="space-y-3">
    <legend className="sr-only">Audience conditions</legend>
    <Label className="grid gap-1">Match rules
      <select name="match" className={selectClass} defaultValue={match ?? "AND"} onChange={clearPreview}>
        <option value="AND">All rules</option><option value="OR">Any rule</option>
      </select>
    </Label>
    {rows.map((row, index) => <div key={row.key} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <Label className="grid gap-1">Rule {index + 1}
        <select className={selectClass} name="field" aria-label={`Rule ${index + 1}`} value={row.field}
          onChange={(event) => update(row.key, { field: event.target.value, value: "" })}>
          {options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </Label>
      <Label className="grid gap-1">Value {index + 1}
        {row.field === "status" ? <select name="value" aria-label={`Value ${index + 1}`} className={selectClass} value={row.value} required
          onChange={(event) => update(row.key, { field: row.field, value: event.target.value })}>
          <option value="">Select a status</option>
          {["ACTIVE", "INACTIVE", "ARCHIVED"].map((status) => <option key={status} value={status}>{status.toLowerCase()}</option>)}
        </select> : <Input name="value" required maxLength={120} value={row.value}
          onChange={(event) => update(row.key, { field: row.field, value: event.target.value })} />}
      </Label>
      <Button type="button" variant="outline" size="sm" disabled={rows.length === 1}
        onClick={() => { clearPreview(); setRows((value) => value.filter((item) => item.key !== row.key)); }}>Remove<span className="sr-only"> rule {index + 1}</span></Button>
    </div>)}
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" variant="outline" disabled={rows.length >= limit} onClick={() => {
        clearPreview();
        const key = nextKey.current++;
        setRows((value) => [...value, { key, field: "tag", value: "" }]);
      }}>Add condition</Button>
      <Button type="button" variant="outline" disabled={checking} onClick={async (event) => {
        const form = event.currentTarget.form;
        if (!form) return;
        const current = revision.current;
        setChecking(true);
        try {
          const response = await preview(new FormData(form));
          if (current === revision.current) setResult(response);
        } catch {
          if (current === revision.current) setResult({ error: "Unable to preview the audience." });
        } finally {
          setChecking(false);
        }
      }}>{checking ? "Checking…" : "Check matching contacts"}</Button>
      {result && <p role="status" className="text-sm">{("total" in result) ? `${result.total} matching contacts` : result.error}</p>}
    </div>
  </fieldset>;
}
