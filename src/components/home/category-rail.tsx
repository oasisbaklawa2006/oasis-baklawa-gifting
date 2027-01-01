import { Link } from "@tanstack/react-router";

import { homeEntrances } from "@/data/departments";
import { toLink } from "@/lib/routes";

/** The six ways into the range, as large rounded picture cards under the banner. */
export function CategoryRail() {
  return (
    <section aria-labelledby="category-rail" className="container-oasis py-10 lg:py-14">
      <h2 id="category-rail" className="sr-only">
        Shop by category
      </h2>
      <ul className="-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-6 md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 lg:grid-cols-6">
        {homeEntrances.map((entrance) => (
          <li key={entrance.label} className="w-[42%] shrink-0 snap-start sm:w-[30%] md:w-auto">
            <Link {...toLink(entrance.to)} className="group block text-center">
              <div className="card-lux aspect-square">
                <img
                  src={entrance.image.src}
                  alt={entrance.image.alt}
                  loading="lazy"
                  decoding="async"
                  className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                />
              </div>
              <h3 className="mt-3 font-display text-base leading-snug">{entrance.label}</h3>
              <p className="mt-1 text-xs text-muted-foreground">{entrance.note}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
