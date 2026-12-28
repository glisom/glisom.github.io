import reading from '../../data/reading.json';
import { SOCIAL_LINKS } from '../../data/social';
import type { GbaData } from '../../gba/types';
import type { ContentGraph } from '../../types/content';
import { comparePostsNewestFirst } from '../content/date';

/** Flatten the content graph into the small payload the cartridges read. */
export function buildGbaData(graph: ContentGraph): GbaData {
  const posts = graph.blog
    .filter((record) => !record.data.draft && record.data.hasDetailPage)
    .toSorted(comparePostsNewestFirst)
    .map((record) => ({
      title: record.data.title,
      href: record.data.canonicalPath,
      date: record.data.publishedAt,
      kind: record.data.kind,
      summary: record.data.summary,
    }));

  const apps = graph.projects
    .filter((record) => !record.data.draft)
    .toSorted(
      (a, b) =>
        Number(a.data.displayOrder ?? 99) - Number(b.data.displayOrder ?? 99) ||
        a.id.localeCompare(b.id),
    )
    .map((record) => ({
      id: record.id,
      title: record.data.title,
      summary: record.data.summary,
      status: record.data.status,
      platform: record.data.platform,
      links: record.data.links.map(({ label, href }) => ({ label, href })),
    }));

  const skills = graph.skills
    .filter((record) => !record.data.draft)
    .toSorted(
      (a, b) =>
        Number(a.data.displayOrder ?? 99) - Number(b.data.displayOrder ?? 99) ||
        a.id.localeCompare(b.id),
    )
    .map((record) => {
      const href =
        record.data.visibility === 'public'
          ? record.data.links.find((link) => link.href.startsWith('https://'))
              ?.href
          : undefined;
      return {
        id: record.id,
        title: record.data.title,
        summary: record.data.summary,
        tools: [...record.data.supportedTools],
        ...(href ? { href } : {}),
      };
    });

  return {
    posts,
    apps,
    skills,
    socials: SOCIAL_LINKS.map(({ id, label, href }) => ({ id, label, href })),
    books: reading.books,
    reading: reading.reading,
  };
}
