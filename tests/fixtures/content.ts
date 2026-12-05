import { seedEntries, toPublishedSnapshot, type Snapshot } from "../../cms/model.ts";

export function fixtureContent(): Snapshot {
  const seed = toPublishedSnapshot(seedEntries.map(entry => ({
    ...entry, published: entry.draft, publishedOrder: entry.order,
  })), []);
  return {
    ...seed,
    about: { ...seed.about, vision: "Fixture vision", mission: "Fixture mission", philosophy: "Fixture approach" },
    researchAreas: [{ id: "fixture-area", title: "Fixture research", description: "Fixture research description", category: "Methods" }],
    projects: [{
      id: "fixture-project", title: "Fixture project", description: "Fixture project description",
      subtitle: "Fixture subtitle", category: "Methods", year: 2026,
      links: [{ label: "Demo", href: "https://work.example.test/" }], relatedIds: ["fixture-area", "fixture-member"],
    }],
    people: [...seed.people, { id: "fixture-member", name: "Fixture member", role: "Master’s Students", initials: "FM" }],
    publications: [
      { id: "fixture-paper", title: "Fixture paper", authors: ["Fixture Author", "Second Author"], venue: "Fixture Venue", year: 2025, relatedIds: ["fixture-project"] },
      { id: "fixture-paper-new", title: "Newer fixture paper", authors: ["Fixture Author"], venue: "Fixture Venue", year: 2026, paper: { label: "Paper", href: "https://paper.example.test/" } },
    ],
  };
}
