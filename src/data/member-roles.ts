export const professorId = "yu-chieh-ho";
export const studentRoles = ["PhD Student", "Master’s Student", "Undergraduate Student"] as const;
export const memberRoles = ["Professor", ...studentRoles] as const;
export const roleHeadings = {
  Professor: "Professor",
  "PhD Student": "PhD Students",
  "Master’s Student": "Master’s Students",
  "Undergraduate Student": "Undergraduate Students",
};
export const studentStatuses = { active: "Active student", graduated: "Graduated" } as const;
export type StudentStatus = keyof typeof studentStatuses;

export function memberRole(role?: string) {
  if (role === "Assistant Professor") return "Professor";
  if (role === "Master’s Students") return "Master’s Student";
  return memberRoles.find(value => value === role);
}

export function memberGroups<T extends { role: string }>(people: readonly T[]) {
  return memberRoles.map(role => [role, people.filter(person => memberRole(person.role) === role)] as const)
    .filter(([, members]) => members.length);
}
