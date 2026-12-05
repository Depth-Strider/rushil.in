/*
  Builds the menu and footer links from navigation.json and the discipline registry.
  Numbers are generated from order, so reordering the JSON renumbers everything.
*/
import { navigation, site } from "../config";
import { getVisibleDisciplines } from "./entries";

const isCurrent = (pathname: string, href?: string) =>
  !!href && href.startsWith("/") && (href === "/" ? pathname === "/" : pathname.startsWith(href));

export async function getMenu(pathname: string) {
  const hubs = await getVisibleDisciplines();
  const items = navigation.items
    .map((item) => {
      if (item.expand === "disciplines") {
        if (hubs.length === 0) return null;
        return {
          label: item.label,
          href: item.href,
          children: hubs.map((d) => ({
            label: d.name,
            href: d.href,
            colour: d.colour,
            current: isCurrent(pathname, d.href),
          })),
        };
      }
      return {
        label: item.label,
        href: item.href,
        external: item.external,
        current: isCurrent(pathname, item.href),
      };
    })
    .filter((i) => i !== null);

  const footerLinks = navigation.items.flatMap((item) =>
    item.expand === "disciplines"
      ? hubs.map((d) => ({ label: d.name, href: d.href }))
      : [{ label: item.label, href: item.href ?? "/", external: item.external }],
  );

  const aside = [
    ...(site.email ? [{ label: site.email, href: `mailto:${site.email}` }] : []),
    ...site.social.map((s) => ({ label: s.label, href: s.url })),
  ];

  return { items, footerLinks, footerExtras: navigation.footerExtras, aside };
}
