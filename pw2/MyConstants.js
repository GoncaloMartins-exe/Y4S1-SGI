export const TERRAIN_CONSTANTS = Object.freeze({
    WIDTH: 500,
    DEPTH: 500,
    COLOR: "#3f5a32"
});

export const TREE_CONSTANTS = Object.freeze({
    WIDTH: 0.4,
    HEIGHT: 2.2,
    COLOR_LOG: "#664507",
    COLOR_LEAF: "#226607"
});

export const LOG_CONSTANTS = Object.freeze({
    RADIUS: 0.4,
    LENGTH: 5,
    COLOR: "#664507"
});

export const ROCK_CONSTANTS = Object.freeze({
    RADIUS: 0.8,
    TEXTURE_PATH: "textures/rock.png"
});

export const MUSHROOM_CONSTANTS = Object.freeze({
    STEM_RADIUS: 0.05,
    STEM_HEIGHT: 0.3,
    CAP_RADIUS: 0.15,
    COLOR_STEM: "#e8dcc0",
    COLOR_CAP: "#a0522d"
});

export const BUSH_CONSTANTS = Object.freeze({
    RADIUS: 0.5,
    COLOR: "#2f4f1f"
});

export const BAT_CONSTANTS = Object.freeze({
    SCALE: 0.8,
    COLOR: "#222222",
    MEMBRANE_COLOR: "#3b2b2b"
});

// bat types used in the colony
export const BAT_VARIANTS = Object.freeze([
    {},                                                 // default
    {                                                   // big
        bodyLength: 0.6, wingSpan: 2.4, tipSweep: 0.4,
        membraneColor: "#4a3426"
    },
    {                                                   // small, long ears
        bodyLength: 0.4, bodyWidth: 0.26, bodyHeight: 0.22,
        earLength: 0.2, wingSpan: 1.3, wristRatio: 0.55, tipSweep: 0.15,
        color: "#2b2420", membraneColor: "#2a2a35"
    },
    {                                                   // raised wrists, short tail
        wristLift: 0.2, wristRatio: 0.35, tailLength: 0.2, footSpread: 0.08,
        membraneColor: "#352a3a"
    }
]);

export const PARTICLES_CONSTANTS = Object.freeze({
    COUNT: 800,
    WIDTH: 40,
    DEPTH: 40,
    HEIGHT: 12,
    SIZE: 0.08,
    COLOR: "#ffffff",
    OPACITY: 0.6
});

// LOD ----------------------------------------------------------------

export const LOD_DISTANCES = Object.freeze({
    HIGH: 0,
    MEDIUM: 20,
    LOW: 40
});

// ______Tree______

export const HIGH_SEGMENTS = {
    trunkRadial: 12,
    canopyWidth: 16,
    canopyHeight: 16,
    branchRadial: 8,
    coneRadial: 3
};

export const MID_SEGMENTS = Object.fromEntries(
    Object.entries(HIGH_SEGMENTS).map(([key, val]) => [
        key,
        Math.max(3, Math.round(val * 0.3))
    ])
);

// ______Log______

export const LOG_HIGH_SEGMENTS = 16;
export const LOG_MID_SEGMENTS = Math.max(4, Math.round(LOG_HIGH_SEGMENTS * 0.35)); // 6 segmentos