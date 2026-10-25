export const SCENE_KEYS = {
  splash: 'SplashScene',
  home: 'HomeScene',
  petSelect: 'PetSelectScene',
  worldSelect: 'WorldSelectScene',
  playground: 'PlaygroundScene',
  climb: 'ClimbScene',
  editor: 'EditorScene',
} as const;

export type SceneKey = (typeof SCENE_KEYS)[keyof typeof SCENE_KEYS];
