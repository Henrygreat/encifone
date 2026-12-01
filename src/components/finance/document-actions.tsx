"use client";
import { useRouter } from "next/navigation";
import type { getFinanceDocumentOptions } from "@/modules/finance/service";

import { useRef, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function FinanceAction({
  endpoint,
  method = "POST",
  label,
  queryKey,
  payload,
}: {
  endpoint: string;
  method?: string;
  label: string;
  queryKey: string;
  payload?: object;
}) {
  const { submit, pending, error } = useFinanceMutation(endpoint, queryKey);
  return (
    <div>
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => void submit(payload, method)}
      >
        {label}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function useFinanceMutation(endpoint: string, queryKey: string) {
  const client = useQueryClient();
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function submit(payload?: object, method = "POST") {
    if (busy.current) return false;
    busy.current = true;
    setPending(true);
    setError("");
    try {
      const response = await fetch(endpoint, {
        method,
        headers: payload ? { "Content-Type": "application/json" } : undefined,
        body: payload ? JSON.stringify(payload) : undefined,
      });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw new Error(
          result?.issues?.join(" ") ||
            result?.error ||
            "The finance action failed.",
        );
      }
      await Promise.all((queryKey === "invoices" ? [queryKey, "finance-metrics", "finance-forecast"] : [queryKey])
        .map((key) => client.invalidateQueries({ queryKey: [key] })));
      return true;
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "The finance action failed.",
      );
      return false;
    } finally {
      busy.current = false;
      setPending(false);
    }
  }
  return { submit, pending, error };
}

export function FinanceDocumentForm({
  kind, options, allowTest = false, draft,
}: {
  options: Awaited<ReturnType<typeof getFinanceDocumentOptions>>;
  kind: "estimates" | "invoices";
  allowTest?: boolean;
  draft?: {
    id: string; currency: string; purchaseOrderReference: string | null; customerReference: string | null;
    lines: { serviceItemId: string | null; description: string; quantity: number; unitPriceMinor: number; discountMinor: number; taxRateBps: number }[];
  };
}) {
  const router = useRouter();
  const { submit, pending, error } = useFinanceMutation(
    draft ? `/api/v1/invoices/${draft.id}` : `/api/v1/${kind}`,
    kind,
  );
  const creationKey = useRef<string | undefined>(undefined);
  const [lineCount, setLineCount] = useState(draft?.lines.length || 1);
  const [clientId, setClientId] = useState("");
  const [selectionError, setSelectionError] = useState("");
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const text = (name: string) => String(fields.get(name) ?? "").trim();
    const lines = Array.from({ length: lineCount }, (_, i) => ({
      serviceItemId: text(`service-${i}`) || undefined,
      description: text(`description-${i}`),
      quantity: Number(text(`quantity-${i}`)),
      unitPriceMinor: Number(text(`amount-${i}`)),
      discountMinor: Number(text(`discount-${i}`)),
      taxRateBps: Number(text(`tax-${i}`)),
    }));
    const serviceCurrencies = new Set(lines.flatMap((line) =>
      options.services.filter((service) => service.id === line.serviceItemId).map((service) => service.currency),
    ));
    const currency = text("currency").toUpperCase() || [...serviceCurrencies][0];
    if (serviceCurrencies.size > 1 || [...serviceCurrencies].some((code) => code !== currency)) {
      setSelectionError("Choose catalogue services priced in the document currency.");
      return;
    }
    setSelectionError("");
    creationKey.current ??= crypto.randomUUID();
    const created = await submit(draft ? {
      currency, lines, purchaseOrderReference: text("purchaseOrderReference"), customerReference: text("customerReference"),
    } : {
      ...(kind === "estimates"
        ? { title: text("title") }
        : {
            creationKey: creationKey.current,
            purchaseOrderReference: text("purchaseOrderReference") || undefined,
            customerReference: text("customerReference") || undefined,
            timeEntryId: text("timeEntryId") || undefined,
            serviceRequestId: text("serviceRequestId") || undefined,
            isTest: fields.has("isTest") || undefined,
          }),
      clientId: text("clientId") || undefined,
      projectId: text("projectId") || undefined,
      currency,
      lines,
    }, draft ? "PATCH" : "POST");
    if (created) {
      if (draft) {
        router.refresh();
        return;
      }
      creationKey.current = undefined;
      form.reset();
      setLineCount(1);
      setClientId("");
    }
  }
  return (
    <details className="rounded-lg border p-4" id={draft ? "edit-invoice" : undefined} open={draft ? true : undefined}>
      <summary className="cursor-pointer font-medium">
        {draft ? "Edit draft invoice" : kind === "estimates" ? "New estimate" : "New invoice"}
      </summary>
      <form className="mt-4 space-y-4" onSubmit={save}>
        <div className="grid gap-3 sm:grid-cols-2">
          {kind === "estimates" && (
            <Label className="grid gap-2">
              Title
              <Input name="title" required maxLength={200} />
            </Label>
          )}
          {!draft && <Label className="grid gap-2">
            Client (optional)
            <select name="clientId" value={clientId} onChange={(event) => setClientId(event.target.value)} className="min-w-0 rounded-md border bg-background p-2">
              <option value="">No client</option>
              {options.clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
            </select>
          </Label>}
          <Label className="grid gap-2">
            Currency code
            <Input
              name="currency"
              maxLength={3}
              placeholder="Organisation default"
              defaultValue={draft?.currency}
              required={Boolean(draft)}
            />
          </Label>
          {!draft && <Label className="grid gap-2">
            Project (optional)
            <select name="projectId" className="min-w-0 rounded-md border bg-background p-2">
              <option value="">No project</option>
              {options.projects.filter((project) => !clientId || !project.clientId || project.clientId === clientId).map((project) => (
                <option key={project.id} value={project.id}>{project.name}</option>
              ))}
            </select>
          </Label>}
          {kind === "invoices" && (
            <>
              <Label className="grid gap-2">Purchase order reference (optional)<Input name="purchaseOrderReference" maxLength={100} defaultValue={draft?.purchaseOrderReference ?? ""} /></Label>
              <Label className="grid gap-2">Customer reference (optional)<Input name="customerReference" maxLength={100} defaultValue={draft?.customerReference ?? ""} /></Label>
              {!draft && <><Label className="grid gap-2">
                Approved time entry ID (optional)
                <Input name="timeEntryId" />
              </Label>
              {allowTest && <Label className="flex items-center gap-2"><input name="isTest" type="checkbox" />Test invoice</Label>}
              </>}
              <Label className="grid gap-2">
                Resolved service request ID (optional)
                <Input name="serviceRequestId" />
              </Label>
            </>
          )}
        </div>
        {Array.from({ length: lineCount }, (_, i) => (
          <fieldset
            key={i}
            className="grid gap-3 rounded-md border p-3 sm:grid-cols-2 lg:grid-cols-4"
          >
            <legend className="px-1 text-sm">Line {i + 1}</legend>
            {options.services.length > 0 && (
              <Label className="grid gap-2 sm:col-span-2 lg:col-span-4">
                Catalogue service (optional)
                <select name={`service-${i}`} defaultValue={draft?.lines[i]?.serviceItemId ?? ""} className="min-w-0 rounded-md border bg-background p-2" onChange={(event) => {
                  const service = options.services.find((item) => item.id === event.target.value);
                  if (!service) return;
                  const form = event.target.form;
                  const description = form?.elements.namedItem(`description-${i}`);
                  const amount = form?.elements.namedItem(`amount-${i}`);
                  if (description instanceof HTMLInputElement) description.value = service.name;
                  if (amount instanceof HTMLInputElement) amount.value = String(service.unitPriceMinor);
                }}>
                  <option value="">Custom line</option>
                  {options.services.map((service) => <option key={service.id} value={service.id}>{service.name} ({service.currency})</option>)}
                </select>
              </Label>
            )}
            <Label className="grid gap-2">
              Description
              <Input name={`description-${i}`} maxLength={500} required defaultValue={draft?.lines[i]?.description} />
            </Label>
            <Label className="grid gap-2">
              Quantity
              <Input
                name={`quantity-${i}`}
                type="number"
                min={1}
                defaultValue={draft?.lines[i]?.quantity ?? 1}
                required
              />
            </Label>
            <Label className="grid gap-2">
              Unit price (minor units)
              <Input
                name={`amount-${i}`}
                type="number"
                min={0}
                step={1}
                defaultValue={draft?.lines[i]?.unitPriceMinor}
                required
              />
            </Label>
            <Label className="grid gap-2">
              Tax (basis points)
              <Input
                name={`tax-${i}`}
                type="number"
                min={0}
                max={10000}
                defaultValue={draft?.lines[i]?.taxRateBps ?? 0}
              />
            </Label>
            {draft && <Label className="grid gap-2">Discount (minor units)<Input name={`discount-${i}`} type="number" min={0} defaultValue={draft.lines[i]?.discountMinor ?? 0} /></Label>}
          </fieldset>
        ))}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setLineCount((value) => value + 1)}
            disabled={lineCount >= 200}
          >
            Add line
          </Button>
          {lineCount > 1 && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => setLineCount((value) => value - 1)}
            >
              Remove last line
            </Button>
          )}
          <Button type="submit" disabled={pending}>
            Save draft
          </Button>
        </div>
        {selectionError && <p role="alert" className="text-sm text-destructive">{selectionError}</p>}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </form>
    </details>
  );
}

export function InvoicePaymentForm({
  id,
  currency,
  balance,
}: {
  id: string;
  currency: string;
  balance: number;
}) {
  const router = useRouter();
  const { submit, pending, error } = useFinanceMutation(
    `/api/v1/invoices/${id}/payments`,
    "invoices",
  );
  async function record(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    if (
      await submit({
        currency,
        amountMinor: Number(fields.get("amount")),
        externalReference: fields.get("reference"),
        method: fields.get("method"),
      })
    ) {
      form.reset();
      router.refresh();
    }
  }
  return (
    <details className="mt-3">
      <summary className="cursor-pointer font-medium">Record payment</summary>
      <form className="mt-3 grid gap-3 sm:grid-cols-2" onSubmit={record}>
        <Label className="grid gap-2">
          Amount ({currency} minor units)
          <Input type="number" name="amount" min={1} max={balance} required />
        </Label>
        <Label className="grid gap-2">
          External reference
          <Input name="reference" maxLength={200} required />
        </Label>
        <Label className="grid gap-2">
          Payment method
          <select
            name="method"
            className="rounded-md border bg-background px-2 py-2"
          >
            <option value="BANK_TRANSFER">Bank transfer</option>
            <option value="CARD">Card</option>
            <option value="CASH">Cash</option>
            <option value="OTHER">Other</option>
          </select>
        </Label>
        <Button
          className="self-end justify-self-start"
          disabled={pending}
          type="submit"
        >
          Record payment
        </Button>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </form>
    </details>
  );
}
