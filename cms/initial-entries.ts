import type { Person } from "../src/data/content.ts";
import type { CmsEntry } from "./model.ts";

// Original records approved for initializing an empty database.
const homeIntroduction: { text: string } = { text: "iVector Lab is based in the Department of Computer Science and Information Engineering at National Dong Hwa University." };
const about = { introduction: "Based in Hualien, Taiwan, iVector Lab is part of National Dong Hwa University’s Department of Computer Science and Information Engineering." };
const people: readonly Person[] = [
  { id: "yu-chieh-ho", name: "Yu-Chieh Ho", role: "Assistant Professor", profile: { label: "Official profile", href: "https://sys.ndhu.edu.tw/RD/TeacherTreasury/tlist.aspx?tcher=13763" }, initials: "YH" },
  ...[
    ["Felix Ferdinand", "611521418", "Indonesia", "FF"],
    ["李彥龍", "611521207", "Taiwan", "李"],
    ["邱柏誠", "611521212", "Taiwan", "邱"],
    ["Vo Cong Vinh", "611421316", "Vietnam", "VCV"],
  ].map(([name, studentId, nationality, initials]) => ({ id: studentId, name, studentId, nationality, initials, email: studentId + "@gms.ndhu.edu.tw", role: "Master’s Students" })),
];

export const seedEntries: CmsEntry[] = [
  { id: "home", kind: "home", draft: { text: homeIntroduction.text }, sourceNote: "Approved institutional identity copy." },
  { id: "about", kind: "about", draft: { introduction: about.introduction }, sourceNote: "Approved institutional identity copy." },
  ...people.map(person => ({
    id: person.id,
    kind: "person" as const,
    draft: {
      name: person.name, alternateName: person.alternateName, role: person.role, studentId: person.studentId, email: person.email,
      nationality: person.nationality, initials: person.initials, interests: person.interests,
      skills: person.skills ? [...person.skills] : undefined, websiteUrl: person.websiteUrl,
      links: person.links ? [...person.links] : undefined, profileUrl: person.profile?.href,
    },
    sourceNote: person.profile?.href ?? "Member details supplied and approved by project owner on 2026-11-15.",
  })),
].map((entry, order) => ({ ...entry, order, revision: 1, publishedOrder: null, published: null, updatedAt: new Date(0).toISOString() } as CmsEntry));
