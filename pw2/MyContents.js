import * as THREE from 'three';
import { Terrain } from './objects/Terrain.js';
import { LSystem, seededRandom } from './objects/LSystem.js';
import { LSystemTree } from './objects/LSystemTree.js';
import { Log, LogMidPoly, LogLowPoly } from './objects/Log.js';
import { Rock } from './objects/Rock.js';
import { Bat } from './objects/Bat.js';
import { AirborneParticles } from './objects/AirborneParticles.js';
import { SporeParticles } from './objects/SporeParticles.js';
import { FireflyParticles } from './objects/FireflyParticles.js';
import { Drone } from './objects/Drone.js';
import { Owl } from './objects/Owl.js';
import { Mushroom } from './objects/Mushroom.js';
import { setMushroomNoiseTime, setMushroomNoiseEnabled } from './objects/MushroomNoise.js';
import { Stream, Puddle, createWaterVideoTexture, createWaterMaterial } from './objects/Water.js';
import { KeyframeAnimation } from './animation/KeyframeAnimation.js';
import { generateFlockPaths } from './animation/BatPaths.js';
import { AvoidingFlock } from './animation/AvoidingFlock.js';
import { DroneController } from './controls/DroneController.js';
import { Picker } from './controls/Picker.js';
import { SpatialIndex } from './spatial/SpatialIndex.js';
import { scatteredTrees } from './spatial/TreeCollider.js';
import { TreeHitboxCollision } from './spatial/TreeHitboxCollision.js';
import { SpatialDebug } from './spatial/SpatialDebug.js';
import { Hitbox, computeLocalBox } from './spatial/Hitbox.js';
import { SceneLighting } from './lighting/SceneLighting.js';
import { setMoonShadowFocus, castsVisibleShadow } from './lighting/ShadowConfig.js';

import {
    TERRAIN_CONSTANTS,
    TREE_SPECIES,
    TREE_DISTRIBUTION,
    SHRUB_DISTRIBUTION,
    SHRUB_SPECIES,
    BAT_CONSTANTS,
    BAT_VARIANTS,
    BAT_FLIGHT_CONSTANTS,
    FLOCKING_CONSTANTS,
    AVOIDANCE_CONSTANTS,
    DRONE_PATROL_CONSTANTS,
    DRONE_CONTROL_CONSTANTS,
    OWL_CONSTANTS,
    PARTICLES_CONSTANTS,
    ROCK_CONSTANTS,
    ROCK_DISTRIBUTION,
    ROCK_LOD_DISTANCES,
    LOG_CONSTANTS,
    MUSHROOM_CONSTANTS,
    LOD_DISTANCES,
    TREE_LOD_DISTANCES,
    PICKING_CONSTANTS
} from './MyConstants.js';

const lodShadowFrustum = new THREE.Frustum();
const lodShadowProjection = new THREE.Matrix4();
const lodShadowBounds = new THREE.Box3();
const lodShadowTreeMatrix = new THREE.Matrix4();
const lodShadowTreePosition = new THREE.Vector3();
const lodShadowTreeScale = new THREE.Vector3();
const lodShadowTreeRotation = new THREE.Quaternion();
const lodShadowYAxis = new THREE.Vector3(0, 1, 0);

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
        this.flockingBatCount = FLOCKING_CONSTANTS.COUNT

        // animation (gui)
        this.animationPaused = false
        this.animationSpeed = 1
        this.batMode = 'flocking'      // 'keyframes' or 'flocking'
        this.showBatPaths = false
        this.batSeed = BAT_FLIGHT_CONSTANTS.SEED
        this.dronePatrolEnabled = false    // the user pilots the drone (the patrol is only a test)
        this.showDangerRadius = false

        // base speeds of the drone piloted by the user (the controller reads them every frame)
        this.droneControlParams = {
            moveSpeed: DRONE_CONTROL_CONSTANTS.MOVE_SPEED,
            rotationSpeed: DRONE_CONTROL_CONSTANTS.ROTATION_SPEED
        }
        this.owlEnabled = true

        // flocking parameters (the flock reads them every frame, so the gui can change them)
        this.flockParams = {}
        this.resetFlockParams()

        this.wireframe = false
        this.seed = 1
        this.oakBumpMapEnabled = false;
        this.oakMipmapsEnabled = true;
        this.terrainDisplacementEnabled = true;
        this.terrainAnisotropyEnabled = true;
        this.waterVideoPlaying = true;
        this.mushroomNoiseEnabled = true;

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

        this.lighting = new SceneLighting(this.app.scene);

        this.terrain = new Terrain({
            width: TERRAIN_CONSTANTS.WIDTH,
            depth: TERRAIN_CONSTANTS.DEPTH,
            color: TERRAIN_CONSTANTS.COLOR
        });
        this.app.cameraManager.setTerrain(this.terrain);
        this.terrain.onHeightmapReady = () => this.updateTerrainObjectPositions();
        this.app.scene.add(this.terrain);
        this.setTerrainAnisotropyEnabled(this.terrainAnisotropyEnabled);

        this.drone = new Drone({ scale: 0.5 });
        this.dronePlacement = { x: 1, z: 1, offset: 2 };
        this.terrain.placeObject(
            this.drone,
            this.dronePlacement.x,
            this.dronePlacement.z,
            this.dronePlacement.offset
        );
        this.app.scene.add(this.drone);
        this.app.cameraManager.setDrone(this.drone);
        this.createDronePatrol();
        this.createDroneController();
        this.attachDroneLightsKey();
        this.attachHitboxKey();
        this.createOwl();

        const terrainSize = { width: this.terrain.terrainWidth, height: this.terrain.terrainWidth };
        this.particles = new AirborneParticles({
            count: PARTICLES_CONSTANTS.COUNT,
            width: terrainSize.width,
            depth: terrainSize.height,
            height: PARTICLES_CONSTANTS.HEIGHT,
            size: PARTICLES_CONSTANTS.SIZE,
            color: PARTICLES_CONSTANTS.COLOR,
            opacity: PARTICLES_CONSTANTS.OPACITY,
            minSpeed: PARTICLES_CONSTANTS.MIN_SPEED,
            maxSpeed: PARTICLES_CONSTANTS.MAX_SPEED,
            maxDistance: LOD_DISTANCES.LOW,
            terrain: this.terrain
        });
        this.app.scene.add(this.particles);

        // Forest Group _____________________________________________________________
        this.forestGroup = new THREE.Group();
        this.app.scene.add(this.forestGroup);


        // Ground Group _____________________________________________________________
        this.groundGroup = new THREE.Group();

        const createRockLOD = () => this.createRockLOD();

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
        for (const { object, x, z, offset = 0 } of this.rockPlacements) {
            this.terrain.placeObject(object, x, z, offset);
        }

        const logOptions = { radius: LOG_CONSTANTS.RADIUS, length: LOG_CONSTANTS.LENGTH };

        const highLog = new Log(logOptions);
        const midLog = new LogMidPoly(logOptions);
        const lowLog = new LogLowPoly(logOptions);
        const oakBarkMap = this.loadOakTextures().barkMap;
        const oakRingsMap = loadTreeTexture('assets/oak-rings.jpeg', 1, 1);
        for (const logLevel of [highLog, midLog, lowLog]) {
            logLevel.material.map = oakBarkMap;
            logLevel.material.color.set(0xffffff);
            logLevel.material.needsUpdate = true;
        }
        for (const logLevel of [highLog, midLog]) {
            const endMaterial = logLevel.material.clone();
            endMaterial.map = oakRingsMap;
            logLevel.mesh.material = [logLevel.material, endMaterial, endMaterial];
        }
        const logLOD = createLODObject(
            highLog,
            midLog,
            lowLog
        );
        logLOD.userData.isLog = true;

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
        this.mushroomCluster.userData.excludeFromHitbox = true;
        highLog.add(this.mushroomCluster);

        this.groundGroup.add(rock1, rock2, rock3, logLOD);
        this.lodObjects.push(rock1, rock2, rock3, logLOD);
        this.app.scene.add(this.groundGroup);

        this.createWater();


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
        this.createBatFlock(this.flockingBatCount);
        this.createDangerRadiusHelpers();
        this.app.scene.add(this.flockColonyGroup);

        this.updateBatMode();

        this.createSpatialIndex();
        this.hitbox = new Hitbox(this);
        this.picker = new Picker(this.app, this.spatialIndex, PICKING_CONSTANTS.HIGHLIGHT_COLOR);
    }

    createBatFlock(count) {
        for (const bat of this.flockBats) disposeObject(bat);
        this.flockColonyGroup.clear();

        this.flockBats = [];
        for (let i = 0; i < count; i++) {
            const bat = this.createBat(i);
            this.flockBats.push(bat);
            this.flockColonyGroup.add(bat);
        }

        this.batFlock = new AvoidingFlock(this.flockBats, this.flockParams, {
            center: new THREE.Vector3(0, 0, 0),
            radius: FLOCKING_CONSTANTS.AREA_RADIUS * Math.sqrt(Math.max(1, count / FLOCKING_CONSTANTS.COUNT)),
            minAltitude: FLOCKING_CONSTANTS.MIN_ALTITUDE,
            maxAltitude: FLOCKING_CONSTANTS.MAX_ALTITUDE,
            strength: FLOCKING_CONSTANTS.BOUNDS_STRENGTH,
            groundHeight: (x, z) => this.terrain.getHeightAt(x, z)
        }, {
            acceleration: AVOIDANCE_CONSTANTS.ESCAPE_ACCELERATION,
            speed: AVOIDANCE_CONSTANTS.ESCAPE_SPEED,
            panicTime: AVOIDANCE_CONSTANTS.PANIC_TIME
        });
        // the drone and the owl are dangerous entities for the bats
        this.batFlock.addDanger(this.drone);
        this.batFlock.addDanger(this.owl);
        this.batFlock.setSpatialIndex(this.spatialIndex ?? null);
        this.startBatEmergence();
    }

    setFlockingBatCount(count) {
        this.flockingBatCount = count;
        this.createBatFlock(count);
        this.indexDynamicObjects();
        this.setWireframe(this.wireframe);
        if (this.hitbox?.visible) this.hitbox.build();
    }

    /**
     * spatial index (bvh) of the scene: trees, shrubs, rocks, log, mushrooms, drone, owl and flocking bats
     * (the terrain is added when its heightmap is loaded)
     */
    createSpatialIndex() {
        this.spatialIndex = new SpatialIndex();
        this.treeHitboxCollision = new TreeHitboxCollision(this.spatialIndex);
        this.indexStaticObjects();
        this.indexDynamicObjects();
        this.batFlock.setSpatialIndex(this.spatialIndex);

        if (this.terrain.heightmapReady) this.spatialIndex.setTerrain(this.terrain);

        // shows the boxes of the bvh (gui)
        this.spatialDebug = new SpatialDebug(this.app.scene, this.spatialIndex);
    }

    indexDynamicObjects() {
        const index = this.spatialIndex;
        if (this.picker) this.picker.select(null);
        index.clearDynamic();

        index.addDynamic(this.drone, 'drone');
        index.addDynamic(this.owl, 'owl');
        for (const bat of this.flockBats) {
            index.addDynamic(bat, 'bat');
        }
        index.buildDynamic();
    }

    updateQueryMode() {
        if (this.spatialIndex.useBVH) this.spatialIndex.update();
    }

    recordFrameTime(start) {
        if (this.spatialIndex) this.spatialIndex.recordTime('frame', start);
    }

    /**
     * static objects of the spatial index (for the LODs, the high detail level)
     * it is called again when they change (terrain loaded, vegetation regenerated)
     */
    indexStaticObjects() {
        const index = this.spatialIndex;
        if (this.picker) this.picker.select(null);
        index.clearStatic();

        for (const tree of this.trees) {
            index.addStatic(tree, 'tree', { hitboxParts: tree.getHitboxParts() });
        }
        for (const { object, box, collider } of scatteredTrees(this.treeBatches, this.terrain)) {
            index.addStatic(object, 'tree', {
                box,
                collider,
                hitboxParts: object.userData.tree?.hitboxParts ?? null
            });
        }
        for (const { object } of this.shrubPlacements) {
            const shrub = object.levels[0].object;
            index.addStatic(shrub, 'shrub', { hitboxParts: { foliage: shrub.getHitboxParts().foliage } });
        }
        for (const { object } of this.rockPlacements) {
            index.addStatic(object, 'rock', { hitboxParts: { box: computeLocalBox(object) } });
        }
        for (const { object } of this.logPlacements) {
            const log = object.levels[0].object;
            index.addStatic(log, 'log', { hitboxParts: { trunk: computeLocalBox(log) } });
        }

        // mushrooms are inside other objects (log and a tree), each one is an entity of its own
        for (const root of [this.forestGroup, this.groundGroup]) {
            root.traverse((object) => {
                if (object instanceof Mushroom) index.addStatic(object, 'mushroom');
            });
        }

        index.buildStatic();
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

        const interval = FLOCKING_CONSTANTS.EMERGENCE_INTERVAL * FLOCKING_CONSTANTS.COUNT / Math.max(this.flockBats.length, 1);

        this.batFlock.emerge({ position, direction, interval });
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
            avoidanceRadius: AVOIDANCE_CONSTANTS.RADIUS,
            treeAvoidance: AVOIDANCE_CONSTANTS.TREE_WEIGHT,
            treeAvoidanceRadius: AVOIDANCE_CONSTANTS.TREE_RADIUS
        });
    }

    /**
     * spheres that show the danger radius around each danger
     */
    createDangerRadiusHelpers() {
        const geometry = new THREE.SphereGeometry(1, 24, 16);
        const material = new THREE.MeshBasicMaterial({
            color: "#ff3333", wireframe: true, transparent: true, opacity: 0.35, depthWrite: false
        });

        this.dangerRadiusHelpers = this.batFlock.dangers.map(() => {
            const sphere = new THREE.Mesh(geometry, material);
            sphere.visible = false;
            this.app.scene.add(sphere);
            return sphere;
        });
    }

    /**
     * each sphere follows its danger and has the current danger radius
     */
    updateDangerRadiusHelpers() {
        const radius = this.flockParams.avoidanceRadius;
        const show = this.showDangerRadius && this.batMode === 'flocking' && radius > 0;

        this.batFlock.dangers.forEach((danger, i) => {
            const sphere = this.dangerRadiusHelpers[i];
            sphere.visible = show && danger.visible;
            if (!sphere.visible) return;

            danger.getWorldPosition(sphere.position);
            sphere.scale.setScalar(radius);
        });
    }

    /**
     * keyframe loop at constant speed above the terrain (drone and owl)
     * the animation moves an invisible target and the object follows it
     * @param {number[][]} keyframes        [x, altitude above the terrain, z]
     * @param {number} speed
     * @param {number} groundSmoothing      seconds to follow a change of the terrain height
     * @param {THREE.Quaternion} frontRotation from +Z to the front of the object
     */
    createKeyframeFlight(keyframes, speed, groundSmoothing, frontRotation = new THREE.Quaternion()) {
        const positions = keyframes.map(([x, altitude, z]) => new THREE.Vector3(x, altitude, z));

        // constant speed: the time of each segment depends on its length
        const times = [0];
        positions.forEach((position, i) => {
            const next = positions[(i + 1) % positions.length];
            times.push(times[i] + position.distanceTo(next) / speed);
        });
        const duration = times.pop();

        const target = new THREE.Object3D();
        return {
            target,
            animation: new KeyframeAnimation(target, { positions, times, duration }),
            groundSmoothing,
            frontRotation,
            groundHeight: undefined
        };
    }

    /**
     * moves the object along its keyframe flight (smoothed terrain height, like the bats)
     * @param {Object} flight   created by createKeyframeFlight
     * @param {THREE.Object3D} object
     * @param {number} delta
     */
    updateKeyframeFlight(flight, object, delta) {
        flight.animation.update(delta);

        const target = flight.target.position;
        const ground = this.terrain.getHeightAt(target.x, target.z);
        const smoothing = 1 - Math.exp(-delta / flight.groundSmoothing);
        flight.groundHeight = flight.groundHeight === undefined
            ? ground
            : THREE.MathUtils.lerp(flight.groundHeight, ground, smoothing);

        object.position.set(target.x, target.y + flight.groundHeight, target.z);
        object.quaternion.copy(flight.target.quaternion).multiply(flight.frontRotation);
    }

    /**
     * test patrol of the drone: a keyframe loop through the area of the bat colony
     * (only to test the avoidance of the bats, the user will control the drone later)
     */
    createDronePatrol() {
        // the animation turns +Z to the front, but the front of the drone (camera) is +X
        const frontRotation = new THREE.Quaternion()
            .setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2)
            .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -DRONE_PATROL_CONSTANTS.TILT));

        this.dronePatrol = this.createKeyframeFlight(
            DRONE_PATROL_CONSTANTS.KEYFRAMES,
            DRONE_PATROL_CONSTANTS.SPEED,
            DRONE_PATROL_CONSTANTS.GROUND_SMOOTHING,
            frontRotation
        );
    }

    /**
     * keyboard control of the drone: W/S forward/backward, A/D turn, I/J up/down
     * (the Drone TPS camera follows it)
     */
    createDroneController() {
        const C = DRONE_CONTROL_CONSTANTS;
        this.droneController = new DroneController(this.drone, this.terrain, this.droneControlParams, {
            verticalSpeedRatio: C.VERTICAL_SPEED_RATIO,
            accelerationTime: C.ACCELERATION_TIME,
            minAltitude: C.MIN_ALTITUDE,
            maxAltitude: C.MAX_ALTITUDE,
            boundsMargin: C.BOUNDS_MARGIN,
            maxPitch: C.MAX_PITCH,
            maxRoll: C.MAX_ROLL,
            tiltTime: C.TILT_TIME,
            propellerBoost: C.PROPELLER_BOOST
        });
    }

    /**
     * hud: speed and heading (degrees) of the drone, and if the lights are on
     */
    updateDroneHud() {
        document.getElementById('hud-speed').textContent = this.drone.speed.toFixed(1);
        document.getElementById('hud-heading').textContent = (this.drone.heading * 180 / Math.PI).toFixed(0);
        document.getElementById('hud-lights').textContent = this.drone.lightsOn ? 'on' : 'off';
    }

    /**
     * L: turns the lights of the drone on and off (not while writing in a field of the gui)
     */
    attachDroneLightsKey() {
        window.addEventListener('keydown', (event) => {
            if (event.code !== 'KeyL' || event.repeat) return;
            if (event.target instanceof HTMLInputElement && event.target.type === 'text') return;
            this.drone.toggleLights();
        });
    }

    /**
     * H: toggles hitboxes visibility (and updates the scene checkbox)
     */
    attachHitboxKey() {
        window.addEventListener('keydown', (event) => {
            if (event.code !== 'KeyH' || event.repeat) return;
            if (event.target instanceof HTMLInputElement && event.target.type === 'text') return;
            const newValue = !this.hitbox.visible;
            this.hitbox.setVisible(newValue);
        });
    }

    /**
     * turns the test patrol on or off (off: the user pilots the drone from where it is)
     */
    updateDronePatrolMode() {
        if (this.dronePatrolEnabled) return;

        this.dronePatrol.groundHeight = undefined;
        this.droneController.takeControl();
    }

    /**
     * owl: a predator of the bats that flies in a keyframe loop through the colony
     */
    createOwl() {
        this.owl = new Owl({
            scale: OWL_CONSTANTS.SCALE,
            color: OWL_CONSTANTS.COLOR,
            wingColor: OWL_CONSTANTS.WING_COLOR,
            faceColor: OWL_CONSTANTS.FACE_COLOR,
            eyeColor: OWL_CONSTANTS.EYE_COLOR,
            flapSpeed: OWL_CONSTANTS.FLAP_SPEED
        });
        this.owlFlight = this.createKeyframeFlight(
            OWL_CONSTANTS.KEYFRAMES,
            OWL_CONSTANTS.SPEED,
            OWL_CONSTANTS.GROUND_SMOOTHING
        );
        this.updateKeyframeFlight(this.owlFlight, this.owl, 0);
        this.updateOwlMode();
        this.app.scene.add(this.owl);
    }

    /**
     * shows or hides the owl (a hidden owl is not a danger for the bats)
     */
    updateOwlMode() {
        this.owl.visible = this.owlEnabled;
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
        this.treePositions = [];
        const treeBatches = new Map();
        for (const [species, layout] of Object.entries(treeStands)) {
            const stand = new THREE.Group();
            for (const [x, z, rotY, scale] of layout) {
                const treeLOD = this.createPlantLOD(TREE_SPECIES[species], random, TREE_LOD_DISTANCES);
                this.terrain.placeObject(treeLOD, x, z);
                treeLOD.rotation.y = rotY;
                treeLOD.scale.setScalar(scale);

                this.trees.push(treeLOD.levels[0].object);
                this.treePlacements.push({ object: treeLOD, x, z });
                this.treePositions.push({ x, z });
                stand.add(treeLOD);
            }
            this.forestGroup.add(stand);
        }

        // Distribute seeded trees across the terrain while keeping a minimum spacing.
        const speciesNames = Object.keys(TREE_SPECIES);
        const terrainHalfSize = this.terrain.terrainWidth / 2 - 8;
        let addedTrees = 0;
        let attempts = 0;
        const maxAttempts = TREE_DISTRIBUTION.COUNT * 200;
        while (addedTrees < TREE_DISTRIBUTION.COUNT && attempts < maxAttempts) {
            attempts++;
            const x = (random() * 2 - 1) * terrainHalfSize;
            const z = (random() * 2 - 1) * terrainHalfSize;

            // Keep clear of the central scene and maintain spacing from every existing tree.
            if (Math.hypot(x, z) < 12) continue;
            const tooClose = this.treePositions.some(({ x: otherX, z: otherZ }) =>
                Math.hypot(x - otherX, z - otherZ) < TREE_DISTRIBUTION.MIN_DISTANCE
            );
            if (tooClose) continue;

            const species = speciesNames[Math.floor(random() * speciesNames.length)];
            const treeSpecies = TREE_SPECIES[species];
            const rotation = random() * Math.PI * 2;
            const scale = 0.8 + random() * 0.5;
            const seed = Math.floor(random() * 1e9);
            const string = new LSystem({ ...treeSpecies, random: seededRandom(seed) }).generate();
            const models = [1, 0.5, 0.25].map((detail) => new LSystemTree({
                ...treeSpecies,
                string,
                detail,
                ...this.treeTextures(treeSpecies),
                vines: detail > 0.25,
                random: seededRandom(seed)
            }));
            this.addTreeToBatch(treeBatches, species, models, x, z, rotation, scale);
            this.treePositions.push({ x, z });
            for (const model of models) model.traverse((object) => {
                if (object.isInstancedMesh) object.dispose();
            });
            addedTrees++;
        }

        this.finishTreeBatches(treeBatches);

        // mushrooms at the base of a tree (added to the tree so they follow it)
        this.treeMushroomCluster = this.createMushroomCluster([
            // [x, y, z, rotY, tiltZ, scale]
            [ 0.35, 0,  0.10, 0.0,  0.10, 0.9],
            [ 0.30, 0, -0.25, 1.5, -0.15, 0.6],
            [-0.25, 0,  0.30, 3.0,  0.05, 0.7]
        ]);
        this.trees[1].add(this.treeMushroomCluster);

        this.shrubPlacements = [];
        const shrubChunks = new Map();
        const shrubSpeciesNames = Object.keys(SHRUB_SPECIES);
        const maxShrubAttempts = SHRUB_DISTRIBUTION.COUNT * 200;
        const shrubHalfSize = this.terrain.terrainWidth / 2 - 8;
        let placedShrubs = 0;
        let shrubAttempts = 0;
        while (placedShrubs < SHRUB_DISTRIBUTION.COUNT && shrubAttempts < maxShrubAttempts) {
            shrubAttempts++;
            const x = (random() * 2 - 1) * shrubHalfSize;
            const z = (random() * 2 - 1) * shrubHalfSize;

            // Preserve a clear central area and keep shrubs away from tree crowns.
            if (Math.hypot(x, z) < 12) continue;
            const nearTree = this.treePositions.some(({ x: treeX, z: treeZ }) =>
                Math.hypot(x - treeX, z - treeZ) < SHRUB_DISTRIBUTION.MIN_TREE_DISTANCE
            );
            if (nearTree) continue;
            const nearShrub = this.shrubPlacements.some(({ x: shrubX, z: shrubZ }) =>
                Math.hypot(x - shrubX, z - shrubZ) < SHRUB_DISTRIBUTION.MIN_DISTANCE
            );
            if (nearShrub) continue;

            const species = shrubSpeciesNames[Math.floor(random() * shrubSpeciesNames.length)];
            const rotY = random() * Math.PI * 2;
            const scale = 0.8 + random() * 0.6;
            const shrubLOD = this.createPlantLOD(SHRUB_SPECIES[species], random);
            this.terrain.placeObject(shrubLOD, x, z);
            shrubLOD.rotation.y = rotY;
            shrubLOD.scale.setScalar(scale);
            this.shrubPlacements.push({ object: shrubLOD, x, z });
            const chunkX = Math.floor(x / SHRUB_DISTRIBUTION.CHUNK_SIZE);
            const chunkZ = Math.floor(z / SHRUB_DISTRIBUTION.CHUNK_SIZE);
            const chunkKey = `${chunkX}:${chunkZ}`;
            let chunk = shrubChunks.get(chunkKey);
            if (!chunk) {
                chunk = new THREE.Group();
                chunk.name = `shrub-chunk-${chunkX}-${chunkZ}`;
                shrubChunks.set(chunkKey, chunk);
                this.vegetationGroup.add(chunk);
            }
            chunk.add(shrubLOD);
            placedShrubs++;
        }

        this.createScatteredRocks(random);
    }

    // adds a tree to the batch corresponding to its species and cell
    addTreeToBatch(batches, species, models, x, z, rotation, scale) {
        const cellSize = 20;
        const cellX = Math.floor(x / cellSize);
        const cellZ = Math.floor(z / cellSize);
        const key = `${species}:${cellX}:${cellZ}`;
        let batch = batches.get(key);
        if (!batch) {
            batch = {
                species,
                models,
                hitboxParts: models[0].getHitboxParts(),
                shadowBounds: computeLocalBox(models[0]),
                centerX: (cellX + 0.5) * cellSize,
                centerZ: (cellZ + 0.5) * cellSize,
                entries: []
            };
            batches.set(key, batch);
        }
        batch.entries.push({
            x,
            z,
            rotation,
            scale,
            hitboxParts: batch.hitboxParts
        });
    }

    // creates the LOD roots for all tree batches and adds them to the forest group
    finishTreeBatches(batches) {
        this.treeBatches = [];
        const localMatrix = new THREE.Matrix4();

        this.treeLodRoots = [];
        for (const [key, batch] of batches) {
            const lod = new THREE.LOD();
            const centerY = batch.entries.reduce(
                (sum, tree) => sum + this.terrain.getHeightAt(tree.x, tree.z), 0
            ) / batch.entries.length;
            lod.position.set(batch.centerX, centerY, batch.centerZ);
            lod.name = `tree-lod-${key}`;
            lod.userData.treeEntries = batch.entries;
            lod.userData.centerY = centerY;
            lod.userData.treeLocalBounds = batch.shadowBounds;
            lod.userData.shadowVisibleTrees = new Set();
            this.treeLodRoots.push(lod);
            for (let level = 0; level < batch.models.length; level++) {
                const model = batch.models[level];
                const levelGroup = new THREE.Group();
                for (const kind of ['branches', 'leaves', 'vines']) {
                    const source = model[kind];
                    if (!source) continue;
                    const count = batch.entries.length * source.count;
                    const mesh = new THREE.InstancedMesh(source.geometry, source.material, count);
                    mesh.name = `${lod.name}-${level}-${kind}`;
                    mesh.castShadow = true;
                    mesh.receiveShadow = true;
                    levelGroup.add(mesh);
                    const entries = [];
                    let index = 0;
                    const leafColor = new THREE.Color();
                    for (const tree of batch.entries) {
                        for (let i = 0; i < source.count; i++) {
                            source.getMatrixAt(i, localMatrix);
                            const matrixIndex = index++;
                            entries.push({ tree, localMatrix: localMatrix.clone(), matrixIndex });
                            if (kind === 'leaves') {
                                source.getColorAt(i, leafColor);
                                mesh.setColorAt(matrixIndex, leafColor);
                            }
                        }
                    }
                    const treeBatch = {
                        mesh, entries, centerX: batch.centerX,
                        centerY, centerZ: batch.centerZ, lod
                    };
                    if (level < 2) {
                        treeBatch.shadowRestoreArray = new Float32Array(mesh.instanceMatrix.array.length);
                        mesh.onBeforeShadow = () => this.filterTreeBatchShadowInstances(treeBatch);
                        mesh.onAfterShadow = () => this.restoreTreeBatchShadowInstances(treeBatch);
                    }
                    this.treeBatches.push(treeBatch);
                    this.updateTreeBatchMatrices(treeBatch);
                    if (kind === 'vines') this.windMaterials.push(mesh.material);
                }
                const distance = level === 0 ? TREE_LOD_DISTANCES.HIGH
                    : level === 1 ? TREE_LOD_DISTANCES.MEDIUM : TREE_LOD_DISTANCES.LOW;
                lod.addLevel(levelGroup, distance);
            }
            this.forestGroup.add(lod);
            this.lodObjects.push(lod);
        }
    }

    // updates the instance matrices of all trees in a batch after the terrain heightmap becomes available
    updateTreeBatchMatrices(batch) {
        const rootMatrix = new THREE.Matrix4();
        const localMatrix = new THREE.Matrix4();
        const position = new THREE.Vector3();
        const rotation = new THREE.Quaternion();
        const scale = new THREE.Vector3();
        for (const entry of batch.entries) {
            const { tree } = entry;
            position.set(
                tree.x - batch.centerX,
                this.terrain.getHeightAt(tree.x, tree.z) - batch.centerY,
                tree.z - batch.centerZ
            );
            rotation.setFromAxisAngle(new THREE.Vector3(0, 1, 0), tree.rotation);
            scale.setScalar(tree.scale);
            rootMatrix.compose(position, rotation, scale);
            localMatrix.multiplyMatrices(rootMatrix, entry.localMatrix);
            batch.mesh.setMatrixAt(entry.matrixIndex, localMatrix);
        }
        batch.mesh.instanceMatrix.needsUpdate = true;
        batch.mesh.computeBoundingSphere();
    }

    /**
     * Updates all tree roots after the terrain heightmap becomes available.
     */
    updateTreeTerrainPositions() {
        if (!this.treePlacements) return;

        for (const { object, x, z } of this.treePlacements) {
            this.terrain.placeObject(object, x, z);
        }

        for (const lod of this.treeLodRoots ?? []) {
            const entries = lod.userData.treeEntries;
            const centerY = entries.reduce(
                (sum, tree) => sum + this.terrain.getHeightAt(tree.x, tree.z), 0
            ) / entries.length;
            lod.userData.centerY = centerY;
            lod.position.y = centerY;
            for (const batch of this.treeBatches) {
                if (batch.lod === lod) batch.centerY = centerY;
            }
        }
        for (const batch of this.treeBatches ?? []) this.updateTreeBatchMatrices(batch);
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
            for (const { object, x, z, offset = 0 } of this.rockPlacements) {
                this.terrain.placeObject(object, x, z, offset);
            }
        }

        if (this.waterGroup) {
            for (const water of this.waterGroup.children) water.placeOnTerrain(this.terrain);
            this.terrain.placeObject(this.fireflies, this.fireflies.position.x, this.fireflies.position.z);
        }

        if (!this.logPlacements) return;

        for (const { object, x, z, offset = 0 } of this.logPlacements) {
            this.terrain.placeObject(object, x, z, offset);
        }

        // the objects are now on the real terrain, so the bvh is built again
        if (this.spatialIndex) {
            this.spatialIndex.setTerrain(this.terrain);
            this.indexStaticObjects();
        }
        if (this.hitbox?.visible) this.hitbox.build();
    }

    /**
     * removes the current trees and shrubs and generates them again with this.seed
     */
    regenerateVegetation() {
        const removed = new Set();

        const generatedGroups = [this.forestGroup, this.vegetationGroup, this.scatteredRockGroup]
            .filter(Boolean);
        for (const group of generatedGroups) {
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
        if (this.scatteredRockGroup) this.groundGroup.remove(this.scatteredRockGroup);
        this.scatteredRockGroup = null;
        this.rockPlacements = this.rockPlacements.filter(({ scattered }) => !scattered);

        this.lodObjects = this.lodObjects.filter((lod) => !removed.has(lod));
        this.windMaterials = [];
        this.createVegetation();
        this.updateTreeTerrainPositions();
        this.updateShrubTerrainPositions();
        this.setWireframe(this.wireframe);

        // new trees and shrubs in the spatial index
        this.indexStaticObjects();
        if (this.hitbox?.visible) this.hitbox.build();
    }

    createRockLOD() {
        return createLODObject(
            new Rock({ radius: ROCK_CONSTANTS.RADIUS, texturePath: ROCK_CONSTANTS.TEXTURE_PATH, detail: 2 }),
            new Rock({ radius: ROCK_CONSTANTS.RADIUS, texturePath: ROCK_CONSTANTS.TEXTURE_PATH, detail: 1 }),
            new Rock({ radius: ROCK_CONSTANTS.RADIUS, texturePath: ROCK_CONSTANTS.TEXTURE_PATH, detail: 0 }),
            ROCK_LOD_DISTANCES
        );
    }

    createScatteredRocks(random) {
        const rockChunks = new Map();
        this.scatteredRockGroup = new THREE.Group();
        this.scatteredRockGroup.name = 'scattered-rocks';
        this.groundGroup.add(this.scatteredRockGroup);
        const halfSize = this.terrain.terrainWidth / 2 - 8;
        const maxAttempts = ROCK_DISTRIBUTION.COUNT * 250;
        let placed = 0;
        let attempts = 0;

        while (placed < ROCK_DISTRIBUTION.COUNT && attempts < maxAttempts) {
            attempts++;
            const x = (random() * 2 - 1) * halfSize;
            const z = (random() * 2 - 1) * halfSize;
            if (Math.hypot(x, z) < ROCK_DISTRIBUTION.SAFE_ZONE_RADIUS) continue;

            const nearTree = this.treePositions.some(({ x: treeX, z: treeZ }) =>
                Math.hypot(x - treeX, z - treeZ) < ROCK_DISTRIBUTION.MIN_TREE_DISTANCE
            );
            if (nearTree) continue;
            const nearShrub = this.shrubPlacements.some(({ x: shrubX, z: shrubZ }) =>
                Math.hypot(x - shrubX, z - shrubZ) < ROCK_DISTRIBUTION.MIN_SHRUB_DISTANCE
            );
            if (nearShrub) continue;
            const nearRock = this.rockPlacements.some(({ x: rockX, z: rockZ }) =>
                Math.hypot(x - rockX, z - rockZ) < ROCK_DISTRIBUTION.MIN_ROCK_DISTANCE
            );
            if (nearRock) continue;

            const object = this.createRockLOD();
            const rotation = random() * Math.PI * 2;
            const scale = 1.1 + random() * 0.9;
            const offset = -ROCK_CONSTANTS.RADIUS * scale * 0.55;
            object.name = `scattered-rock-${placed}`;
            object.rotation.y = rotation;
            object.scale.setScalar(scale);
            this.terrain.placeObject(object, x, z, offset);
            this.rockPlacements.push({ object, x, z, offset, scattered: true });
            this.lodObjects.push(object);

            const chunkX = Math.floor(x / ROCK_DISTRIBUTION.CHUNK_SIZE);
            const chunkZ = Math.floor(z / ROCK_DISTRIBUTION.CHUNK_SIZE);
            const key = `${chunkX}:${chunkZ}`;
            let chunk = rockChunks.get(key);
            if (!chunk) {
                chunk = new THREE.Group();
                chunk.name = `rock-chunk-${chunkX}-${chunkZ}`;
                rockChunks.set(key, chunk);
                this.scatteredRockGroup.add(chunk);
            }
            chunk.add(object);
            placed++;
        }
    }

    /**
     * creates a plant with three levels of detail
     * high and mid use the same seed so they are the same plant
     * @param {Object} species an entry of TREE_SPECIES or SHRUB_SPECIES
     * @param {Function} random generator used to pick the plant's seed
     */
    createPlantLOD(species, random, distances = LOD_DISTANCES) {
        const seed = Math.floor(random() * 1e9);
        const string = new LSystem({ ...species, random: seededRandom(seed) }).generate();
        const wind = Object.values(SHRUB_SPECIES).includes(species);
        const textures = this.treeTextures(species);

        const make = (detail) => new LSystemTree({
            ...species,
            string,
            detail,
            ...textures,
            wind: wind && detail > 0.25,
            vines: Object.values(TREE_SPECIES).includes(species) && detail > 0.25,
            random: seededRandom(seed)
        });

        const levels = [make(1), make(0.5), make(0.25)];
        const lod = createLODObject(...levels, distances);

        for (const tree of levels) {
            if (tree.branches.material.uniforms?.uTime) {
                this.windMaterials.push(tree.branches.material, tree.leaves.material);
            }
            if (tree.vines?.material.uniforms?.uTime) this.windMaterials.push(tree.vines.material);
        }

        this.lodObjects.push(lod);
        return lod;
    }

    loadOakTextures() {
        if (this.oakTextures) return this.oakTextures;

        this.oakTextures = {
            barkMap: loadTreeTexture('assets/oak-log.jpeg', 4, 1),
            foliageMap: loadTreeTexture('assets/oak-leaves.jpeg', 2, 2)
        };
        return this.oakTextures;
    }

    loadPineTextures() {
        if (this.pineTextures) return this.pineTextures;

        this.pineTextures = {
            barkMap: loadTreeTexture('assets/pine-log.jpeg', 4, 1),
            foliageMap: loadTreeTexture('assets/pine-leaves.jpeg', 2, 2)
        };
        return this.pineTextures;
    }

    loadWillowTextures() {
        if (this.willowTextures) return this.willowTextures;

        this.willowTextures = {
            barkMap: loadTreeTexture('assets/willow-log.jpg', 4, 1),
            foliageMap: loadTreeTexture('assets/willow-leaves.jpeg', 2, 2)
        };
        return this.willowTextures;
    }

    treeTextures(species) {
        if (species === TREE_SPECIES.OAK) return { ...this.loadOakTextures(), bumpMapEnabled: this.oakBumpMapEnabled };
        if (species === TREE_SPECIES.PINE) return this.loadPineTextures();
        if (species === TREE_SPECIES.WILLOW) return this.loadWillowTextures();
        if (Object.values(SHRUB_SPECIES).includes(species)) {
            this.shrubTextures ??= { foliageMap: loadTreeTexture('assets/bush.jpg', 2, 2) };
            return this.shrubTextures;
        }
        return {};
    }

    setOakBumpMapEnabled(enabled) {
        this.oakBumpMapEnabled = enabled;
        const { barkMap } = this.loadOakTextures();
        if (!this.forestGroup) return;

        this.forestGroup.traverse((object) => {
            if (!object.isMesh) return;
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            for (const material of materials) {
                if (material.map !== barkMap) continue;
                material.bumpMap = enabled ? barkMap : null;
                material.needsUpdate = true;
            }
        });
    }

    /**
     * stream and puddle, both with the same video texture (running water)
     */
    createWater() {
        this.waterTexture = createWaterVideoTexture();
        const material = createWaterMaterial(this.waterTexture);

        const stream = new Stream({
            // [x, z] from the source to the end (between the trees, around the clearing)
            points: [[11.5, -7.0], [7.8, -6.0], [4.8, -3.9], [1.2, -4.3], [-2.6, -3.2], [-6.9, -2.4], [-11.5, -3.0]],
            material
        });
        const puddle = new Puddle({ radius: 1.5, material });
        puddle.position.set(-3.6, 0, 4.3);

        this.waterGroup = new THREE.Group();
        this.waterGroup.add(stream, puddle);
        for (const water of this.waterGroup.children) water.placeOnTerrain(this.terrain);
        this.app.scene.add(this.waterGroup);

        this.fireflies = new FireflyParticles(puddle.position);
        this.terrain.placeObject(this.fireflies, puddle.position.x, puddle.position.z);
        this.app.scene.add(this.fireflies);
    }

    setWaterVideoPlaying(playing) {
        this.waterVideoPlaying = playing;
        const video = this.waterTexture.image;
        if (playing) video.play();
        else video.pause();
    }

    setMushroomNoiseEnabled(enabled) {
        this.mushroomNoiseEnabled = enabled;
        setMushroomNoiseEnabled(enabled);
    }

    setTerrainDisplacementEnabled(enabled) {
        this.terrainDisplacementEnabled = enabled;
        this.terrain.setDisplacementEnabled(enabled);
    }

    setTerrainAnisotropyEnabled(enabled) {
        this.terrainAnisotropyEnabled = enabled;
        this.terrain.setAnisotropy(enabled ? this.app.renderer.capabilities.getMaxAnisotropy() : 1);
    }

    setOakMipmapsEnabled(enabled) {
        this.oakMipmapsEnabled = enabled;
        const { barkMap, foliageMap } = this.loadOakTextures();
        for (const texture of [barkMap, foliageMap]) {
            texture.minFilter = enabled ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
            texture.generateMipmaps = enabled;
            texture.needsUpdate = true;
        }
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
            mushroom.spores = new SporeParticles(new THREE.Vector3(0, MUSHROOM_CONSTANTS.STEM_HEIGHT + MUSHROOM_CONSTANTS.CAP_RADIUS * 0.6, 0));
            mushroom.add(mushroom.spores);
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
        const roots = [this.terrain, this.drone, this.owl, this.forestGroup, this.groundGroup, this.vegetationGroup, this.batColonyGroup, this.flockColonyGroup]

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
            const previousPosition = this.drone.position.clone();
            const previousQuaternion = this.drone.quaternion.clone();

            // pressing a key of the drone during the test patrol gives the control to the user
            if (this.dronePatrolEnabled && this.droneController.hasInput()) {
                this.dronePatrolEnabled = false;
                this.updateDronePatrolMode();
            }

            // the user pilots in real time, so pausing or slowing the animations does not affect it
            if (this.dronePatrolEnabled) this.updateKeyframeFlight(this.dronePatrol, this.drone, animationDelta);
            else this.droneController.update(delta);

            const collision = this.treeHitboxCollision?.intersectsMotion(
                previousPosition,
                this.drone.position,
                previousQuaternion,
                this.drone.quaternion,
                this.drone.scale
            );

            if (collision === 'trunk' || collision === 'branch' || collision === 'rock') {
                this.drone.position.copy(previousPosition);
                this.drone.quaternion.copy(previousQuaternion);
                if (!this.dronePatrolEnabled) {
                    this.droneController.takeControl();
                }
            } else if (!this.dronePatrolEnabled) {
                this.droneController.setCollisionSlowdown(collision === 'soft');
            }

            this.drone.update(animationDelta);
            this.drone.updateShield(delta);
            this.updateDroneHud();
        }

        if (this.owl && this.owl.visible) {
            this.updateKeyframeFlight(this.owlFlight, this.owl, animationDelta);
            this.owl.update(this.time);
        }

        if (this.dangerRadiusHelpers) {
            this.updateDangerRadiusHelpers();
        }

        if (this.particles) {
            this.particles.update(animationDelta, camera);
        }
        for (const cluster of [this.mushroomCluster, this.treeMushroomCluster]) {
            for (const mushroom of cluster.children) mushroom.spores.update(animationDelta, camera);
        }
        this.fireflies.update(animationDelta, camera);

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

        // the drone, the owl and the bats already moved in this frame
        if (this.spatialIndex) {
            if (this.spatialIndex.useBVH || this.spatialDebug.showDynamicBVH) this.spatialIndex.update();
            this.spatialDebug.update();
        }

        for (const material of this.windMaterials) {
            if (material.uniforms?.uTime) material.uniforms.uTime.value = this.time;
        }

        // the glow of the mushrooms follows the animation time (it stops when it is paused)
        setMushroomNoiseTime(this.time);
    }

    updateLODs(camera) {
        if (!camera) return;
        camera.updateMatrixWorld(true);
        for (const lod of this.lodObjects) lod.update(camera);

        // the shadow of the moon follows the camera, so it is placed before choosing what casts shadows
        const moonLight = this.lighting?.moonLight;
        if (moonLight) setMoonShadowFocus(moonLight, camera, this.terrain);

        // Only the two nearest LODs may cast, and only if they or their shadows are in the view camera.
        lodShadowProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        lodShadowFrustum.setFromProjectionMatrix(lodShadowProjection);
        for (const lod of this.lodObjects) {
            lod.updateWorldMatrix(true, false);

            const treeEntries = lod.userData.treeEntries;
            const visibleTrees = lod.userData.shadowVisibleTrees;
            if (treeEntries && visibleTrees) {
                visibleTrees.clear();
                for (const tree of treeEntries) {
                    lodShadowTreePosition.set(tree.x, this.terrain.getHeightAt(tree.x, tree.z), tree.z);
                    lodShadowTreeRotation.setFromAxisAngle(lodShadowYAxis, tree.rotation);
                    lodShadowTreeScale.setScalar(tree.scale);
                    lodShadowTreeMatrix.compose(lodShadowTreePosition, lodShadowTreeRotation, lodShadowTreeScale);
                    lodShadowBounds.copy(lod.userData.treeLocalBounds).applyMatrix4(lodShadowTreeMatrix);
                    if (this.castsLodShadow(lodShadowBounds)) visibleTrees.add(tree);
                }
            }

            for (let levelIndex = 0; levelIndex < lod.levels.length; levelIndex++) {
                const level = lod.levels[levelIndex];
                let castsShadow = levelIndex < 2 && level.object.visible;

                if (castsShadow) {
                    if (visibleTrees) {
                        castsShadow = visibleTrees.size > 0;
                    } else {
                        lodShadowBounds.setFromObject(level.object);
                        castsShadow = !lodShadowBounds.isEmpty() && this.castsLodShadow(lodShadowBounds);
                    }
                }

                level.object.traverse((object) => {
                    if (object.isMesh) object.castShadow = castsShadow;
                });
            }
        }
    }

    /**
     * checks if an object (world box) casts a shadow that can be seen:
     * inside the shadow camera of the moon, and the object or its shadow inside the view camera
     * @param {THREE.Box3} box
     */
    castsLodShadow(box) {
        const moonLight = this.lighting?.moonLight;
        if (!moonLight) return lodShadowFrustum.intersectsBox(box);
        return castsVisibleShadow(box, moonLight, lodShadowFrustum);
    }

    filterTreeBatchShadowInstances(batch) {
        const visibleTrees = batch.lod.userData.shadowVisibleTrees;
        const totalTrees = batch.lod.userData.treeEntries.length;
        batch.shadowFiltered = false;
        if (visibleTrees.size >= totalTrees) return;

        const instanceMatrices = batch.mesh.instanceMatrix.array;
        batch.shadowRestoreArray.set(instanceMatrices);
        for (let i = 0; i < batch.entries.length; i++) {
            if (!visibleTrees.has(batch.entries[i].tree)) {
                const offset = i * 16;
                instanceMatrices.fill(0, offset, offset + 16);
                instanceMatrices[offset + 15] = 1;
                batch.shadowFiltered = true;
            }
        }
        if (batch.shadowFiltered) batch.mesh.instanceMatrix.needsUpdate = true;
    }

    restoreTreeBatchShadowInstances(batch) {
        if (!batch.shadowFiltered) return;

        batch.mesh.instanceMatrix.array.set(batch.shadowRestoreArray);
        batch.mesh.instanceMatrix.needsUpdate = true;
        batch.shadowFiltered = false;
    }

}


const treeTextureLoader = new THREE.TextureLoader();

function loadTreeTexture(path, repeatX, repeatY) {
    const texture = treeTextureLoader.load(path);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    return texture;
}

function disposeObject(root) {
    root.traverse((object) => {
        if (!object.isMesh) return;
        object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        for (const material of materials) material.dispose();
    });
}

function createLODObject(highDetailMesh, mediumDetailMesh, lowDetailMesh, distances = LOD_DISTANCES) {
    const lod = new THREE.LOD();

    // Level 0: Max detail
    lod.addLevel(highDetailMesh, distances.HIGH);

    // Level 1: Medium details
    if (mediumDetailMesh) {
        lod.addLevel(mediumDetailMesh, distances.MEDIUM);
    }

    // Level 2: Low details
    if (lowDetailMesh) {
        lod.addLevel(lowDetailMesh, distances.LOW);
    }

    return lod;
}

export { MyContents };
