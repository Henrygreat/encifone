import { z } from "zod";
import { requireActiveMembership } from "@/core/tenancy";
import { errorResponse } from "@/lib/api";
import { toCsvRow } from "@/lib/csv";
import { checkRateLimit } from "@/lib/rate-limit";
import { listSocialDrafts, platforms, socialDate } from "@/modules/growth/social";

export async function GET(request: Request) {
  try {
    const acting = await requireActiveMembership();
    const params = new URL(request.url).searchParams;
    const date = socialDate.parse(params.get("date"));
    const platform = z.enum(platforms).optional().parse(params.get("platform") || undefined);
    const from = date.slice(0, 7) + "-01";
    const next = new Date(from + "T00:00:00Z");
    next.setUTCMonth(next.getUTCMonth() + 1);
    await checkRateLimit(`growth-social-export:${acting.organisationId}:${acting.userId}`, 10, 60, true);
    const drafts = await listSocialDrafts(acting, from, next.toISOString().slice(0, 10), platform);
    const rows = [["Title", "Platform", "Planned date", "Approval state"], ...drafts.slice(0, 100).map((draft) => [
      draft.title, draft.platform, draft.plannedDate, draft.approvedAt ? "Approved for manual export" : "Draft",
    ])];
    return new Response(rows.map(toCsvRow).join("\r\n"), { headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="social-monthly-plan.csv"',
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Export-Truncated": String(drafts.length > 100),
    } });
  } catch (error) {
    return errorResponse(error);
  }
}
