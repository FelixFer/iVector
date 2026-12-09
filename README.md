# iVector Lab Website

iVector Lab is part of the Department of Computer Science and Information Engineering at National Dong Hwa University in Hualien, Taiwan. This website introduces the lab, its members, and their academic work, and gives visitors an interactive way to explore the lab.

**Lab email:** [ivectorjack@gmail.com](mailto:ivectorjack@gmail.com)

The site pairs a minimalist academic layout with pixel-art illustrations and a light/dark switch. See the [design system](docs/DESIGN_SYSTEM.md).

## Explore the website

| Page | What you’ll find |
| --- | --- |
| Home | An introduction to the lab and starting points for exploring its work. |
| About | The lab’s affiliation and approved information about its purpose and approach. |
| Research | The topics and questions the lab studies. |
| Projects | What the lab has built or investigated, with demos, code, or papers when available. |
| People | Member profiles grouped by academic role, with interests and contact details when supplied. |
| Publications | A year-by-year citation archive with paper links when available. |
| Virtual Lab | A walkable pixel-art lab with room guides, links to the academic pages, and two puzzles. |

In the Virtual Lab, walk up to the **blue Research desk monitor** to play **The Signal Box**, a lamp-pattern puzzle. Find the **glowing book in Projects** to play **Light the Lab**, a daily cable puzzle with a Top 5 leaderboard when the score service is connected. [Game guide](docs/GAME.md)

## Run locally

Use **Node.js 24** and npm. The site uses Next.js App Router and TypeScript.

```sh
npm ci
npm run dev
```

Open the [development site](http://localhost:3000). To check the static export, run:

```sh
npm run build
npm run preview
```

Open the [static preview](http://127.0.0.1:4173). The build writes the site to `out/`.

### Run the checks

Use the static export from `npm run build` and stop any standalone preview before running the browser suite. Playwright starts its own preview and uses installed Chrome by default.

```sh
npm run lint
npm run typecheck
npm test
```

## Edit and publish content

Staff use the protected `/dashboard/` route to edit Home, About, Research, Projects, People, and Publications. **Save draft** keeps edits private. **Publish saved draft** makes the record available to the next release build. Visitors see it after the verified export is deployed.

- **Local development and GitHub checks** use the approved content snapshot committed to the repository. GitHub Actions uploads a downloadable static review artifact.
- **A website release** builds from published Neon content using private configuration. Run `npm run cms:check`, `npm run cms:build`, and `npm run cms:verify` in that order, then deploy the verified `out/` directory. See the [CMS handoff](docs/CMS_HANDOFF.md) and [deployment guide](docs/DEPLOYMENT.md).

## Documentation

- **Site and design** — [Site structure](docs/SITE_STRUCTURE.md), [design system](docs/DESIGN_SYSTEM.md), and [game guide](docs/GAME.md)
- **Contributing** — [Development guide](docs/DEVELOPMENT.md), [testing guide](docs/TESTING.md), and [architecture](docs/ARCHITECTURE.md)
- **Content and releases** — [Content guidelines](docs/CONTENT_GUIDELINES.md), [CMS handoff](docs/CMS_HANDOFF.md), and [deployment guide](docs/DEPLOYMENT.md)
