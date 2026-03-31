import {
  pointerWithin,
  rectIntersection,
  type CollisionDetection,
} from "@dnd-kit/core";

// Pointer-first keeps hover intent intuitive. If the pointer is between thin rows/targets,
// fall back to active-rect intersection to reduce flicker on compact/touch interactions.
export const planEditorCollisionDetection: CollisionDetection = (args) => {
  const pointerHits = pointerWithin(args);
  if (pointerHits.length > 0) {
    return pointerHits;
  }

  return rectIntersection(args);
};
