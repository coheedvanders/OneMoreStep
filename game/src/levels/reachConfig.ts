import { PAWQUAKE } from '../config/abilityConfig';
import { MOMENTUM, MOVEMENT, PET_BODY } from '../config/petConfig';
import { MUSHROOM } from '../config/platformConfig';
import { mushroomShape } from '../platforms/BouncyMushroom';
import { wallShape } from '../platforms/WallBounceSurface';
import { allPets } from '../content/content';
import type { PetSkill } from '../../../shared/src/content/schema';
import { assistedReach, momentumReach, riseFor, type PlacementReach } from '../../../shared/src/levels/placement';
import type { ReachParams } from '../../../shared/src/levels/reach';
import { PLACEMENT } from '../../../shared/src/config/placementConfig';
import type { PlacementRules } from '../../../shared/src/levels/placement';
import { pusherRulesFor } from '../../../shared/src/levels/pushers';
import type { WorldContent } from '../../../shared/src/content/schema';
import { currentWorld } from '../content/content';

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

// The placement rules' reach for each kind of hop: a normal jump, a full-momentum
// jump, a pet's skill on a normal jump, and a double jump plus the skill. Built live
// (the random run, the endless Peak) it uses the pet being played.
export function placementReach(skill: PetSkill | undefined): PlacementReach {
  return reachWithSkillRise(skill ? skillRiseOf(skill, reachParamsFromConfig()) : 0);
}

// For saved climbs, which every pet plays (owner, 2026-10-23): the weakest pet's skill
// (Boba's carrot today), so its skill and double-jump gates can be made by
// every pet. A pet without a skill makes it 0, and then skill gates can't be placed.
export function climbReach(): PlacementReach {
  const p = reachParamsFromConfig();
  const rises = allPets().map((pet) => (pet.skill ? skillRiseOf(pet.skill, p) : 0));
  return reachWithSkillRise(rises.length ? Math.min(...rises) : 0);
}

function reachWithSkillRise(skillRise: number): PlacementReach {
  const p = reachParamsFromConfig();
  return {
    normal: p,
    momentum: momentumReach(p, MOMENTUM.jumpBoost, MOMENTUM.runSpeed),
    skill: assistedReach(p, { doubleJumps: 0, skillRise }),
    doubleJump: assistedReach(p, { doubleJumps: 1, skillRise }),
  };
}

// The extra rise a pet's skill adds to a normal jump: Pawquake's stomp; the carrot (owner,
// 2026-10-25), a perch to jump from again, so a fresh normal jump from where it was placed.
function skillRiseOf(skill: PetSkill, p: ReachParams): number {
  return riseFor(skill === 'pawquake' ? PAWQUAKE.upSpeed : MOVEMENT.jumpVelocity, p);
}

// The placement rules for a world (owner, 2026-10-28): its generated trunks' heights when
// it sets them (world.json platform.wallbounce.generatedHeight), else the rules' own.
// Its side-anchor art lets the generator place side anchors (owner, 2026-10-28); its
// pusher arm's length limits the arm (owner, 2026-10-31).
export function placementRules(world: WorldContent = currentWorld()): PlacementRules {
  const heights = world.platforms.wallbounce.generatedHeight;
  const anchor = world.platforms.sideAnchor;
  const { gates } = PLACEMENT.rules;
  return {
    ...PLACEMENT.rules,
    ...(heights ? { gates: { ...gates, wall: { ...gates.wall, height: [heights[0], heights[1]] } } } : {}),
    ...(anchor ? { sideAnchorGap: (anchor.surfaceX[0] - anchor.bbox[0]) / (anchor.surfaceX[1] - anchor.surfaceX[0]) } : {}),
    // The wall pusher's arm, fully out, is its art's own length (owner, 2026-10-31).
    pushers: pusherRulesFor(PLACEMENT.rules.pushers, world.pusher),
  };
}
