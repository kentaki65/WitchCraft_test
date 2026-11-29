import type { Vec3 } from "../core/types";
import { type Target, subtractVec } from "./math";

export function findNearest(points: string[], target: Vec3): Target | undefined {
  if (points.some(e => !api.checkValid(e))) return undefined;

  const targets: Target[] = points.map(id => ({ id, position: api.getPosition(id) }));

  const nearest = targets.reduce<Target | undefined>((nearest, current) => {
    if (!nearest) return current;

    const [dx, dy, dz] = subtractVec(current.position, target);
    const [ndx, ndy, ndz] = subtractVec(nearest.position, target);

    const distance = dx * dx + dy * dy + dz * dz;
    const nearestDistance = ndx * ndx + ndy * ndy + ndz * ndz;

    return distance < nearestDistance ? current : nearest;
  }, undefined);

  return nearest;
}