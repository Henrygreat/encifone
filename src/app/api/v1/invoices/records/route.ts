import { NextResponse } from "next/server";
import { requireActiveMembership } from "@/core/tenancy";
import { parseJsonBody } from "@/lib/api";
import { env } from "@/lib/env";
import { financeErrorResponse } from "@/modules/finance/http";
import { invoiceRecordActionSchema } from "@/modules/finance/schemas";
import { archiveInvoice, deleteDraftInvoices, duplicateInvoice, finaliseInvoice, restoreInvoice, voidInvoice } from "@/modules/finance/service";

export async function POST(request: Request) {
  try {
    const origin = request.headers.get("origin");
    if (origin && origin !== new URL(env.NEXTAUTH_URL ?? env.APP_URL).origin) {
      return NextResponse.json({ error: "Request origin rejected." }, { status: 403 });
    }
    if (request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json") {
      return NextResponse.json({ error: "Invoice actions require JSON." }, { status: 415 });
    }
    const acting = await requireActiveMembership();
    const input = await parseJsonBody(request, invoiceRecordActionSchema);
    switch (input.action) {
      case "delete": return NextResponse.json(await deleteDraftInvoices(acting, input.ids));
      case "archive": return NextResponse.json(await archiveInvoice(acting, input.id));
      case "restore": return NextResponse.json(await restoreInvoice(acting, input.id));
      case "finalise": return NextResponse.json(await finaliseInvoice(acting, input.id));
      case "duplicate": return NextResponse.json(await duplicateInvoice(acting, input.id, input.creationKey), { status: 201 });
      case "void":
        await voidInvoice(acting, input.id);
        return NextResponse.json({ voided: true });
    }
  } catch (error) {
    return financeErrorResponse(error);
  }
}
