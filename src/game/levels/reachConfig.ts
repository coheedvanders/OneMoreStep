import { NITRO_POUNCE, PAWQUAKE } from '../config/abilityConfig';
import { MOMENTUM, MOVEMENT, PET_BODY } from '../config/petConfig';
import { MUSHROOM } from '../config/platformConfig';
import { mushroomShape } from '../platforms/BouncyMushroom';
import { wallShape } from '../platforms/WallBounceSurface';
import type { PetSkill } from '../content/schema';
import { assistedReach, momentumReach, riseFor, type RandomReach } from './randomRun';
import type { ReachParams } from './reach';

// The jump model's inputs, from the game's live values (MOVEMENT can change in the
// tuning panel, so read this when checking or generating, not once at startup).
export function reachParamsFromConfig(): ReachParams {
  const mushroom = mushroomShape();
  const trunk = wallShape();
  return {
    jumpVelocity: MOVEMENT.jumpVelocity,
    gravity: MOVEMENT.gravity,
    runSpeed: MOVEMENT.runSpeed,
    bodyWidth: PET_BODY.width,
    bodyHeight: PET_BODY.height,
    launchVelocity: MUSHROOM.launchVelocity,
    capOfHost: MUSHROOM.capOfHostSurface,
    bodyOfCap: mushroom.bodyOfCap,
    mushroomHeightPerHostWidth: MUSHROOM.capOfHostSurface * mushroom.heightPerCap,
    trunkCorePerHeight: trunk.corePerHeight,
    trunkTopInsetPerHeight: trunk.topInsetPerHeight,
    // Measured peaks vs theory (TECH_STACK.md: 199 of 208 px; 389 of 433 px).
    jumpEfficiency: 199 / 208,
    launchEfficiency: 389 / 433,
    // TEMPORARY tuning: how comfortable a "reachable" jump must be.
    riseSafety: 0.85,
    reachSafety: 0.8,
  };
}

// The random run's reach for each kind of hop (dev room, owner 2026-10-23): a normal
// jump, a full-momentum jump, the selected pet's skill on a normal jump, and a double
// jump plus the skill.
export function randomRunReach(skill: PetSkill | undefined): RandomReach {
  const p = reachParamsFromConfig();
  const skillRise = skill ? riseFor(SKILL_UP_SPEED[skill], p) : 0;
  return {
    normal: p,
    momentum: momentumReach(p, MOMENTUM.jumpBoost, MOMENTUM.runSpeed),
    skill: assistedReach(p, { doubleJumps: 0, skillRise }),
    doubleJump: assistedReach(p, { doubleJumps: 1, skillRise }),
  };
}

const SKILL_UP_SPEED: Record<PetSkill, number> = { nitroPounce: NITRO_POUNCE.upSpeed, pawquake: PAWQUAKE.upSpeed };
