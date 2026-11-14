import * as THREE from 'three';
import { Terrain } from './objects/Terrain.js';
import { LSystem, seededRandom } from './objects/LSystem.js';
import { LSystemTree } from './objects/LSystemTree.js';
import { Log, LogMidPoly, LogLowPoly } from './objects/Log.js';
import { Rock } from './objects/Rock.js';
import { Bat } from './objects/Bat.js';
import { AirborneParticles } from './objects/AirborneParticles.js';
import { Drone } from './objects/Drone.js';
import { Mushroom } from './objects/Mushroom.js';
import { KeyframeAnimation } from './animation/KeyframeAnimation.js';
import { generateFlockPaths } from './animation/BatPaths.js';
import { AvoidingFlock } from './animation/AvoidingFlock.js';

import {
    TERRAIN_CONSTANTS,
    TREE_SPECIES,
    SHRUB_SPECIES,
    BAT_CONSTANTS,
    BAT_VARIANTS,
    BAT_FLIGHT_CONSTANTS,
    FLOCKING_CONSTANTS,
    AVOIDANCE_CONSTANTS,
    DRONE_PATROL_CONSTANTS,
    PARTICLES_CONSTANTS,
    ROCK_CONSTANTS,
    LOG_CONSTANTS,
    MUSHROOM_CONSTANTS,
    LOD_DISTANCES
} from './MyConstants.js';

/**
 *  This class contains the contents of out application
 */
class MyContents  {

    /**
       constructs the object
       @param {MyApp} app The application object
    */ 
    constructor(app) {
        this.app = app
        this.lodObjects = []
        this.windMaterials = []
        this.time = 0
        this.bats = []
        this.batAnimations = []
        this.batFlocks = []
        this.batPathHelpers = null
        this.flockBats = []
        this.batFlock = null

        // animation (gui)
        this.animationPaused = false
        this.animationSpeed = 1
        this.batMode = 'flocking'      // 'keyframes' or 'flocking'
        this.showBatPaths = false
        this.batSeed = BAT_FLIGHT_CONSTANTS.SEED
        this.dronePatrolEnabled = true
        this.showDangerRadius = false

        // flocking parameters (the flock reads them every frame, so the gui can change them)
        this.flockParams = {}
        this.resetFlockParams()

        this.wireframe = false
        this.seed = 1

        // plane related attributes
        this.diffusePlaneColor = "#00ffff"
        this.specularPlaneColor = "#777777"
        this.planeShininess = 30
        this.planeMaterial = new THREE.MeshPhongMaterial({ color: this.diffusePlaneColor, 
            specular: this.specularPlaneColor, emissive: "#000000", shininess: this.planeShininess })
    }

    /**
     * initializes the contents
     */
    init() {

        // add a point light on top of the model
        const pointLight = new THREE.PointLight( 0xffffff, 500, 0 );
        pointLight.position.set( 0, 20, 0 );
        this.app.scene.add( pointLight );

        // add a point light helper for the previous point light
        const sphereSize = 0.5;
        const pointLightHelper = new THREE.PointLightHelper( pointLight, sphereSize );
        this.app.scene.add( pointLightHelper );

        // add an ambient light
        const ambientLight = new THREE.AmbientLight( 0x555555 );
        this.app.scene.add( ambientLight );

        this.terrain = new Terrain({
            width: TERRAIN_CONSTANTS.WIDTH,
            depth: TERRAIN_CONSTANTS.DEPTH,
            color: TERRAIN_CONSTANTS.COLOR
        });
        this.app.cameraManager.setTerrain(this.terrain);
        this.terrain.onHeightmapReady = () => this.updateTerrainObjectPositions();
        this.app.scene.add(this.terrain);

        this.drone = new Drone({ scale: 0.5 });
        this.dronePlacement = { x: 1, z: 1, offset: 2 };
        this.terrain.placeObject(
            this.drone,
            this.dronePlacement.x,
            this.dronePlacement.z,
            this.dronePlacement.offset
        );
        this.app.scene.add(this.drone);
        this.createDronePatrol();
        this.createDangerRadiusHelper();

        const terrainSize = this.terrain.terrainMesh.geometry.parameters;
        this.particles = new AirborneParticles({
            count: PARTICLES_CONSTANTS.COUNT,
            width: terrainSize.width,
            depth: terrainSize.height,
            height: PARTICLES_CONSTANTS.HEIGHT,
            maxDistance: LOD_DISTANCES.LOW,
            terrain: this.terrain
        });
        this.app.scene.add(this.particles);

        // Forest Group _____________________________________________________________
        this.forestGroup = new THREE.Group();
        this.app.scene.add(this.forestGroup);


        // Ground Group _____________________________________________________________
        this.groundGroup = new THREE.Group();

        const createRockLOD = () => createLODObject(
            new Rock({
                radius: ROCK_CONSTANTS.RADIUS,
                texturePath: ROCK_CONSTANTS.TEXTURE_PATH,
                detail: 2
            }),
            new Rock({
                radius: ROCK_CONSTANTS.RADIUS,
                texturePath: ROCK_CONSTANTS.TEXTURE_PATH,
                detail: 1
            }),
            new Rock({
                radius: ROCK_CONSTANTS.RADIUS,
                texturePath: ROCK_CONSTANTS.TEXTURE_PATH,
                detail: 0
            })
        );

        const rock1 = createRockLOD();
        rock1.rotation.y = 0.6;
        rock1.scale.set(1.3, 1.0, 1.1);

        const rock2 = createRockLOD();
        rock2.rotation.y = 2.1;
        rock2.scale.setScalar(0.8);

        const rock3 = createRockLOD();
        rock3.scale.setScalar(0.45);

        this.rockPlacements = [
            { object: rock1, x: -2.8, z: 1.5 },
            { object: rock2, x: 2.4, z: 2.0 },
            { object: rock3, x: -2.1, z: 2.3 }
        ];
        for (const { object, x, z } of this.rockPlacements) {
            this.terrain.placeObject(object, x, z);
        }

        const logOptions = { radius: LOG_CONSTANTS.RADIUS, length: LOG_CONSTANTS.LENGTH };

        const highLog = new Log(logOptions);
        const logLOD = createLODObject(
            highLog,
            new LogMidPoly(logOptions),
            new LogLowPoly(logOptions)
        );

        const logTerrainOffset = LOG_CONSTANTS.RADIUS * 0.25;
        this.logPlacements = [{ object: logLOD, x: 0.5, z: -1.8, offset: logTerrainOffset }];
        this.terrain.placeObject(logLOD, 0.5, -1.8, logTerrainOffset);
        logLOD.rotation.y = Math.PI / 6;

        const logTop = LOG_CONSTANTS.RADIUS * 2;
        this.mushroomCluster = this.createMushroomCluster([
            // [x, y, z, rotY, tiltZ, scale]
            [-1.6, logTop - 0.05, 0.1,  0.0,  0.15, 1.0],  // on top
            [-1.3, logTop - 0.05, -0.1, 1.2, -0.10, 0.7],
            [ 1.2, logTop - 0.05, 0.0,  2.1,  0.05, 0.8],
            [ 0.4, 0, LOG_CONSTANTS.RADIUS + 0.3, 0.5, 0.00, 1.4], // on the ground
            [ 0.7, 0, LOG_CONSTANTS.RADIUS + 0.5, 2.8, 0.20, 0.9],
            [ 0.2, 0, LOG_CONSTANTS.RADIUS + 0.6, 4.0, -0.15, 0.6]
        ]);
        highLog.add(this.mushroomCluster);

        this.groundGroup.add(rock1, rock2, rock3, logLOD);
        this.lodObjects.push(rock1, rock2, rock3, logLOD);
        this.app.scene.add(this.groundGroup);


        // Vegetation Group _________________________________________________________
        this.vegetationGroup = new THREE.Group();
        this.app.scene.add(this.vegetationGroup);

        // trees and shrubs are generated only once, here
        this.createVegetation();

        // Bat Group ________________________________________________________________
        // bats with keyframe animation (flight paths)
        this.batColonyGroup = new THREE.Group();

        const numBats = BAT_FLIGHT_CONSTANTS.FLOCKS.reduce((sum, size) => sum + size, 0);

        for (let i = 0; i < numBats; i++) {
            const bat = this.createBat(i);
            this.bats.push(bat);
            this.batColonyGroup.add(bat);
        }

        this.createBatAnimations();
        this.app.scene.add(this.batColonyGroup);

        // bats with flocking
        this.flockColonyGroup = new THREE.Group();

        for (let i = 0; i < FLOCKING_CONSTANTS.COUNT; i++) {
            const bat = this.createBat(i);
            this.flockBats.push(bat);
            this.flockColonyGroup.add(bat);
        }

        this.batFlock = new AvoidingFlock(this.flockBats, this.flockParams, {
            center: new THREE.Vector3(0, 0, 0),
            radius: FLOCKING_CONSTANTS.AREA_RADIUS,
            minAltitude: FLOCKING_CONSTANTS.MIN_ALTITUDE,
            maxAltitude: FLOCKING_CONSTANTS.MAX_ALTITUDE,
            strength: FLOCKING_CONSTANTS.BOUNDS_STRENGTH,
            groundHeight: (x, z) => this.terrain.getHeightAt(x, z)
        }, {
            acceleration: AVOIDANCE_CONSTANTS.ESCAPE_ACCELERATION,
            speed: AVOIDANCE_CONSTANTS.ESCAPE_SPEED,
            panicTime: AVOIDANCE_CONSTANTS.PANIC_TIME
        });
        // the drone is a dangerous entity for the bats
        this.batFlock.addDanger(this.drone);
        this.startBatEmergence();
        this.app.scene.add(this.flockColonyGroup);

        this.updateBatMode();
    }

    /**
     * crepuscular emergence: the flocking bats leave the roost one at a time
     * (the roost depends on the terrain height, so it starts again when the terrain is ready)
     */
    startBatEmergence() {
        const { ROOST_X: x, ROOST_Z: z } = FLOCKING_CONSTANTS;
        const position = new THREE.Vector3(x, this.terrain.getHeightAt(x, z) + FLOCKING_CONSTANTS.ROOST_HEIGHT, z);

        // up and towards the center of the area (origin)
        const direction = new THREE.Vector3(-x, 0, -z).normalize().setY(1).normalize();

        this.batFlock.emerge({ position, direction, interval: FLOCKING_CONSTANTS.EMERGENCE_INTERVAL });
    }

    /**
     * flocking parameters back to the default values
     * (the same object is kept, because the flock and the gui use it)
     */
    resetFlockParams() {
        Object.assign(this.flockParams, {
            separation: FLOCKING_CONSTANTS.SEPARATION,
            alignment: FLOCKING_CONSTANTS.ALIGNMENT,
            cohesion: FLOCKING_CONSTANTS.COHESION,
            perceptionRadius: FLOCKING_CONSTANTS.PERCEPTION_RADIUS,
            separationRadius: FLOCKING_CONSTANTS.SEPARATION_RADIUS,
            fieldOfView: FLOCKING_CONSTANTS.FIELD_OF_VIEW,
            minSpeed: FLOCKING_CONSTANTS.MIN_SPEED,
            maxSpeed: FLOCKING_CONSTANTS.MAX_SPEED,
            maxAcceleration: FLOCKING_CONSTANTS.MAX_ACCELERATION,
            avoidance: AVOIDANCE_CONSTANTS.WEIGHT,
            avoidanceRadius: AVOIDANCE_CONSTANTS.RADIUS
        });
    }

    /**
     * transparent sphere around the drone with the danger radius (shown from the gui)
     */
    createDangerRadiusHelper() {
        this.dangerRadiusHelper = new THREE.Mesh(
            new THREE.SphereGeometry(1, 24, 16),
            new THREE.MeshBasicMaterial({ color: "#ff3333", wireframe: true, transparent: true, opacity: 0.35, depthWrite: false })
        );
        this.dangerRadiusHelper.visible = false;
        this.app.scene.add(this.dangerRadiusHelper);
    }

    /**
     * the sphere follows the drone and has the current danger radius
     */
    updateDangerRadiusHelper() {
        const radius = this.flockParams.avoidanceRadius;
        this.dangerRadiusHelper.visible = this.showDangerRadius && this.batMode === 'flocking' && radius > 0;
        if (!this.dangerRadiusHelper.visible) return;

        this.drone.getWorldPosition(this.dangerRadiusHelper.position);
        this.dangerRadiusHelper.scale.setScalar(radius);
    }

    /**
     * test patrol of the drone: a keyframe loop through the area of the bat colony
     * (only to test the avoidance of the bats, the user will control the drone later)
     * the animation moves an invisible target; the drone follows it above the terrain
     */
    createDronePatrol() {
        const positions = DRONE_PATROL_CONSTANTS.KEYFRAMES.map(([x, altitude, z]) => new THREE.Vector3(x, altitude, z));

        // constant speed: the time of each segment depends on its length
        const times = [0];
        positions.forEach((position, i) => {
            const next = positions[(i + 1) % positions.length];
            times.push(times[i] + position.distanceTo(next) / DRONE_PATROL_CONSTANTS.SPEED);
        });
        const duration = times.pop();

        this.dronePatrolTarget = new THREE.Object3D();
        this.dronePatrol = new KeyframeAnimation(this.dronePatrolTarget, { positions, times, duration });
        this.droneGroundHeight = undefined;

        // the animation turns +Z to the front, but the front of the drone (camera) is +X
        this.droneFrontRotation = new THREE.Quaternion()
            .setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2)
            .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -DRONE_PATROL_CONSTANTS.TILT));
    }

    /**
     * moves the drone along the patrol (smoothed terrain height, like the bats)
     * @param {number} delta
     */
    updateDronePatrol(delta) {
        this.dronePatrol.update(delta);

        const target = this.dronePatrolTarget.position;
        const ground = this.terrain.getHeightAt(target.x, target.z);
        const smoothing = 1 - Math.exp(-delta / DRONE_PATROL_CONSTANTS.GROUND_SMOOTHING);
        this.droneGroundHeight = this.droneGroundHeight === undefined
            ? ground
            : THREE.MathUtils.lerp(this.droneGroundHeight, ground, smoothing);

        this.drone.position.set(target.x, target.y + this.droneGroundHeight, target.z);
        this.drone.quaternion.copy(this.dronePatrolTarget.quaternion).multiply(this.droneFrontRotation);
    }

    /**
     * turns the test patrol on or off (off: the drone goes back to its place)
     */
    updateDronePatrolMode() {
        if (this.dronePatrolEnabled) return;

        const { x, z, offset } = this.dronePlacement;
        this.terrain.placeObject(this.drone, x, z, offset);
        this.drone.quaternion.identity();
        this.droneGroundHeight = undefined;
    }

    /**
     * creates a bat (each bat uses one of the bat types)
     * @param {number} i index of the bat
     */
    createBat(i) {
        return new Bat({
            scale: BAT_CONSTANTS.SCALE,
            color: BAT_CONSTANTS.COLOR,
            membraneColor: BAT_CONSTANTS.MEMBRANE_COLOR,
            flapPhase: Math.random() * Math.PI * 2,
            flapSpeed: 7 + Math.random() * 2,
            ...BAT_VARIANTS[i % BAT_VARIANTS.length]
        });
    }

    /**
     * shows only the bats of the selected mode (keyframes or flocking)
     */
    updateBatMode() {
        this.batColonyGroup.visible = this.batMode === 'keyframes';
        this.flockColonyGroup.visible = this.batMode === 'flocking';
        this.updateBatPathHelpers();
    }
    
    /**
     * generates the trees (one stand per species) and the shrubs with stochastic l-systems
     */
    createVegetation() {
        const random = seededRandom(this.seed);

        const treeStands = {
            // [x, z, rotY, scale]
            PINE: [
                [-6.0, -5.0, 0.3, 1.00],
                [-2.0, -7.5, 1.7, 1.10],
                [ 3.0, -6.5, 4.0, 0.90]
            ],
            OAK: [
                [ 7.0, -3.0, 2.2, 1.20],
                [ 7.5,  3.0, 5.1, 0.90],
                [ 4.0,  7.0, 0.9, 1.15]
            ],
            WILLOW: [
                [-1.5,  7.5, 3.3, 1.00],
                [-6.5,  4.5, 2.6, 1.25],
                [-8.0, -0.5, 5.8, 0.95]
            ]
        };

        this.trees = [];
        this.treePlacements = [];
        for (const [species, layout] of Object.entries(treeStands)) {
            const stand = new THREE.Group();
            for (const [x, z, rotY, scale] of layout) {
                const treeLOD = this.createPlantLOD(TREE_SPECIES[species], random);
                this.terrain.placeObject(treeLOD, x, z);
                treeLOD.rotation.y = rotY;
                treeLOD.scale.setScalar(scale);

                this.trees.push(treeLOD.levels[0].object);
                this.treePlacements.push({ object: treeLOD, x, z });
                stand.add(treeLOD);
            }
            this.forestGroup.add(stand);
        }

        // mushrooms at the base of a tree (added to the tree so they follow it)
        this.trees[1].add(this.createMushroomCluster([
            // [x, y, z, rotY, tiltZ, scale]
            [ 0.35, 0,  0.10, 0.0,  0.10, 0.9],
            [ 0.30, 0, -0.25, 1.5, -0.15, 0.6],
            [-0.25, 0,  0.30, 3.0,  0.05, 0.7]
        ]));

        const shrubLayout = [
            // [species, x, z, rotY, scale]
            ["BUSH", -5.2, -4.0, 0.4, 1.2],   // near trees
            ["BUSH",  2.2, -5.8, 1.9, 1.0],
            ["BUSH",  6.3,  2.0, 3.1, 1.3],
            ["FERN", -0.6,  6.6, 4.5, 1.0],
            ["BUSH", -7.2,  0.8, 2.3, 1.1],
            ["FERN", -4.3,  0.6, 5.0, 0.9],   // near rocks
            ["FERN",  3.5,  3.1, 0.8, 0.8],
            ["FERN", -1.6, -2.6, 2.7, 1.0]    // near log
        ];

        this.shrubPlacements = [];
        for (const [species, x, z, rotY, scale] of shrubLayout) {
            const shrubLOD = this.createPlantLOD(SHRUB_SPECIES[species], random);
            this.terrain.placeObject(shrubLOD, x, z);
            shrubLOD.rotation.y = rotY;
            shrubLOD.scale.setScalar(scale);
            this.shrubPlacements.push({ object: shrubLOD, x, z });
            this.vegetationGroup.add(shrubLOD);
        }
    }

    /**
     * Updates all tree roots after the terrain heightmap becomes available.
     */
    updateTreeTerrainPositions() {
        if (!this.treePlacements) return;

        for (const { object, x, z } of this.treePlacements) {
            this.terrain.placeObject(object, x, z);
        }
    }

    /**
     * Updates shrub roots after the terrain heightmap becomes available.
     */
    updateShrubTerrainPositions() {
        if (!this.shrubPlacements) return;

        for (const { object, x, z } of this.shrubPlacements) {
            this.terrain.placeObject(object, x, z);
        }
    }

    /**
     * creates the flight path of each bat (similar paths in the same flock)
     */
    createBatAnimations() {
        const random = seededRandom(this.batSeed);
        const paths = [];
        this.batFlocks = [];

        BAT_FLIGHT_CONSTANTS.FLOCKS.forEach((size, flock) => {
            for (let i = 0; i < size; i++) this.batFlocks.push(flock);

            const minAltitude = BAT_FLIGHT_CONSTANTS.MIN_ALTITUDE + flock * BAT_FLIGHT_CONSTANTS.ALTITUDE_STEP;
            const spread = BAT_FLIGHT_CONSTANTS.CENTER_SPREAD;

            paths.push(...generateFlockPaths(random, size, BAT_FLIGHT_CONSTANTS.FLOCK_SPACING, {
                center: new THREE.Vector3((random() - 0.5) * spread, 0, (random() - 0.5) * spread),
                keyframes: BAT_FLIGHT_CONSTANTS.KEYFRAMES,
                minRadius: BAT_FLIGHT_CONSTANTS.MIN_RADIUS,
                maxRadius: BAT_FLIGHT_CONSTANTS.MAX_RADIUS,
                minAltitude,
                maxAltitude: minAltitude + BAT_FLIGHT_CONSTANTS.ALTITUDE_BAND,
                minSpeed: BAT_FLIGHT_CONSTANTS.MIN_SPEED,
                maxSpeed: BAT_FLIGHT_CONSTANTS.MAX_SPEED
            }));
        });

        this.batAnimations = this.bats.map((bat, i) => new KeyframeAnimation(bat, paths[i]));
        this.batGroundHeights = [];
        this.placeBatsAboveTerrain(0);
        this.updateBatPathHelpers();
    }

    /**
     * shows the bat paths and their keyframes
     */
    updateBatPathHelpers() {
        if (this.batPathHelpers) {
            this.batPathHelpers.traverse((object) => {
                if (object.geometry) object.geometry.dispose();
                if (object.material) object.material.dispose();
            });
            this.app.scene.remove(this.batPathHelpers);
            this.batPathHelpers = null;
        }

        if (!this.showBatPaths || this.batMode !== 'keyframes') return;

        this.batPathHelpers = new THREE.Group();
        const keyframeGeometry = new THREE.SphereGeometry(0.15, 8, 6);
        const colors = BAT_FLIGHT_CONSTANTS.PATH_COLORS;
        const divisions = 200;

        this.batAnimations.forEach((animation, i) => {
            const color = colors[this.batFlocks[i] % colors.length];

            // smoothed terrain height
            const points = animation.curve.getPoints(divisions);
            const heights = points.map((point) => this.terrain.getHeightAt(point.x, point.z));
            const range = 10;
            const ground = heights.map((_, k) => {
                let sum = 0;
                for (let j = -range; j <= range; j++) {
                    sum += heights[THREE.MathUtils.euclideanModulo(k + j, heights.length)];
                }
                return sum / (2 * range + 1);
            });
            points.forEach((point, k) => point.y += ground[k]);

            const line = new THREE.Line(
                new THREE.BufferGeometry().setFromPoints(points),
                new THREE.LineBasicMaterial({ color })
            );
            this.batPathHelpers.add(line);

            const keyframeMaterial = new THREE.MeshBasicMaterial({ color });
            const keyframes = animation.curve.points;
            keyframes.forEach((keyframe, k) => {
                const index = Math.round((k / keyframes.length) * divisions);
                const marker = new THREE.Mesh(keyframeGeometry, keyframeMaterial);
                marker.position.set(keyframe.x, keyframe.y + ground[index], keyframe.z);
                this.batPathHelpers.add(marker);
            });
        });

        this.app.scene.add(this.batPathHelpers);
    }

    /**
     * adds the terrain height (smoothed) to the bats
     * @param {number} delta
     */
    placeBatsAboveTerrain(delta) {
        const smoothing = 1 - Math.exp(-delta / BAT_FLIGHT_CONSTANTS.GROUND_SMOOTHING);

        this.bats.forEach((bat, i) => {
            const ground = this.terrain.getHeightAt(bat.position.x, bat.position.z);
            const previous = this.batGroundHeights[i];

            this.batGroundHeights[i] = previous === undefined
                ? ground
                : THREE.MathUtils.lerp(previous, ground, smoothing);
            bat.position.y += this.batGroundHeights[i];
        });
    }

    /**
     * Updates objects placed directly on the terrain whenever the heightmap
     * becomes available or the terrain is changed.
     */
    updateTerrainObjectPositions() {
        this.updateTreeTerrainPositions();
        this.updateShrubTerrainPositions();
        this.updateBatPathHelpers();

        // the flocking bats emerge again from the roost on the real terrain
        if (this.batFlock) this.startBatEmergence();

        if (this.dronePlacement) {
            const { x, z, offset } = this.dronePlacement;
            this.terrain.placeObject(this.drone, x, z, offset);
        }

        if (this.rockPlacements) {
            for (const { object, x, z } of this.rockPlacements) {
                this.terrain.placeObject(object, x, z);
            }
        }

        if (!this.logPlacements) return;

        for (const { object, x, z, offset = 0 } of this.logPlacements) {
            this.terrain.placeObject(object, x, z, offset);
        }
    }

    /**
     * removes the current trees and shrubs and generates them again with this.seed
     */
    regenerateVegetation() {
        const removed = new Set();

        for (const group of [this.forestGroup, this.vegetationGroup]) {
            group.traverse((object) => {
                if (object.isLOD) removed.add(object);
                if (object.isInstancedMesh) object.dispose();
                if (object.isMesh) {
                    object.geometry.dispose();
                    object.material.dispose();
                }
            });
            group.clear();
        }

        this.lodObjects = this.lodObjects.filter((lod) => !removed.has(lod));
        this.windMaterials = [];
        this.createVegetation();
        this.updateTreeTerrainPositions();
        this.updateShrubTerrainPositions();
        this.setWireframe(this.wireframe);
    }

    /**
     * creates a plant with three levels of detail
     * high and mid use the same seed so they are the same plant
     * @param {Object} species an entry of TREE_SPECIES or SHRUB_SPECIES
     * @param {Function} random generator used to pick the plant's seed
     */
    createPlantLOD(species, random) {
        const seed = Math.floor(random() * 1e9);
        const string = new LSystem({ ...species, random: seededRandom(seed) }).generate();
        const wind = species === SHRUB_SPECIES.FERN;

        const make = (detail) => new LSystemTree({
            ...species,
            string,
            detail,
            wind,
            vines: Object.values(TREE_SPECIES).includes(species),
            random: seededRandom(seed)
        });

        const levels = [make(1), make(0.5), make(0.25)];
        const lod = createLODObject(...levels);

        for (const tree of levels) {
            if (wind) {
                this.windMaterials.push(tree.branches.material, tree.leaves.material);
            }
            if (tree.vines) this.windMaterials.push(tree.vines.material);
        }

        this.lodObjects.push(lod);
        return lod;
    }

    /**
     * creates a group of mushrooms
     * @param {number[][]} layout [x, y, z, rotY, tiltZ, scale] for each mushroom
     */
    createMushroomCluster(layout) {
        const cluster = new THREE.Group();
        for (const [x, y, z, rotY, tiltZ, scale] of layout) {
            const mushroom = new Mushroom({
                stemRadius: MUSHROOM_CONSTANTS.STEM_RADIUS,
                stemHeight: MUSHROOM_CONSTANTS.STEM_HEIGHT,
                capRadius: MUSHROOM_CONSTANTS.CAP_RADIUS,
                colorStem: MUSHROOM_CONSTANTS.COLOR_STEM,
                colorCap: MUSHROOM_CONSTANTS.COLOR_CAP
            });
            mushroom.position.set(x, y, z);
            mushroom.rotation.set(0, rotY, tiltZ);
            mushroom.scale.setScalar(scale);
            cluster.add(mushroom);
        }
        return cluster;
    }

    /**
     * switches between fill and wireframe mode on all the meshes
     * (particles are points so they don't have wireframe)
     * @param {boolean} value true for wireframe, false for fill
     */
    setWireframe(value) {
        this.wireframe = value
        const roots = [this.terrain, this.drone, this.forestGroup, this.groundGroup, this.vegetationGroup, this.batColonyGroup]

        for (const root of roots) {
            root.traverse((object) => {
                if (object.isMesh) {
                    const materials = Array.isArray(object.material) ? object.material : [object.material]
                    for (const material of materials) {
                        material.wireframe = value
                    }
                }
            })
        }
    }

    /**
     * updates the diffuse plane color and the material
     * @param {THREE.Color} value 
     */
    updateDiffusePlaneColor(value) {
        this.diffusePlaneColor = value
        this.planeMaterial.color.set(this.diffusePlaneColor)
    }
    /**
     * updates the specular plane color and the material
     * @param {THREE.Color} value 
     */
    updateSpecularPlaneColor(value) {
        this.specularPlaneColor = value
        this.planeMaterial.specular.set(this.specularPlaneColor)
    }
    /**
     * updates the plane shininess and the material
     * @param {number} value 
     */
    updatePlaneShininess(value) {
        this.planeShininess = value
        this.planeMaterial.shininess = this.planeShininess
    }

    /**
     * updates the contents
     * this method is called from the render method of the app
     * 
     */
    update(camera, delta) {
        const animationDelta = this.animationPaused ? 0 : delta * this.animationSpeed;
        this.time += animationDelta;

        if (this.drone) {
            if (this.dronePatrolEnabled) this.updateDronePatrol(animationDelta);
            this.drone.update(animationDelta);
            this.updateDangerRadiusHelper();
        }

        if (this.particles) {
            this.particles.update(animationDelta === 0 ? 0 : this.animationSpeed, camera);
        }

        // only the bats of the selected mode move
        if (this.batMode === 'keyframes') {
            for (const animation of this.batAnimations) {
                animation.update(animationDelta);
            }
            this.placeBatsAboveTerrain(animationDelta);
        } else {
            this.batFlock.update(animationDelta);
        }

        const activeBats = this.batMode === 'keyframes' ? this.bats : this.flockBats;
        for (const bat of activeBats) {
            bat.update(this.time);
        }

        for (const material of this.windMaterials) {
            material.uniforms.uTime.value = this.time;
        }

        if (camera) {
            for (let i = 0; i < this.lodObjects.length; i++) {
                this.lodObjects[i].update(camera);
            }
        }
    }

}


function createLODObject(highDetailMesh, mediumDetailMesh, lowDetailMesh) {
    const lod = new THREE.LOD();

    // Level 0: Max detail
    lod.addLevel(highDetailMesh, LOD_DISTANCES.HIGH);

    // Level 1: Medium details
    if (mediumDetailMesh) {
        lod.addLevel(mediumDetailMesh, LOD_DISTANCES.MEDIUM);
    }

    // Level 2: Low details
    if (lowDetailMesh) {
        lod.addLevel(lowDetailMesh, LOD_DISTANCES.LOW);
    }

    return lod;
}

export { MyContents };