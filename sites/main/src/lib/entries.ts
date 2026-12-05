/*
  One place that knows how to list entries. Hubs, the home page, indexes and
  the menu all ask here, so they always agree on what is published.
*/
import { getCollection, type CollectionEntry } from "astro:content";
import { disciplines, type Discipline } from "../config";

/** Collections that already have pages. Others are added as their modules ship. */
export const routedCollections = ["work", "notes"] as const;
export type RoutedCollection = (typeof routedCollections)[number];
export type Entry = CollectionEntry<RoutedCollection>;

const formatLabel: Record<RoutedCollection, string> = { work: "Work", notes: "Note" };

export const isPublished = (e: { data: { draft: boolean } }) => !(import.meta.env.PROD && e.data.draft);

export async function getEntries(collection: RoutedCollection): Promise<Entry[]> {
  const list = await getCollection(collection, isPublished);
  return list.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export async function getAllEntries(): Promise<Entry[]> {
  const lists = await Promise.all(routedCollections.map(getEntries));
  return lists.flat().sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export const entryUrl = (e: Entry) => `/${e.collection}/${e.id}/`;
export const entryFormat = (e: Entry) => formatLabel[e.collection];

/** Disciplines that should appear anywhere on the site: non-empty, or flagged showWhenEmpty. */
export async function getVisibleDisciplines(): Promise<(Discipline & { count: number })[]> {
  const all = await getAllEntries();
  return disciplines
    .map((d) => ({ ...d, count: all.filter((e) => e.data.disciplines.includes(d.id)).length }))
    .filter((d) => d.count > 0 || d.showWhenEmpty);
}

export const disciplineById = (id: string) => disciplines.find((d) => d.id === id);

export const formatDate = (d: Date, style: "year" | "long" = "long") =>
  style === "year"
    ? String(d.getFullYear())
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
