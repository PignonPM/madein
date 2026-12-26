/** Résolution logique du jeu (pixels « pixel art »), en portrait. */
export const W = 240;
export const H = 432;

/** Zone de jeu. */
export const FIELD = { left: 10, right: 230, top: 28, bottom: H + 8 };
export const PADDLE_Y = 362;
export const PADDLE_H = 8;
/** Hauteur des robots aspirateurs, puis de la mousse, sous la raquette. */
export const ROBOT_Y = PADDLE_Y + 24;
export const BARRIER_Y = PADDLE_Y + 40;

export const BRICK = { w: 20, h: 10, cols: 11, rows: 16, left: 10, top: 42 };

/** Pas fixe de la simulation. */
export const STEP = 1 / 120;

export const START_LIVES = 3;
export const MAX_LIVES = 6;
