"use client";

import Link from "next/link";
import { Ellipsis } from "lucide-react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { getFinanceDocumentOptions } from "@/modules/finance/service";
import { formatFinanceMoney as money } from "@/lib/finance-money";
import { FinanceDocumentForm, useFinanceMutation } from "@/components/finance/document-actions";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

interface InvoiceRow {
  id: string;
  invoiceNumber: number | null;
  status: string;
  currency: string;
  totalMinor: number;
  balanceDueMinor: number;
  archivedAt: string | null;
  isTest: boolean;
  canDelete: boolean;
  paymentLink?: string;
  allocations: { amountMinor: number; payment: { provider: string; status: string; amountMinor: number; refundedMinor: number } }[];
  creditNotes: unknown[];
}

export function FinanceList({ organisationId, options, canView, canManageTests, canSend, canRefundStripe }: {
  organisationId: string;
  options: Awaited<ReturnType<typeof getFinanceDocumentOptions>> | null;
  canView: boolean;
  canManageTests: boolean;
  canSend: boolean;
  canRefundStripe: boolean;
}) {
  const canManage = options !== null;
  const [archived, setArchived] = useState(false);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [confirmation, setConfirmation] = useState<{ action: "delete"; ids: string[] } | { action: "void"; id: string }>();
  const [notice, setNotice] = useState("");
  const { submit, error, pending } = useFinanceMutation("/api/v1/invoices/records", "invoices");
  const { data, isPending, isError } = useQuery({
    queryKey: ["invoices", organisationId, archived, page],
    enabled: canView,
    queryFn: async (): Promise<{ items: InvoiceRow[]; totalPages: number }> => {
      const res = await fetch(`/api/v1/invoices?archived=${archived}&page=${page}`);
      if (!res.ok) throw new Error("Could not load invoices.");
      return res.json();
    },
  });
  const selectedIds = (data?.items ?? []).filter(({ id, canDelete }) => canDelete && selected.includes(id)).map(({ id }) => id);

  function changePage(next: number) {
    setSelected([]);
    setPage(next);
  }

  async function confirm() {
    if (!confirmation) return;
    if (await submit(confirmation)) {
      setSelected([]);
      setConfirmation(undefined);
      setNotice(confirmation.action === "delete" ? "Draft invoices deleted." : "Invoice voided.");
      if (page > 1 && confirmation.action === "delete" && confirmation.ids.length === data?.items.length) changePage(page - 1);
    }
  }

  return <div className="flex min-w-0 flex-col gap-5 p-4 sm:p-6">
    <PageHeader title="Invoices" description="Track issued invoices, balances, overdue status, and payment allocations." />
    {!canView ? <p role="status">You do not have permission to view invoices.</p> : <>
      {options && <FinanceDocumentForm kind="invoices" options={options} allowTest={canManageTests} />}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" aria-pressed={!archived} onClick={() => { setArchived(false); changePage(1); }}>Active invoices</Button>
        <Button variant="outline" aria-pressed={archived} onClick={() => { setArchived(true); changePage(1); }}>Archived invoices</Button>
        {selectedIds.length > 0 && <Button variant="destructive" disabled={pending} onClick={() => setConfirmation({ action: "delete", ids: selectedIds })}>
          Delete selected ({selectedIds.length})
        </Button>}
      </div>
      {notice && <p role="status">{notice}</p>}
      {error && !confirmation && <p role="alert">{error}</p>}
      {isPending && <p role="status">Loading invoices…</p>}
      {isError && <p role="alert">Could not load invoices.</p>}
      {data?.items.length === 0 && <p className="text-muted-foreground">{archived ? "No archived invoices." : "No invoices yet."}</p>}
      <div className="grid gap-3">
        {data?.items.map((invoice) => {
          const title = invoice.invoiceNumber === null ? (invoice.isTest ? "Test draft invoice" : "Invoice DRAFT") : "Invoice " + invoice.invoiceNumber;
          const path = "/invoices/" + invoice.id;
          const draft = invoice.status === "DRAFT";
          const open = ["FINALISED", "PARTIALLY_PAID", "OVERDUE"].includes(invoice.status) && invoice.balanceDueMinor > 0;
          const canEdit = canManage && !archived && draft && (!invoice.isTest || canManageTests);
          const canVoid = !archived && ["FINALISED", "OVERDUE"].includes(invoice.status) && !invoice.allocations.length && !invoice.creditNotes.length;
          return <Card key={invoice.id}>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                {invoice.canDelete && <input type="checkbox" aria-label={"Select " + title} checked={selected.includes(invoice.id)}
                  onChange={(event) => setSelected(event.target.checked ? [...selected, invoice.id] : selected.filter((id) => id !== invoice.id))} />}
                <CardTitle>{title}</CardTitle>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={"Actions for " + title} disabled={pending}>
                  <Ellipsis aria-hidden="true" />
                </Button></DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem asChild><Link href={path}>View invoice</Link></DropdownMenuItem>
                  {canEdit && <DropdownMenuItem asChild><Link href={path + "?edit=1#edit-invoice"}>Edit</Link></DropdownMenuItem>}
                  {canEdit && !invoice.isTest && <DropdownMenuItem onSelect={() => void submit({ action: "finalise", id: invoice.id })}>Finalise</DropdownMenuItem>}
                  {canManage && !archived && invoice.paymentLink && canSend && <DropdownMenuItem asChild><Link href={path + "#invoice-sharing"}>Send invoice</Link></DropdownMenuItem>}
                  <DropdownMenuItem asChild><a href={"/api/v1" + path + "/pdf"}>Download PDF</a></DropdownMenuItem>
                  {canManage && !archived && invoice.paymentLink && <DropdownMenuItem onSelect={async () => {
                    try { await navigator.clipboard.writeText(invoice.paymentLink!); setNotice("Payment link copied."); }
                    catch { setNotice("Could not copy the link. Open the invoice to copy it manually."); }
                  }}>Copy payment link</DropdownMenuItem>}
                  {canManage && !archived && open && <>
                    <DropdownMenuItem asChild><Link href={path + "#invoice-payments"}>Record payment</Link></DropdownMenuItem>
                    <DropdownMenuItem asChild><Link href={path + "#invoice-payments"}>Issue credit note</Link></DropdownMenuItem>
                  </>}
                  {canManage && !archived && invoice.allocations.some(({ amountMinor, payment }) =>
                    (payment.provider === "MANUAL" || canRefundStripe) && amountMinor === payment.amountMinor &&
                    payment.status === "SUCCEEDED" && payment.amountMinor > payment.refundedMinor) &&
                    <DropdownMenuItem asChild><Link href={path + "#invoice-payments"}>Record refund</Link></DropdownMenuItem>}
                  {canManage && (!invoice.isTest || canManageTests) && <DropdownMenuItem onSelect={() => void submit({ action: "duplicate", id: invoice.id, creationKey: crypto.randomUUID() })}>Duplicate</DropdownMenuItem>}
                  {canManage && canVoid && <DropdownMenuItem variant="destructive" onSelect={() => setConfirmation({ action: "void", id: invoice.id })}>Void</DropdownMenuItem>}
                  {canManage && <DropdownMenuItem onSelect={async () => {
                    if (await submit({ action: archived ? "restore" : "archive", id: invoice.id })) {
                      setNotice(archived ? "Invoice restored." : "Invoice archived.");
                      if (page > 1 && data.items.length === 1) changePage(page - 1);
                    }
                  }}>{archived ? "Restore" : "Archive"}</DropdownMenuItem>}
                  {invoice.canDelete && <DropdownMenuItem variant="destructive" onSelect={() => setConfirmation({ action: "delete", ids: [invoice.id] })}>Delete</DropdownMenuItem>}
                </DropdownMenuContent>
              </DropdownMenu>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <span>{invoice.status.replaceAll("_", " ")}</span>
              <span>Total {money(invoice.totalMinor, invoice.currency)}</span>
              {open && <span>Balance {money(invoice.balanceDueMinor, invoice.currency)}</span>}
            </CardContent>
          </Card>;
        })}
      </div>
      {(data?.totalPages ?? 1) > 1 && <div className="flex items-center gap-2">
        <Button variant="outline" disabled={page === 1} onClick={() => changePage(page - 1)}>Previous</Button>
        <span>Page {page} of {data?.totalPages}</span>
        <Button variant="outline" disabled={page >= (data?.totalPages ?? 1)} onClick={() => changePage(page + 1)}>Next</Button>
      </div>}
    </>}
    <Dialog open={Boolean(confirmation)} onOpenChange={(open) => { if (!open && !pending) setConfirmation(undefined); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{confirmation?.action === "delete" ? "Delete draft invoices?" : "Void invoice?"}</DialogTitle>
          <DialogDescription>{confirmation?.action === "delete"
            ? `Permanently delete ${confirmation.ids.length} draft invoice(s) and their line items. This action cannot be undone.`
            : "The invoice number and audit history will be retained. The balance will no longer be collectible."}</DialogDescription>
        </DialogHeader>
        {error && <p role="alert">{error}</p>}
        <DialogFooter>
          <Button variant="outline" disabled={pending} onClick={() => setConfirmation(undefined)}>Cancel</Button>
          <Button variant="destructive" disabled={pending} onClick={() => void confirm()}>{confirmation?.action === "delete" ? "Confirm deletion" : "Confirm void"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>;
}
