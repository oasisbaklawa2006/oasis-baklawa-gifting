import { Link, useRouterState } from "@tanstack/react-router";
import { Gift, House, MessageCircle, Package, Store } from "lucide-react";

const items = [
  { to: "/", label: "Home", Icon: House },
  { to: "/shop", label: "Shop", Icon: Store },
  { to: "/gifting", label: "Gifting", Icon: Gift },
  { to: "/build-your-box", label: "Your box", Icon: Package },
  { to: "/contact", label: "Enquire", Icon: MessageCircle },
] as const;

/** Thumb-reach navigation for phones and tablets; the header covers desktop. */
export function BottomNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  if (pathname.startsWith("/admin") || pathname === "/checkout") return null;

  return (
    <nav
      data-bottom-nav
      aria-label="Quick links"
      className="fixed inset-x-0 bottom-0 z-40 px-[13px] pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden"
    >
      <ul className="glass-bar mx-auto grid h-20 max-w-md grid-cols-5 items-center rounded-[35px] px-1.5">
        {items.map(({ to, label, Icon }) => {
          const active = to === "/" ? pathname === "/" : pathname.startsWith(to);
          return (
            <li key={to}>
              <Link
                to={to}
                aria-current={active ? "page" : undefined}
                className={`flex h-14 flex-col items-center justify-center gap-1 rounded-full text-[0.75rem] leading-none ${
                  active ? "nav-glow font-medium text-earth" : "text-foreground"
                }`}
              >
                <Icon className="size-5" aria-hidden="true" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
