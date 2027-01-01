// How an NPC made of a head and a body moves (owner, 2027-01-02): it breathes and looks
// about while it stands, and nods, mouths its words and gestures while it talks. Engine-free.

export interface NpcPose {
  sy: number; // breathing, about the feet
  angle: number; // the head's turn about the neck, degrees
  body: 'body_rest' | 'body_wave_a' | 'body_wave_b';
  head: 'head_rest' | 'head_talk_a' | 'head_talk_b';
}

const TAU = Math.PI * 2;
const bump = (x: number) => (x > 0 && x < 1 ? Math.sin(Math.PI * x) : 0);

// Mouth shapes in speaking order, and how long each lasts.
const MOUTH = ['head_talk_a', 'head_talk_b', 'head_rest', 'head_talk_b', 'head_talk_a', 'head_rest'] as const;
const MOUTH_S = 0.13;
// The arms: a beat at rest, then one gesture, the other, and back.
const ARMS = ['body_rest', 'body_wave_a', 'body_wave_b', 'body_wave_a', 'body_rest', 'body_wave_b'] as const;
const ARMS_S = 0.55;

// `t`: seconds alive; `talk`: seconds speaking, or null when silent.
export function npcPose(t: number, talk: number | null): NpcPose {
  const breath = Math.sin((t * TAU) / 3.2);
  const sy = 1 + 0.012 * breath;
  // A slow sway, and every few seconds a curious tilt.
  const sway = 1.2 * Math.sin((t * TAU) / 6.4) + 4 * bump(((t % 7.3) - 4) / 1.8);
  if (talk === null) return { sy, angle: sway, body: 'body_rest', head: 'head_rest' };
  return {
    sy,
    angle: sway + 2.6 * Math.sin((talk * TAU) / 0.9),
    body: ARMS[Math.floor(talk / ARMS_S) % ARMS.length],
    head: MOUTH[Math.floor(talk / MOUTH_S) % MOUTH.length],
  };
}
