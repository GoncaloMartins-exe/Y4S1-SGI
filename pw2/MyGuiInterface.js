import { GUI } from 'three/addons/libs/lil-gui.module.min.js';
import { MyApp } from './MyApp.js';
import { MyContents } from './MyContents.js';
import { addShadowGui } from './lighting/ShadowConfig.js';
import { addDistanceFadeGui } from './lighting/DistanceFade.js';
import { addInstructionsGui } from './controls/Instructions.js';

/**
    This class customizes the gui interface for the app
*/
class MyGuiInterface  {

    /**
     * 
     * @param {MyApp} app The application object 
     */
    constructor(app) {
        this.app = app
        this.datgui =  new GUI();
        this.contents = null
    }

    /**
     * Set the contents object
     * @param {MyContents} contents the contents objects 
     */
    setContents(contents) {
        this.contents = contents
    }

    /**
     * Initialize the gui interface
     */
    init() {
        const quickAccess = this.datgui.addFolder('Quick Access')
        const settings = this.datgui.addFolder('All Settings')
        addInstructionsGui(this.datgui).close()

        // adds a folder to the gui interface for the camera
        const cameraFolder = settings.addFolder('Camera')
        // listen(): the camera can also change from the keyboard
        cameraFolder.add(this.app.cameraManager, 'activeCameraName', Object.keys(this.app.cameraManager.cameras))
            .name("active camera")
            .listen()
            .onChange((cameraName) => this.app.cameraManager.setActiveCamera(cameraName));
        cameraFolder.add(this.app.postProcessing, 'visionMode', Object.keys(this.app.postProcessing.visionModes))
            .name("drone fps vision")
            .listen();
        cameraFolder.open()

        // adds a folder with the base speeds of the drone piloted by the user
        const droneFolder = settings.addFolder('Drone')
        droneFolder.add(this.contents.droneControlParams, 'moveSpeed', 0.5, 20, 0.1).name("move speed")
        droneFolder.add(this.contents.droneControlParams, 'rotationSpeed', 10, 360, 1).name("rotation speed (°/s)")
        
        // Drone lights subfolder
        this.contents.drone.addGui(droneFolder);
        
        droneFolder.close()

        // adds a folder to switch between fill and wireframe
        const sceneFolder = settings.addFolder('Scene');
        sceneFolder.add(this.contents, 'wireframe')
            .name("wireframe")
            .onChange((value) => this.contents.setWireframe(value));
        sceneFolder.add(this.contents.hitbox, 'visible')
            .name("hitboxes")
            .listen()
            .onChange((value) => this.contents.hitbox.setVisible(value));
        sceneFolder.close();

        this.app.adaptiveResolution.addGui(settings)
        this.contents.survey.addGui(settings)
        this.contents.lighting.addGui(settings)
        this.contents.glowLights.addGui(settings)
        addShadowGui(settings, this.contents.lighting.moonLight)
        addDistanceFadeGui(settings, this.app, this.contents)
        this.contents.watchTower.addGui(settings)
        this.app.postProcessing.addGui(settings)

        const textureFolder = settings.addFolder('Textures');
        textureFolder.add(this.contents, 'oakBumpMapEnabled')
            .name('Bump Map (Trunk of Oak Trees)')
            .onChange((enabled) => this.contents.setOakBumpMapEnabled(enabled));
        textureFolder.add(this.contents, 'oakMipmapsEnabled')
            .name('MIPMAPs (Oak Trees)')
            .onChange((enabled) => this.contents.setOakMipmapsEnabled(enabled));
        textureFolder.add(this.contents, 'terrainDisplacementEnabled')
            .name('Displacement Map (Terrain)')
            .onChange((enabled) => this.contents.setTerrainDisplacementEnabled(enabled));
        textureFolder.add(this.contents, 'terrainAnisotropyEnabled')
            .name('Anisotropic Filtering (Forest Floor)')
            .onChange((enabled) => this.contents.setTerrainAnisotropyEnabled(enabled));
        textureFolder.add(this.contents, 'waterVideoPlaying')
            .name('Video Texture (Stream and Puddle)')
            .onChange((playing) => this.contents.setWaterVideoPlaying(playing));
        textureFolder.add(this.contents, 'mushroomNoiseEnabled')
            .name('Perlin Noise Shader (Mushrooms)')
            .onChange((enabled) => this.contents.setMushroomNoiseEnabled(enabled));
        textureFolder.close();

        // adds a folder to generate the trees and shrubs again
        const vegetationFolder = settings.addFolder('Vegetation')
        const seedController = vegetationFolder.add(this.contents, 'seed').step(1)
            .onFinishChange(() => this.contents.regenerateVegetation());
        const actions = {
            regenerate: () => {
                this.contents.seed = Math.floor(Math.random() * 10000);
                seedController.updateDisplay();
                this.contents.regenerateVegetation();
            }
        };
        vegetationFolder.add(actions, 'regenerate');
        vegetationFolder.close()

        const particlesFolder = settings.addFolder('Particles')
        this.contents.particles.addGui(particlesFolder)
        this.contents.fireflies.addGui(particlesFolder)
        particlesFolder.close()

        // adds a folder to control the animations
        const animationFolder = settings.addFolder('Animation')
        animationFolder.add(this.contents, 'animationPaused').name("pause")
        animationFolder.add(this.contents, 'animationSpeed', 0, 3, 0.1).name("speed")
        animationFolder.add(this.contents, 'batMode', ['keyframes', 'flocking'])
            .name("bat mode")
            .onChange(() => this.contents.updateBatMode());
        animationFolder.add(this.contents, 'showBatPaths')
            .name("show bat paths")
            .onChange(() => this.contents.updateBatPathHelpers());
        const batSeedController = animationFolder.add(this.contents, 'batSeed').step(1)
            .name("bat paths seed")
            .onFinishChange(() => this.contents.createBatAnimations());
        const animationActions = {
            'new bat paths': () => {
                this.contents.batSeed = Math.floor(Math.random() * 10000);
                batSeedController.updateDisplay();
                this.contents.createBatAnimations();
            },
            'restart emergence': () => this.contents.startBatEmergence()
        };
        animationFolder.add(animationActions, 'new bat paths');
        animationFolder.add(animationActions, 'restart emergence');
        animationFolder.close()

        // adds a folder to control the flocking (the flock reads the parameters every frame)
        const params = this.contents.flockParams;
        const flockingFolder = settings.addFolder('Flocking')

        const weightsFolder = flockingFolder.addFolder('Rule weights')
        weightsFolder.add(params, 'separation', 0, 10, 0.1)
        weightsFolder.add(params, 'alignment', 0, 5, 0.1)
        weightsFolder.add(params, 'cohesion', 0, 5, 0.1)
        weightsFolder.add(params, 'avoidance', 0, 5, 0.1)
        weightsFolder.add(params, 'treeAvoidance', 0, 5, 0.1).name("trees")

        const perceptionFolder = flockingFolder.addFolder('Perception')
        perceptionFolder.add(params, 'perceptionRadius', 0.5, 10, 0.1).name("perception radius")
        perceptionFolder.add(params, 'separationRadius', 0.5, 5, 0.1).name("separation radius")
        perceptionFolder.add(params, 'fieldOfView', 30, 360, 1).name("field of view (°)")
        perceptionFolder.add(params, 'avoidanceRadius', 0, 10, 0.1).name("danger radius")
        perceptionFolder.add(params, 'treeAvoidanceRadius', 0, 5, 0.1).name("tree radius")
        perceptionFolder.add(params, 'bodyRadius', 0, 1.5, 0.05).name("collision radius")

        // the min speed is never above the max speed
        const movementFolder = flockingFolder.addFolder('Movement')
        const minSpeedController = movementFolder.add(params, 'minSpeed', 0.5, 10, 0.1).name("min speed")
        const maxSpeedController = movementFolder.add(params, 'maxSpeed', 0.5, 10, 0.1).name("max speed")
        minSpeedController.onChange((value) => {
            if (params.maxSpeed < value) {
                params.maxSpeed = value;
                maxSpeedController.updateDisplay();
            }
        });
        maxSpeedController.onChange((value) => {
            if (params.minSpeed > value) {
                params.minSpeed = value;
                minSpeedController.updateDisplay();
            }
        });
        movementFolder.add(params, 'maxAcceleration', 0.5, 15, 0.1).name("max acceleration")

        const dangerFolder = flockingFolder.addFolder('Dangers')
        // listen(): the patrol also turns off when the user presses a key of the drone
        dangerFolder.add(this.contents, 'dronePatrolEnabled')
            .name("drone patrol (test)")
            .listen()
            .onChange(() => this.contents.updateDronePatrolMode());
        dangerFolder.add(this.contents, 'owlEnabled')
            .name("owl (predator)")
            .onChange(() => this.contents.updateOwlMode());
        dangerFolder.add(this.contents, 'showDangerRadius').name("show danger radius")

        flockingFolder.add({ 'reset parameters': () => {
            this.contents.resetFlockParams();
            flockingFolder.controllersRecursive().forEach((controller) => controller.updateDisplay());
        } }, 'reset parameters');
        flockingFolder.close()

        // adds a folder to see the boxes of the spatial index (bvh)
        const spatialFolder = settings.addFolder('Spatial Index')
        const spatialDebug = this.contents.spatialDebug
        spatialFolder.add(spatialDebug, 'showStaticBVH').name("static entities bvh")
        spatialFolder.add(spatialDebug, 'showDynamicBVH').name("dynamic entities bvh")
        spatialFolder.add(spatialDebug, 'showTerrainBVH').name("terrain bvh")
        spatialFolder.add(spatialDebug, 'depth', 1, 16, 1).name("bvh depth")
        spatialFolder.close()

        const index = this.contents.spatialIndex
        const queriesFolder = settings.addFolder('Spatial Queries')
        queriesFolder.add(index, 'useBVH').name("BVH acceleration")
            .onChange(() => this.contents.updateQueryMode())
        queriesFolder.add(this.contents, 'flockingBatCount', 10, 1000, 10).name("flocking bats")
            .onFinishChange((count) => this.contents.setFlockingBatCount(count))
        queriesFolder.add(this.contents.picker, 'selectedName').name("selected (click)").listen().disable()

        this.queryTimesFolder = queriesFolder.addFolder('Times (ms)')
        this.addQueryTimes('frame', "frame")
        this.addQueryTimes('flocking', "flocking")
        this.addQueryTimes('picking', "last pick")
        queriesFolder.close()

        this.addQuickAccess(quickAccess, settings)
        settings.close()
    }

    /**
     * the most used settings, each one is linked to its controller in 'All Settings'
     */
    addQuickAccess(folder, settings) {
        const { cameraManager, postProcessing } = this.app
        const { lighting, droneControlParams, hitbox, spatialIndex } = this.contents
        const controllers = settings.controllersRecursive()

        const link = (name, object, property, ...options) => {
            const original = controllers.find((c) => c.object === object && c.property === property)
            const value = {
                get value() { return original.getValue() },
                set value(newValue) { original.setValue(newValue) }
            }
            folder.add(value, 'value', ...options).name(name).listen()
        }

        link("camera", cameraManager, 'activeCameraName', Object.keys(cameraManager.cameras))
        link("drone fps vision", postProcessing, 'visionMode', Object.keys(postProcessing.visionModes))
        link("dusk → night", lighting, 'timeOfDay', 0, 1, 0.01)
        link("drone speed", droneControlParams, 'moveSpeed', 0.5, 20, 0.1)
        link("bat mode", this.contents, 'batMode', ['keyframes', 'flocking'])
        link("pause animation", this.contents, 'animationPaused')
        link("hitboxes", hitbox, 'visible')
        link("BVH acceleration", spatialIndex, 'useBVH')
    }

    addQueryTimes(name, label) {
        const stats = this.contents.spatialIndex.stats
        const times = {}
        Object.defineProperty(times, 'bvh', { get: () => stats.format(true, name) })
        Object.defineProperty(times, 'bruteForce', { get: () => stats.format(false, name) })

        this.queryTimesFolder.add(times, 'bvh').name(`${label} · BVH`).listen().disable()
        this.queryTimesFolder.add(times, 'bruteForce').name(`${label} · brute force`).listen().disable()
    }
}

export { MyGuiInterface };