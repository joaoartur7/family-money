import { AppSidebar } from "@/components/app/sidebar";
import { db } from "@/lib/db";
import { getContext } from "@/lib/auth";
import { SiteFooter } from "@/components/site-footer";
import { billingEnabled } from "@/lib/billing/config";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const ctx = await getContext();

  const counts = await db.membership.groupBy({
    by: ["spaceId"],
    where: { spaceId: { in: ctx.memberships.map((m) => m.spaceId) } },
    _count: { _all: true },
  });
  const countBySpace = new Map(counts.map((c) => [c.spaceId, c._count._all]));

  const spaces = ctx.memberships
    .map((m) => ({
      id: m.spaceId,
      name: m.space.name,
      type: m.space.type,
      role: m.role,
      members: countBySpace.get(m.spaceId) ?? 1,
      locked: m.locked,
    }))
    .sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === "PERSONAL" ? -1 : 1));

  return (
    <div className="min-h-dvh">
      <AppSidebar
        user={{ name: ctx.user.name, email: ctx.user.email, color: ctx.user.color }}
        spaces={spaces}
        activeSpaceId={ctx.spaceId}
        billing={billingEnabled()}
      />
      <div className="lg:pl-[264px]">
        <main className="mx-auto w-full max-w-[1240px] px-4 pb-12 pt-6 sm:px-6 lg:px-10 lg:pt-10">{children}</main>
        <div className="mx-auto w-full max-w-[1240px] px-4 pb-8 sm:px-6 lg:px-10">
          <SiteFooter className="border-t border-border pt-6" />
        </div>
      </div>
    </div>
  );
}
