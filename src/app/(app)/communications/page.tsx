import Link from "next/link";
import { notFound } from "next/navigation";
import { Bot, CalendarDays, Cloud, Code2, CreditCard, KeyRound, Mail, Megaphone, MessageCircle, Receipt, Smartphone } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Capability, roleHasCapability } from "@/core/permissions";
import { requireActiveMembership } from "@/core/tenancy";
import { getIntegrationOverview } from "@/modules/inbox/integration-overview";
import { branding } from "@/config/branding";
import { identityProviders, isIdentityProviderEnabled } from "@/config/identity-providers";
import { socialProviders } from "@/config/integration-registry";
import { isIntegrationOperator } from "@/config/platform-access";
import { facebookSettings } from "@/modules/growth/facebook-pages";
import { listSocialAccounts } from "@/modules/growth/social-connections";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const categories = {
  email: { label: "Email", icon: Mail },
  messaging: { label: "Messaging", icon: Smartphone },
  chat: { label: "Live chat", icon: MessageCircle },
  calendar: { label: "Calendar and meetings", icon: CalendarDays },
  ai: { label: "Artificial intelligence", icon: Bot },
  social: { label: "Social media", icon: Megaphone },
  authentication: { label: "Authentication", icon: KeyRound },
  payments: { label: "Payments", icon: CreditCard },
  storage: { label: "Cloud storage", icon: Cloud },
  accounting: { label: "Accounting", icon: Receipt },
  developer: { label: "Developer tools", icon: Code2 },
} as const;
const filters = [
  ["all", "All integrations"], ["connected", "Connected"],
  ...Object.entries(categories).map(([key, item]) => [key, item.label]),
  ["available", "Available integrations"], ["attention", "Requires attention"],
];
type Provider = {
  name: string;
  category: keyof typeof categories;
  description: string;
  href?: string;
  state: string;
  accounts?: string[];
  sync?: Date | null;
  documentation?: string;
};
const forthcoming: [keyof typeof categories, string[], string][] = [
  ["email", ["Gmail", "Google Workspace", "Microsoft Outlook", "Microsoft 365", "SMTP/IMAP", "Zoho Mail"], "Mailbox synchronisation and replies."],
  ["messaging", ["WhatsApp Business Cloud API", "Vonage", "Telnyx", "Termii", "Africa’s Talking"], "Business messaging with provider-specific capabilities."],
  ["calendar", ["Google Calendar", "Microsoft Outlook Calendar"], "External calendars and appointment synchronisation."],
  ["calendar", [`${branding.productName} Booking Pages`], "Public appointment scheduling."],
];
const latest = (rows: { lastSyncAt: Date | null }[]) =>
  rows.reduce<Date | null>((date, item) => item.lastSyncAt && (!date || item.lastSyncAt > date) ? item.lastSyncAt : date, null);

export default async function Communications({ searchParams }: { searchParams: Promise<{ filter?: string; search?: string }> }) {
  const acting = await requireActiveMembership();
  if (!roleHasCapability(acting.role, Capability.ORG_UPDATE_SETTINGS)) notFound();
  const query = await searchParams;
  const filter = typeof query.filter === "string" && filters.some(([key]) => key === query.filter) ? query.filter : "all";
  const search = typeof query.search === "string" ? query.search.trim().slice(0, 100) : "";
  const [{ mailboxes, numbers, widgets, ai, aiActive, metrics }, socialAccounts] = await Promise.all([
    getIntegrationOverview(acting), listSocialAccounts(acting),
  ]);
  const facebook = socialAccounts.filter((account) => account.provider === "facebook-pages" && !account.disabledAt);
  const providers: Provider[] = [
    { name: "Resend", category: "email", description: "Shared inbox email and delivery tracking.", href: "/communications/manage/resend",
      state: mailboxes.some((row) => row.enabled && row.lastError) ? "Connection failed" : mailboxes.some((row) => row.enabled && row.lastSyncAt) ? "Connected" : mailboxes.some((row) => row.enabled) ? "Configured · activity unverified" : "Not connected",
      accounts: mailboxes.map((row) => row.address), sync: latest(mailboxes) },
    { name: "Twilio SMS", category: "messaging", description: "Two-way SMS on an existing Twilio number.", href: "/communications/manage/twilio",
      state: numbers.some((row) => row.enabled && row.lastSyncAt) ? "Connected" : numbers.some((row) => row.enabled) ? "Configured · activity unverified" : "Not connected",
      accounts: numbers.map((row) => row.number), sync: latest(numbers) },
    { name: `${branding.productName} Website Chat`, category: "chat", description: "Embed a chat launcher on your website.", href: "/communications/manage/website-chat",
      state: widgets.some((row) => row.enabled && row.lastConnectedAt) ? "Connected" : widgets.some((row) => row.enabled) || !widgets.length ? "Configuration required" : "Disabled",
      accounts: widgets.map((row) => row.widgetName ?? row.name), sync: latest(widgets.map((row) => ({ lastSyncAt: row.lastConnectedAt }))) },
    { name: "Anthropic", category: "ai", description: "Draft replies and analyse conversations with the existing AI gateway.", href: "/members",
      state: aiActive ? "Connected" : ai.provider === "ANTHROPIC" && !ai.enabled ? "Disabled" : "Configuration required" },
    ...forthcoming.flatMap(([category, names, description]) => names.map((name) => ({ category, name, description, state: "Coming soon" }))),
    ...socialProviders.map((provider): Provider => ({
      ...provider, category: "social",
      ...(provider.name === "Facebook Pages" ? {
        description: "Authorise an existing Page. Manage connections and expiry in Social Media.",
        href: "/growth/social/accounts",
        state: !facebookSettings() ? "Configuration required" : facebook.some((account) => account.expiresAt <= new Date()) ? "Reauthorisation required"
          : facebook.length ? "Connected" : "Ready to connect",
        accounts: facebook.map((account) => account.label),
      } : { description: "Provider connections and automatic publishing are pending.", state: "Coming soon" }),
    })),
    ...identityProviders.map((provider): Provider => ({
      category: "authentication", name: provider.label,
      description: "Identity sign-in. Manage your personal connections from Account Security.",
      href: "/account/security", state: isIdentityProviderEnabled(provider.id) ? "Available" : "Not configured",
    })),
    ...(roleHasCapability(acting.role, Capability.FINANCE_VIEW) ? [{
      name: "Stripe Connect", category: "payments" as const, description: "Manage invoice payment collection in Finance Settings.", href: "/finance-settings", state: "See Finance Settings",
    }] : []),
  ];
  const visible = providers.filter((provider) => {
    if (search && ![provider.name, provider.description, categories[provider.category].label].join(" ").toLowerCase().includes(search.toLowerCase())) return false;
    if (filter === "connected") return provider.state === "Connected";
    if (filter === "available") return Boolean(provider.href) &&
      ["Available", "Ready to connect", "Not connected", "Configuration required"].includes(provider.state);
    if (filter === "attention") return ["Connection failed", "Reauthorisation required", "Configured · activity unverified"].includes(provider.state);
    return filter === "all" || provider.category === filter;
  });
  const overview = [
    ["Connected integrations", metrics.providers], ["Active communication channels", metrics.activeChannels],
    ["Messages sent this month", metrics.sent], ["Messages received this month", metrics.received],
    ["Failed deliveries this month", metrics.failed], ["Integrations requiring attention", metrics.attention],
  ] as const;
  return (
    <div className="flex min-w-0 flex-col gap-5 p-4 sm:p-6">
      <PageHeader title="Communication Centre" description="Manage organisation integrations and discover available sign-in methods."
        actions={isIntegrationOperator(acting.userId) && <Link href="/platform/integrations" className={buttonVariants({ variant: "outline" })}>Platform configuration</Link>} />
      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {overview.map(([label, value]) => (
          <Card key={label}><CardContent className="flex items-center justify-between gap-3 pt-0">
            <dt className="text-sm text-muted-foreground">{label}</dt><dd className="text-xl font-semibold tabular-nums">{value.toLocaleString()}</dd>
          </CardContent></Card>
        ))}
      </dl>
      <form action="/communications" className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="filter" value={filter} />
        <label className="grid gap-1 text-sm">Search integrations<Input type="search" name="search" defaultValue={search} maxLength={100} /></label>
        <Button type="submit" variant="outline">Search</Button>
      </form>
      <nav className="flex flex-wrap gap-2" aria-label="Filter integrations">
        {filters.map(([key, label]) => <Link key={key} href={{ pathname: "/communications", query: { filter: key, ...(search && { search }) } }}
          aria-current={filter === key ? "page" : undefined} className={buttonVariants({ variant: filter === key ? "default" : "outline", size: "sm" })}>{label}</Link>)}
      </nav>
      {visible.length === 0 && <p className="text-sm text-muted-foreground">No integrations match this filter.</p>}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map((provider) => {
          const Icon = categories[provider.category].icon;
          return (
            <Card key={provider.name} className="min-w-0">
              <CardHeader>
                <CardTitle className="flex items-start gap-2">
                  <Icon aria-hidden className="mt-0.5 size-4 shrink-0" /><span>{provider.name}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col items-start gap-3">
                <Badge variant={provider.state === "Connection failed" ? "destructive" : "outline"}>{provider.state}</Badge>
                <p className="text-sm text-muted-foreground">{provider.description}</p>
                {provider.documentation && <a href={provider.documentation} className="text-sm underline">Provider documentation</a>}
                {!!provider.accounts?.length && <p className="break-all text-sm">{provider.accounts.slice(0, 3).join(", ")}{provider.accounts.length > 3 && ` and ${provider.accounts.length - 3} more`}</p>}
                {provider.sync && <p className="text-sm text-muted-foreground">Last activity <time dateTime={provider.sync.toISOString()}>{provider.sync.toISOString().slice(0, 10)}</time></p>}
                {provider.href && <Link className={buttonVariants({ variant: "outline", size: "sm", className: "mt-auto" })} href={provider.href}
                  aria-label={`Manage ${provider.name}`}>{provider.state === "Connected" ? "Manage" : "Configure"}</Link>}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
