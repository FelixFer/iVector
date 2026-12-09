# Site Structure and Information Architecture

## 1. Sitemap

```text
/
├── /about
├── /research
├── /projects
├── /people
├── /publications
└── /virtual-lab
```

The Home page is `/`. Route syntax may be adapted to the chosen framework, but page intent must remain consistent.

News & Events is excluded.

## 2. Global Navigation

Standard pages:
- Home
- About
- Research
- Projects
- People
- Publications
- Virtual Lab call to action

Requirements:
- Active route is highlighted.
- All links work.
- Mobile navigation is accessible.
- Navigation is consistent across standard pages.

The Virtual Lab may use a simplified header with the laboratory identity, page title, instruction, and Back to Website link.

## 3. Home Page Sections

1. iVector Lab masthead, approved introduction, location, and pixel-art workspace. Lead with Explore Research when published research exists, or Meet the lab when People has entries and Research is empty. Place Enter Virtual Lab beside it, or make it the primary action when both directories are empty.
2. Illustrated destination index with links to About, Research, Projects, People, Publications, and Virtual Lab.
3. Research areas and selected project previews when verified records are available.
4. Global footer.

Do not add News & Events or a blog feed.

## 4. About Page Sections

1. Approved introduction, affiliation, and location.
2. Vision & Mission, when approved content exists.
3. Research Philosophy, when approved content exists.
4. Our Environment with supplied photographs.
5. Links to Research and People when each directory has published records, with Research first when both are available.
6. Global footer.

Avoid repeating the same introduction in multiple sections.

## 5. Research Page Sections

1. Page heading and short introduction.
2. Research areas in a single column of powder-blue-accented topic panels.
3. Title and description first, followed by optional category and related records.
4. Global footer.

## 6. Projects Page Sections

1. Page heading and short introduction.
2. Sage-accented project cards, in two columns from 896 px when multiple results are visible.
3. Title, optional subtitle, and description first, then year and category. Resource links sit in their own area before related records.
4. Global footer.

Do not require project detail pages for the initial release.

## 7. People Page Sections

1. Page heading and short introduction.
2. Member groups based on verified roles.
3. Member profile entries.
4. Optional alumni section only if verified data exists.
5. Global footer.

Do not display empty categories.

## 8. Publications Page Sections

1. Page heading and short introduction.
2. Publication archive.
3. Optional grouping by year.
4. Each record: title, authors, venue, year, and paper link where available.
5. Global footer.

## 9. Virtual Lab

One single-page scene, not separate room routes. Visitors move through connected rooms and can talk to one fictional website guide per room. Each dialogue offers its academic page link. Four direct links below the scene provide the same destinations without requiring movement or JavaScript.

Interactive destinations:
- Research desk or research board → `/research`
- Computer or project display → `/projects`
- Researcher characters or meeting table → `/people`
- Bookshelf or reading area → `/publications`

Provide a clear Back to Website route to Home.

## 10. Footer

Suggested groups:
- Laboratory and institutional identity.
- Academic resource links.
- Verified institutional resources and contact information.
- Copyright and location.

Do not invent official URLs, email addresses, room numbers, or status details.

## Global atmosphere access

All seven public pages, the 404, and the staff dashboard share a Light/Dark switch outside the mobile navigation disclosure. Virtual Lab places it beside Back to Website.
