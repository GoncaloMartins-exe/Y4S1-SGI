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

// Controls the number of extra trees and the minimum distance between their trunks.
export const TREE_DISTRIBUTION = Object.freeze({
    COUNT: 1500,
    MIN_DISTANCE: 2
});

// Random shrub placements avoid tree trunks and each other, and are grouped
// into the same spatial cell size used for tree LOD batches.
export const SHRUB_DISTRIBUTION = Object.freeze({
    COUNT: 350,
    MIN_TREE_DISTANCE: 5,
    MIN_DISTANCE: 3,
    CHUNK_SIZE: 20
});

// L-System tree species
export const TREE_SPECIES = Object.freeze({
    OAK: {
        axiom: "FFFA",
        iterations: 4,
        rules: {
            A: [
                { prob: 0.45, successor: "F[&FLA]////[&FLA]////[&FLA]" },
                { prob: 0.35, successor: "F[&FLA]//////[&FLA]" },
                { prob: 0.20, successor: "F[&&FLA]/////[&FLA]" }
            ]
        },
        angle: 30, angleVariance: 10,
        length: 0.55, lengthVariance: 0.25, lengthDecay: 0.8,
        radius: 0.16, radiusDecay: 0.65, trunkTaper: 0.99, trunkCurve: 0.07, droop: -0.05,
        leafSize: 0.35, leafVariance: 0.4,
        colorLog: "#d0c8bc", colorLeaf: "#c3dca8", colorVariance: 0.05, foliageGain: 2.4
    },
    PINE: {
        axiom: "FFFAL",
        iterations: 6,
        rules: {
            A: [
                { prob: 0.5, successor: "FF[&&&BL]////[&&&BL]////[&&&BL]//A" },
                { prob: 0.5, successor: "FF[&&&BL]///[&&&BL]///[&&&BL]///[&&&BL]/A" }
            ],
            B: [
                { prob: 0.75, successor: "F[+FL][-FL]B" },
                { prob: 0.25, successor: "FB" }
            ]
        },
        angle: 30, angleVariance: 6,
        length: 0.4, lengthVariance: 0.15, lengthDecay: 0.75,
        radius: 0.1, radiusDecay: 0.5, trunkTaper: 0.99, trunkCurve: 0.01, droop: 0.08,
        leafSize: 0.28, leafVariance: 0.3,
        colorLog: "#ffffff", colorLeaf: "#b4c8dc", colorVariance: 0.04, foliageGain: 4
    },
    WILLOW: {
        axiom: "FFFA",
        iterations: 5,
        rules: {
            A: [
                { prob: 0.5, successor: "F[&B]////[&B]////[&B]" },
                { prob: 0.5, successor: "F[&B]//////[&B]A" }
            ],
            B: [
                { prob: 0.4, successor: "F[&D][^D]B" },
                { prob: 0.3, successor: "F[&B]B" },
                { prob: 0.3, successor: "F[/&D]B" }
            ],
            D: "FLFLD"
        },
        angle: 30, angleVariance: 8,
        length: 0.55, lengthVariance: 0.2, lengthDecay: 0.8,
        radius: 0.15, radiusDecay: 0.6, trunkTaper: 0.99, trunkCurve: 0.05, droop: 0.22,
        leafSize: 0.35, leafVariance: 0.3,
        colorLog: "#d8d0c4", colorLeaf: "#dcdcc8", colorVariance: 0.06, foliageGain: 1.5,
        vineCount: 26, vineLength: 2.2, vineRadius: 0.11, vineColor: "#c4ccac"
    }
});

// L-System shrub species
export const SHRUB_SPECIES = Object.freeze({
    BUSH: {
        axiom: "[B]/[&B]////[&B]////[&B]",
        iterations: 3,
        rules: {
            B: [
                { prob: 0.5, successor: "F[&FLB][^FLB]" },
                { prob: 0.3, successor: "F[&FLB]//[&FLB]" },
                { prob: 0.2, successor: "FLB" }
            ]
        },
        angle: 30, angleVariance: 10,
        length: 0.2, lengthVariance: 0.3, lengthDecay: 0.85,
        radius: 0.035, radiusDecay: 0.75, droop: 0.05,
        leafSize: 0.16, leafVariance: 0.35,
        colorLog: "#4a3a22", colorLeaf: "#c8dcc0", colorVariance: 0.05, foliageGain: 1.2
    },
    FERN: {
        axiom: "S",
        iterations: 6,
        rules: {
            S: [
                { prob: 0.5, successor: "[&D]//[&D]//[&D]//[&D]//[&D]" },
                { prob: 0.5, successor: "[&D]///[&D]///[&D]///[&&D]" }
            ],
            D: [
                { prob: 0.7, successor: "F[+FL][-FL]D" },
                { prob: 0.3, successor: "FLD" }
            ]
        },
        angle: 36, angleVariance: 8,
        length: 0.2, lengthVariance: 0.2, lengthDecay: 0.7,
        radius: 0.02, radiusDecay: 0.8, droop: 0.12,
        leafSize: 0.08, leafVariance: 0.3,
        colorLog: "#3d5a24", colorLeaf: "#d0e6b8", colorVariance: 0.06, foliageGain: 1.5
    }
});

export const LOG_CONSTANTS = Object.freeze({
    RADIUS: 0.17,               // like the trunks of the trees
    LENGTH: 3,
    COLOR: "#664507"
});

export const ROCK_CONSTANTS = Object.freeze({
    RADIUS: 0.8,
    TEXTURE_PATH: "textures/rock.jpg"
});

export const WATER_CONSTANTS = Object.freeze({
    // [x, z] of the two arms of the stream, from the edges of the map to the lake
    STREAMS: [
        [
            [100, -24], [92, -24.5], [84, -24], [76, -20], [68, -12], [60, -4], [52, 0], [44, -1],
            [37, -5], [30, -9.5], [22, -9.5], [16.5, -10.5], [11.5, -7.8], [7.8, -6], [4.6, -4.8],
            [1.2, -4.9], [-2.6, -3.8], [-6.6, -2.7], [-10, -2.4], [-12.5, 1]
        ],
        [
            [-100, 13], [-94, 12.5], [-86, 9], [-78, 14], [-70, 22.5], [-62, 29], [-54, 29],
            [-46, 24], [-38, 20.5], [-30, 18], [-24, 13], [-19, 7], [-14.5, 4]
        ]
    ],
    STREAM_WIDTH: 3.2,
    LAKE_X: -13,
    LAKE_Z: 3,
    LAKE_RADIUS: 5,
    CLEARANCE: 1                // free space between the water and the scattered plants and rocks
});

export const ROCK_DISTRIBUTION = Object.freeze({
    COUNT: 180,
    SAFE_ZONE_RADIUS: 15,
    MIN_TREE_DISTANCE: 4,
    MIN_SHRUB_DISTANCE: 3,
    MIN_ROCK_DISTANCE: 4,
    CHUNK_SIZE: 20
});

export const MUSHROOM_CONSTANTS = Object.freeze({
    STEM_RADIUS: 0.05,
    STEM_HEIGHT: 0.3,
    CAP_RADIUS: 0.15,
    COLOR_STEM: "#e8dcc0",
    COLOR_CAP: "#a0522d"
});

// fallen logs (with mushrooms on them) and mushrooms next to the trees, all over the forest
export const FOREST_FLOOR_DISTRIBUTION = Object.freeze({
    LOGS: 35,
    MUSHROOM_CLUSTERS: 70,
    SAFE_ZONE_RADIUS: 14,
    LOG_SPACING: 14,
    LOG_CLEARANCE: 1.2,         // free space between a log and the trees, shrubs and rocks
    CLUSTER_SPACING: 5,
    MUSHROOM_DISTANCE: 38       // further away the mushrooms are not drawn
});

export const BUSH_CONSTANTS = Object.freeze({
    RADIUS: 0.5,
    COLOR: "#2f4f1f"
});

export const BAT_CONSTANTS = Object.freeze({
    SCALE: 0.8,
    COLOR: "#54433a",
    MEMBRANE_COLOR: "#3a2c2a"
});

// bat types used in the colony
export const BAT_VARIANTS = Object.freeze([
    {},                                                 // default
    {                                                   // big
        bodyLength: 0.46, bodyWidth: 0.23, bodyHeight: 0.22, wingSpan: 2.4, tipSweep: 0.65,
        membraneColor: "#45342b"
    },
    {                                                   // small, long ears
        bodyLength: 0.3, bodyWidth: 0.18, bodyHeight: 0.17,
        earLength: 0.17, wingSpan: 1.4, wristRatio: 0.4, tipSweep: 0.35,
        color: "#6b625b", membraneColor: "#35323a"
    },
    {                                                   // raised wrists, short tail
        wristLift: 0.18, wristRatio: 0.32, tailLength: 0.1, footSpread: 0.09,
        membraneColor: "#3b2f35"
    }
]);

// bat flight paths
export const BAT_FLIGHT_CONSTANTS = Object.freeze({
    FLOCKS: [3, 2, 1],          // bats in each flock
    SEED: 7,
    KEYFRAMES: 7,
    CENTER_SPREAD: 40,
    MIN_RADIUS: 3,
    MAX_RADIUS: 8,
    MIN_ALTITUDE: 7.5,          // above the terrain
    ALTITUDE_BAND: 1,
    ALTITUDE_STEP: 3,           // between flocks
    MIN_SPEED: 2.5,
    MAX_SPEED: 4,
    FLOCK_SPACING: 2.5,
    GROUND_SMOOTHING: 0.5,
    PATH_COLORS: ["#ffcc33", "#33ccff", "#ff5577"]
});

// bat colony with flocking (boids)
export const FLOCKING_CONSTANTS = Object.freeze({
    COUNT: 120,
    // rule weights
    SEPARATION: 3,
    ALIGNMENT: 1,
    COHESION: 1,
    PERCEPTION_RADIUS: 4,
    SEPARATION_RADIUS: 2,       // a bit more than the wingspan
    FIELD_OF_VIEW: 270,         // degrees
    MIN_SPEED: 2,               // bats cannot hover
    MAX_SPEED: 4.5,
    MAX_ACCELERATION: 4,
    // area where each group flies, around its roost
    AREA_RADIUS: 15,
    MIN_ALTITUDE: 4,            // above the terrain
    MAX_ALTITUDE: 10,
    BOUNDS_STRENGTH: 2,
    // crepuscular emergence: the bats leave hollows in trees around the center of the forest, one at a time
    ROOSTS: 6,
    ROOST_SPREAD: 40,           // distance from the center to the furthest roost
    ROOST_HEIGHT: 1.5,          // above the terrain
    EMERGENCE_INTERVAL: 0.08     // average time between two bats (seconds)
});

// avoidance rule: the bats flee abruptly from dangerous entities (the drone)
export const AVOIDANCE_CONSTANTS = Object.freeze({
    WEIGHT: 1,
    RADIUS: 4,
    ESCAPE_ACCELERATION: 6,     // multiples of the max acceleration (abrupt)
    ESCAPE_SPEED: 1.6,          // multiples of the max speed
    PANIC_TIME: 1,              // seconds escaping after the danger is gone
    TREE_WEIGHT: 3,
    TREE_RADIUS: 2,
    BODY_RADIUS: 0.5            // the bats never get closer than this to a tree
});

export const PICKING_CONSTANTS = Object.freeze({
    HIGHLIGHT_COLOR: "#ffb347"
});

// monitoring mission of the drone: species to register with the drone camera
export const SURVEY_CONSTANTS = Object.freeze({
    SPECIES: {
        BAT: 'BAT',
        OWL: 'OWL',
        FIREFLY: 'FIREFLIES',
        MUSHROOM: 'GLOWING MUSHROOM',
        OAK: 'OAK',
        PINE: 'PINE',
        WILLOW: 'WILLOW',
        BUSH: 'BUSH',
        FERN: 'FERN'
    },
    RANGE: 20,
    SCAN_TIME: 2,               // seconds with the species in the crosshair
    MIN_ANIMAL_DISTANCE: 4,     // the bats flee from a drone closer than this
    AIM_ANGLE: 0.09,            // tolerance of the crosshair for the small species (radians)
    SEARCH_INTERVAL: 0.1,
    LOST_TIME: 0.6              // seconds to find the species again before the scan starts over
});

// test patrol of the drone through the area of the bat colony
// (only to test the avoidance, the user will control the drone later)
export const DRONE_PATROL_CONSTANTS = Object.freeze({
    // [x, altitude above the terrain, z]
    KEYFRAMES: [
        [ 8, 7,  0],
        [ 3, 6,  6],
        [-4, 8,  5],
        [-8, 6, -1],
        [-3, 7, -7],
        [ 4, 6, -5]
    ],
    SPEED: 3,
    TILT: 0.15,                 // radians, nose down while flying forward
    GROUND_SMOOTHING: 0.5
});

// drone piloted by the user with the keyboard (W/S, A/D, I/J)
export const DRONE_CONTROL_CONSTANTS = Object.freeze({
    MOVE_SPEED: 4,              // base moving speed, units per second (gui)
    ROTATION_SPEED: 90,         // base rotating speed, degrees per second (gui)
    VERTICAL_SPEED_RATIO: 0.6,  // up / down speed relative to the moving speed
    ACCELERATION_TIME: 0.35,    // seconds to get close to the speed asked by the keys
    MIN_ALTITUDE: 0.5,          // height above the terrain
    MAX_ALTITUDE: 30,
    BOUNDS_MARGIN: 5,           // distance kept from the edges of the terrain
    MAX_PITCH: 0.25,            // radians, nose down at full forward speed
    MAX_ROLL: 0.3,              // radians, sideways lean when turning at full speed
    TILT_TIME: 0.2,
    PROPELLER_BOOST: 0.6        // propellers 60% faster at full effort
});

// third person camera that follows the drone
export const DRONE_CAMERA_CONSTANTS = Object.freeze({
    DISTANCE: 3,                // behind the drone (the mouse wheel changes it)
    MIN_DISTANCE: 1.5,
    MAX_DISTANCE: 12,
    ZOOM_SPEED: 0.001,          // per unit of wheel movement
    HEIGHT_RATIO: 0.4,          // height above the drone relative to the distance
    LOOK_HEIGHT: 0.3,           // the camera looks a little above the drone
    FOLLOW_TIME: 0.15,          // seconds to get close to its place behind the drone
    TERRAIN_CLEARANCE: 0.5
});

// view through the telescope of the watchtower: drag to look around, mouse wheel to zoom
export const TELESCOPE_CONSTANTS = Object.freeze({
    FIELD_OF_VIEW: 50,
    MIN_ZOOM: 1,
    MAX_ZOOM: 8,
    ZOOM_SPEED: 0.0015,         // per unit of wheel movement
    ZOOM_TIME: 0.12             // seconds to get close to the chosen zoom
});

// owl: a predator of the bats, with a keyframe loop through the colony
export const OWL_CONSTANTS = Object.freeze({
    // [x, altitude above the terrain, z]
    KEYFRAMES: [
        [ 9, 9,  3],
        [ 3, 8,  9],
        [-6, 9,  7],
        [-9, 7, -2],
        [-2, 6, -1],
        [ 5, 8, -8]
    ],
    SPEED: 4.5,
    SCALE: 1.3,
    COLOR: "#7a5a3a",
    WING_COLOR: "#6b4a2c",
    FACE_COLOR: "#d9c3a0",
    EYE_COLOR: "#ffb000",
    FLAP_SPEED: 6,
    GROUND_SMOOTHING: 0.5
});

export const PARTICLES_CONSTANTS = Object.freeze({
    COUNT: 20000,
    HEIGHT: 12,
    SIZE: 0.08,
    COLOR: "#b48cff",
    OPACITY: 0.9,
    MIN_SPEED: 0.2,
    MAX_SPEED: 0.8
});

// WATCHTOWER ---------------------------------------------------------

export const WATCHTOWER_CONSTANTS = Object.freeze({
    X: 18,
    Z: 30,
    ROTATION: -0.5,
    CLEARANCE: 6            // no trees, shrubs, rocks or logs closer than this
});

// LOD ----------------------------------------------------------------

export const LOD_DISTANCES = Object.freeze({
    HIGH: 0,
    MEDIUM: 20,
    LOW: 40
});

export const FOG_CONSTANTS = Object.freeze({
    COLOR: 0x000000,
    NEAR: 40,
    FAR: 110,
    CAMERA_FAR: 150
});

export const TREE_LOD_DISTANCES = Object.freeze({
    HIGH: 0,
    MEDIUM: 35,
    LOW: 65
});

export const ROCK_LOD_DISTANCES = Object.freeze({
    HIGH: 0,
    MEDIUM: 12,
    LOW: 28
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

// ______Hitboxes______

export const HITBOX_CONSTANTS = Object.freeze({
    OPACITY: 0.85,
    COLORS: {
        tree: "#2ecc71",
        treeTrunk: "#f59e0b",
        treeBranch: "#c2410c",
        drone: "#00e5ff",
        bush: "#a3e635",
        log: "#d97706",
        owl: "#f43f5e",
        rock: "#94a3b8",
        tower: "#f59e0b",
        bat: "#c084fc"
    }
});

export const DRONE_HITBOX = Object.freeze({
    HALF_X: 1.06,
    HALF_Y: 0.31,
    HALF_Z: 1.06,
    CENTER_Y: -0.145
});
