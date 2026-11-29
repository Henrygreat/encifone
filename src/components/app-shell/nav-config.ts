import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  Inbox,
  CalendarDays,
  Sparkles,
  Users,
  Building2,
  Target,
  KanbanSquare,
  Megaphone,
  FileText,
  FileSignature,
  TrendingUp,
  FolderKanban,
  CheckSquare,
  LifeBuoy,
  Workflow,
  Package,
  BookOpen,
  Boxes,
  UsersRound,
  CalendarRange,
  BarChart3,
  Bot,
  ShieldCheck,
  Plug,
  LayoutTemplate,
  Settings,
  Palette,
  Lock,
  CreditCard,
} from "lucide-react";

export type ModuleKey = "overview" | "crm" | "sales" | "work" | "intelligence" | "admin";

export interface NavItem {
  label: string;
  href?: string; // present only when the destination is actually implemented
  icon: LucideIcon;
}

export interface NavGroup {
  label: string;
  module: ModuleKey;
  items: NavItem[];
}

/**
 * Regroups the full planned IA from docs/PRODUCT_REQUIREMENTS.md §6 (the
 * original 7-group sidebar: Workspace / Sales & Marketing / Client
 * Management / Operations / Finance / Intelligence / Administration) into
 * the 6 top-level groups requested for Phase 2A's navigation redesign (see
 * docs/DECISION_LOG.md). Every item from the original list is preserved —
 * none dropped — remapped as follows: "Client Management" folds into CRM
 * (client relationship is a CRM extension); "Finance" folds into Work
 * management (operational/billing); "Workspace" becomes Overview;
 * "Sales & Marketing" splits into CRM (contact/lead capture) and Sales
 * (pipeline/proposals). Each group carries a `module` key resolving to a
 * CSS accent token (`--color-module-<key>`, docs/DESIGN_SYSTEM.md §3) for
 * icon tint and active-state highlighting. Items without an `href` are
 * genuinely not built yet — they render as disabled rows, never as dead
 * links or buttons (see CLAUDE.md "no fake functionality"). As each module
 * ships per docs/MASTER_ROADMAP.md, give its item a real `href` here.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    module: "overview",
    items: [
      { label: "Home", href: "/dashboard", icon: LayoutDashboard },
      { label: "My Work", href: "/my-work", icon: CheckSquare },
      { label: "AI Command Centre", icon: Sparkles },
      { label: "Universal Inbox", href: "/inbox", icon: Inbox },
      { label: "Calendar", href: "/calendar", icon: CalendarDays },
    ],
  },
  {
    label: "CRM",
    module: "crm",
    items: [
      { label: "Leads", href: "/leads", icon: Target },
      { label: "Contacts", href: "/contacts", icon: Users },
      { label: "Companies", href: "/companies", icon: Building2 },
      { label: "Clients", href: "/clients", icon: UsersRound },
      { label: "Onboarding", href: "/onboarding-templates", icon: CheckSquare },
      { label: "Client Portals", icon: LayoutTemplate },
      { label: "Client Success", icon: ShieldCheck },
    ],
  },
  {
    label: "Marketing & Growth",
    module: "crm",
    items: [
      { label: "Growth Overview", href: "/growth", icon: BarChart3 },
      { label: "Campaigns", href: "/growth/campaigns", icon: Megaphone },
      { label: "Audiences", href: "/growth/audiences", icon: UsersRound },
      { label: "Email Marketing", icon: Inbox },
      { label: "Lead capture forms", href: "/growth/forms", icon: LayoutTemplate },
      { label: "Landing Pages", icon: LayoutTemplate },
      { label: "Automations", icon: Workflow },
      { label: "Social Media", href: "/growth/social", icon: Megaphone },
      { label: "Content Studio", href: "/growth/studio", icon: FileText },
      { label: "Reviews & Reputation", href: "/growth/reputation", icon: ShieldCheck },
      { label: "Referral links", href: "/growth/referrals", icon: Users },
      { label: "Loyalty", icon: Users },
      { label: "Growth Analytics", href: "/growth/analytics", icon: BarChart3 },
    ],
  },
  {
    label: "Sales",
    module: "sales",
    items: [
      { label: "Pipeline", href: "/deals", icon: KanbanSquare },
      { label: "Opportunities", href: "/deals", icon: TrendingUp },
      { label: "Proposals", href: "/proposals", icon: FileText },
      { label: "Contracts", href: "/contracts", icon: FileSignature },
      { label: "Sales Intelligence", icon: TrendingUp },
    ],
  },
  {
    label: "Work management",
    module: "work",
    items: [
      { label: "Projects", href: "/projects", icon: FolderKanban },
      { label: "Tasks", href: "/tasks", icon: CheckSquare },
      { label: "Service Requests", href: "/service-requests", icon: LifeBuoy },
      { label: "Helpdesk", href: "/helpdesk", icon: LifeBuoy },
      { label: "Workflows", href: "/workflows", icon: Workflow },
      { label: "Service Catalogue", href: "/service-catalogue", icon: Package },
      { label: "Knowledge Base", href: "/knowledge-base", icon: BookOpen },
      { label: "Assets", href: "/assets", icon: Boxes },
      { label: "Team", href: "/team", icon: UsersRound },
      { label: "Resource Planning", href: "/resource-planning", icon: CalendarRange },
      { label: "Estimates", href: "/estimates", icon: FileText },
      { label: "Invoices", href: "/invoices", icon: FileText },
      { label: "Payments", href: "/payments", icon: CreditCard },
      { label: "Expenses", href: "/expenses", icon: CreditCard },
      { label: "Subscriptions", href: "/subscriptions", icon: CreditCard },
      { label: "Retainers", href: "/retainers", icon: CreditCard },
      { label: "Profitability", href: "/profitability", icon: BarChart3 },
      { label: "Forecasting", href: "/forecasting", icon: BarChart3 },
    ],
  },
  {
    label: "Intelligence",
    module: "intelligence",
    items: [
      { label: "AI Agents", icon: Bot },
      { label: "Automations", icon: Workflow },
      { label: "Reports", icon: BarChart3 },
      { label: "Business Intelligence", icon: BarChart3 },
      { label: "Business Health", icon: ShieldCheck },
      { label: "AI Audit Centre", icon: ShieldCheck },
    ],
  },
  {
    label: "Administration",
    module: "admin",
    items: [
      { label: "Integrations", href: "/communications", icon: Plug },
      { label: "Templates", icon: LayoutTemplate },
      { label: "Organisation Settings", href: "/members", icon: Settings },
      { label: "Branding", icon: Palette },
      { label: "Account Security", href: "/account/security", icon: Lock },
      { label: "Subscription and Billing", icon: CreditCard },
    ],
  },
];
