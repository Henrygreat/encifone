"use client";

import { useRef } from "react";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export type CalendarPost = { id: string; title: string; platform: string; plannedDate: string; approved: boolean; revision: number };

export function SocialCalendar({ dates, posts, composeUrl, canEdit, move }: {
  dates: string[];
  posts: CalendarPost[];
  composeUrl: string;
  canEdit: boolean;
  move: (data: FormData) => Promise<void>;
}) {
  const drag = useRef<CalendarPost | null>(null);
  const form = useRef<HTMLFormElement>(null);
  return <>
    <form ref={form} action={move} hidden>
      <Input name="id" /><Input name="revision" /><Input name="plannedDate" />
    </form>
    <div className={dates.length > 1 ? "grid gap-2 sm:grid-cols-2 lg:grid-cols-7" : "grid gap-2"}>
      {dates.map((date) => <section key={date} className="min-w-0 space-y-2 rounded-md border p-2"
        onDragOver={(event) => { if (drag.current) event.preventDefault(); }}
        onDrop={(event) => {
          event.preventDefault();
          const post = drag.current;
          drag.current = null;
          if (!post || !form.current || post.plannedDate === date) return;
          const fields = form.current.elements;
          for (const [name, value] of Object.entries({ id: post.id, revision: String(post.revision), plannedDate: date })) {
            (fields.namedItem(name) as HTMLInputElement).value = value;
          }
          form.current.requestSubmit();
        }}>
        <h3 className="text-xs font-medium">{new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", timeZone: "UTC" }).format(new Date(date + "T00:00:00Z"))}</h3>
        {posts.filter((post) => post.plannedDate === date).map((post) => <Link key={post.id}
          href={composeUrl + "&draft=" + post.id} draggable={canEdit && !post.approved}
          onDragStart={() => { if (canEdit && !post.approved) drag.current = post; }}
          onDragEnd={() => { drag.current = null; }}
          className="block break-words rounded border p-2 text-xs hover:bg-muted">
          <span className="block font-medium">{post.title}</span>
          <span className="text-muted-foreground">{post.platform} · {post.approved ? "Approved" : "Draft"}</span>
        </Link>)}
      </section>)}
    </div>
    {canEdit && <p className="text-sm text-muted-foreground">Drag a draft to change its planning date, or open it and edit the date.</p>}
    {!posts.length && <p role="status" className="text-sm text-muted-foreground">No posts match this period and filter.</p>}
    {canEdit && <Button asChild variant="outline"><Link href={composeUrl + "&compose=1"}>New draft</Link></Button>}
  </>;
}
