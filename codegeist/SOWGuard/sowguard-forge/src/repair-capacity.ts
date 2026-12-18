import { z } from 'zod';

const candidateId = z.string().regex(/^[A-Za-z0-9_-]{1,32}$/);
const minutes = z.int().nonnegative().max(366 * 24 * 60);
export const repairCandidate = z.strictObject({
  id: candidateId, required: z.boolean(), minutes: minutes.nullable(),
  priority: z.int().nonnegative().max(100),
  dependsOn: z.array(candidateId).max(7),
});
export const repairPlan = z.strictObject({
  availableMinutes: minutes.nullable(), candidates: z.array(repairCandidate).min(1).max(8),
});

export function evaluateRepairCapacity(plan: z.infer<typeof repairPlan>) {
  const items = new Map(plan.candidates.map(item => [item.id, item]));
  if (items.size !== plan.candidates.length || !plan.candidates.some(item => item.required)) {
    return { outcome: 'invalid-candidates' } as const;
  }
  const closures = new Map<string, Set<string>>();
  const visiting = new Set<string>();
  function closure(id: string): Set<string> | undefined {
    const cached = closures.get(id);
    if (cached) return cached;
    const item = items.get(id);
    if (!item || visiting.has(id)) return;
    visiting.add(id);
    const result = new Set([id]);
    for (const dependency of item.dependsOn) {
      const inherited = closure(dependency);
      if (!inherited) return;
      for (const member of inherited) result.add(member);
    }
    visiting.delete(id);
    closures.set(id, result);
    return result;
  }

  const required = new Set<string>();
  for (const item of items.values()) {
    const memberIds = closure(item.id);
    if (!memberIds) return { outcome: 'invalid-dependencies' } as const;
    if (item.required) for (const id of memberIds) required.add(id);
  }
  function effort(ids: Set<string>) {
    let total = 0;
    for (const id of ids) {
      const estimate = items.get(id)!.minutes;
      if (estimate === null) return;
      total += estimate;
    }
    return total;
  }

  const requiredMinutes = effort(required);
  if (requiredMinutes === undefined || plan.availableMinutes === null) {
    return {
      outcome: 'capacity-unverified', included: [...required].sort(),
      deferred: [...items.keys()].filter(id => !required.has(id)).sort(),
    } as const;
  }
  if (requiredMinutes > plan.availableMinutes) {
    return { outcome: 'required-shortfall', requiredMinutes,
      shortfallMinutes: requiredMinutes - plan.availableMinutes } as const;
  }

  // With nonnegative effort, include each highest-priority feasible dependency closure.
  // This yields the lexicographically best feasible inclusion by priority then ID.
  const ranked = [...items.values()].filter(item => !required.has(item.id))
    .sort((a, b) => a.priority - b.priority || (a.id < b.id ? -1 : 1));
  let included = required;
  let totalMinutes = requiredMinutes;
  for (const item of ranked) {
    const candidate = new Set([...included, ...closures.get(item.id)!]);
    const minutes = effort(candidate);
    if (minutes === undefined || minutes > plan.availableMinutes) continue;
    included = candidate;
    totalMinutes = minutes;
  }
  return {
    outcome: 'required-fits', requiredMinutes, totalMinutes,
    included: [...included].sort(), deferred: ranked.filter(item => !included.has(item.id)).map(item => item.id),
  } as const;
}
