import { MOVEMENT, PET_BODY } from '../config/petConfig';
import { MUSHROOM } from '../config/platformConfig';
import { MUSHROOM_SHAPE } from '../platforms/BouncyMushroom';
import { WALL_SHAPE } from '../platforms/WallBounceSurface';
import type { ReachParams } from './reach';

// The jump model's inputs, from the game's live values (MOVEMENT can change in the
// tuning panel, so read this when checking or generating, not once at startup).
export function reachParamsFromConfig(): ReachParams {
  return {
    jumpVelocity: MOVEMENT.jumpVelocity,
    gravity: MOVEMENT.gravity,
    runSpeed: MOVEMENT.runSpeed,
    bodyWidth: PET_BODY.width,
    bodyHeight: PET_BODY.height,
    launchVelocity: MUSHROOM.launchVelocity,
    capOfHost: MUSHROOM.capOfHostSurface,
    bodyOfCap: MUSHROOM_SHAPE.bodyOfCap,
    mushroomHeightPerHostWidth: MUSHROOM.capOfHostSurface * MUSHROOM_SHAPE.heightPerCap,
    trunkCorePerHeight: WALL_SHAPE.corePerHeight,
    trunkTopInsetPerHeight: WALL_SHAPE.topInsetPerHeight,
    // Measured peaks vs theory (TECH_STACK.md: 199 of 208 px; 389 of 433 px).
    jumpEfficiency: 199 / 208,
    launchEfficiency: 389 / 433,
    // TEMPORARY tuning: how comfortable a "reachable" jump must be.
    riseSafety: 0.85,
    reachSafety: 0.8,
  };
}
