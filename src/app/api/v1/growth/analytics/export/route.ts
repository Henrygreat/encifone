import { requireActiveMembership } from "@/core/tenancy";
import { errorResponse } from "@/lib/api";
import { checkRateLimit } from "@/lib/rate-limit";
import { getAnalytics, reportDays } from "@/modules/growth/analytics";

export async function GET(request: Request) {
  try {
    const acting = await requireActiveMembership();
    const days = reportDays.parse(new URL(request.url).searchParams.get("days"));
    await checkRateLimit(`growth-export:${acting.organisationId}:${acting.userId}`, 10, 60, true);
    const report = await getAnalytics(acting, days);
    const rows = [
      ["Measure", `Current ${days} days`, `Previous ${days} days`],
      ...report.rows.map((row) => [row.metric, row.current, row.previous]),
      ...report.finance.map((row) => [`Recorded net receipts (${row.currency}, minor units)`, row.current, row.previous]),
    ];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell ?? "").replaceAll('"', '""')}"`).join(",")).join("\r\n");
    return new Response(csv, { headers: {
      "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="growth-comparison.csv"',
      "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
    } });
  } catch (error) {
    return errorResponse(error);
  }
}
