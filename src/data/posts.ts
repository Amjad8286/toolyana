export interface Post {
  /** URL slug and file name: src/content/blog/<slug>.mdx */
  slug: string;
  title: string;
  description: string;
  pubDate: string;
  updatedDate?: string;
  /** Slug of a related tool, shown as a call to action */
  tool?: string;
}

/** Blog registry. Add the MDX body to src/content/blog/<slug>.mdx and an entry here. */
export const posts: Post[] = [
  {
    slug: 'no-tax-on-tips-and-overtime-explained',
    title: 'No Tax on Tips and Overtime: How the New Deductions Work (2025–2028)',
    description:
      'A plain-English guide to the tips and overtime deductions in the One Big Beautiful Bill Act: who qualifies, the limits, the income phase-out and worked examples.',
    pubDate: '2026-12-14',
    updatedDate: '2026-12-25',
    tool: 'no-tax-on-tips-overtime-calculator',
  },
];

export const sortedPosts = () => [...posts].sort((a, b) => b.pubDate.localeCompare(a.pubDate));
export const getPost = (slug: string) => posts.find((p) => p.slug === slug);

export const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });
