
import * as THREE from 'three';
import { MyContents } from './MyContents.js';
import { MyGuiInterface } from './MyGuiInterface.js';
import { MyCameras } from './MyCameras.js';
import Stats from 'three/addons/libs/stats.module.js'
import { FOG_CONSTANTS } from './MyConstants.js';
import { PostProcessing } from './postprocessing/PostProcessing.js';
import { AdaptiveResolution } from './postprocessing/AdaptiveResolution.js';

/**
 * This class contains the application object
 */
class MyApp  {
    /**
     * the constructor
     */
    constructor() {
        this.scene = null
        this.stats = null

        // other attributes
        this.renderer = null
        this.cameraManager = new MyCameras()
        this.clock = new THREE.Clock()
        this.gui = null
        this.axis = null
        this.contents == null
    }
    /**
     * initializes the application
     */
    init() {
                
        // Create an empty scene
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(FOG_CONSTANTS.COLOR);
        this.scene.fog = new THREE.Fog(FOG_CONSTANTS.COLOR, FOG_CONSTANTS.NEAR, FOG_CONSTANTS.FAR);

        this.stats = new Stats()
        this.stats.showPanel(1) // 0: fps, 1: ms, 2: mb, 3+: custom
        document.body.appendChild(this.stats.dom)

        this.cameraManager.init();
        this.cameraManager.setActiveCamera('Perspective');

        // Create a renderer with Antialiasing
        this.renderer = new THREE.WebGLRenderer({antialias:true});
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.adaptiveResolution = new AdaptiveResolution(this.renderer);
        this.renderer.setClearColor("#000000");

        // Configure renderer size
        this.renderer.setSize( window.innerWidth, window.innerHeight );

        // Append Renderer to DOM
        document.getElementById("canvas").appendChild( this.renderer.domElement );

        this.postProcessing = new PostProcessing(this.renderer, this.scene, this.cameraManager);

        // manage window resizes
        window.addEventListener('resize', () => this.cameraManager.onResize(this.renderer), false);
    }
    /**
     * 
     * @param {MyContents} contents the contents object 
     */
    setContents(contents) {
        this.contents = contents;
    }

    /**
     * @param {MyGuiInterface} contents the gui interface object
     */
    setGui(gui) {   
        this.gui = gui
    }

    /**
    * the main render function. Called in a requestAnimationFrame loop
    */
    render () {
        this.stats.begin()
        const frameStart = performance.now()
        this.adaptiveResolution.update(frameStart)

        const delta = Math.min(this.clock.getDelta(), 0.1)

        // update the animation if contents were provided
        if (this.cameraManager.activeCamera !== undefined && this.cameraManager.activeCamera !== null) {
            this.contents.update(this.cameraManager.activeCamera, delta)
        }

        // after the contents, so the drone camera follows the drone where it is in this frame
        this.cameraManager.update(this.renderer, delta)

        // update the LODs of the contents based on the active camera
        this.contents.updateLODs(this.cameraManager.activeCamera)

        // render the scene
        this.postProcessing.render(delta, this.contents);
        this.contents.recordFrameTime(frameStart)

        // subsequent async calls to the render loop
        requestAnimationFrame( this.render.bind(this) );

        this.stats.end()
    }
}


export { MyApp };