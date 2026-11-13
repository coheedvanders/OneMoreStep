export const SCENE_KEYS = {
  splash: 'SplashScene',
  home: 'HomeScene',
  petSelect: 'PetSelectScene',
  worldSelect: 'WorldSelectScene',
  customClimbs: 'CustomClimbsScene',
  playground: 'PlaygroundScene',
  climb: 'ClimbScene',
} as const;

export type SceneKey = (typeof SCENE_KEYS)[keyof typeof SCENE_KEYS];
