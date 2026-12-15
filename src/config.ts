/** Global engine constants. Tweak here to change the feel of the whole game. */
export const TILE = 16; // pixels per tile (sprite grid)
export const CHUNK = 32; // tiles per chunk side
export const WORLD_CHUNKS = 16; // chunks per world side
export const WORLD_TILES = CHUNK * WORLD_CHUNKS; // 512 x 512 tiles
export const WORLD_PX = WORLD_TILES * TILE;

/** Internal (virtual) resolution. Scaled up by an integer factor to fit the window. */
export const VIEW_W = 400;
export const VIEW_H = 225;

export const TICK = 1 / 60; // fixed simulation step
export const DAY_LENGTH = 480; // real seconds per in-game day
export const SEED = 20261215;

/** Reputation at or below this makes a faction attack on sight. */
export const HOSTILE_REP = -50;
/** Distance (px) at which NPCs notice crimes. */
export const WITNESS_RANGE = 150;
/** Radius in chunks around the player that is simulated. */
export const ACTIVE_CHUNKS = 1;

export const SAVE_KEY = 'shinobi-world-save-v1';
