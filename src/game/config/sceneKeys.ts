export const SCENE_KEYS = {
  splash: 'SplashScene',
  home: 'HomeScene',
  playground: 'PlaygroundScene',
} as const;

export type SceneKey = (typeof SCENE_KEYS)[keyof typeof SCENE_KEYS];
