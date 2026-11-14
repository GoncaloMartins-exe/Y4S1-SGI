import { GUI } from 'three/addons/libs/lil-gui.module.min.js';
import { MyApp } from './MyApp.js';
import { MyContents } from './MyContents.js';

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
        
        const data = {  
            'diffuse color': this.contents.diffusePlaneColor,
            'specular color': this.contents.specularPlaneColor,
        };

        // adds a folder to the gui interface for the plane
        const planeFolder = this.datgui.addFolder( 'Plane' );
        planeFolder.addColor( data, 'diffuse color' ).onChange( (value) => { this.contents.updateDiffusePlaneColor(value) } );
        planeFolder.addColor( data, 'specular color' ).onChange( (value) => { this.contents.updateSpecularPlaneColor(value) } );
        planeFolder.add(this.contents, 'planeShininess', 0, 1000).name("shininess").onChange( (value) => { this.contents.updatePlaneShininess(value) } );
        planeFolder.open();

        // adds a folder to the gui interface for the camera
        const cameraFolder = this.datgui.addFolder('Camera')
        cameraFolder.add(this.app.cameraManager, 'activeCameraName', [ 'Perspective', 'Free Fly' ] )
            .name("active camera")
            .onChange((cameraName) => this.app.cameraManager.setActiveCamera(cameraName));
        cameraFolder.open()

        // adds a folder to switch between fill and wireframe
        const sceneFolder = this.datgui.addFolder('Scene')
        sceneFolder.add(this.contents, 'wireframe')
            .name("wireframe")
            .onChange((value) => this.contents.setWireframe(value));
        sceneFolder.open()

        // adds a folder to generate the trees and shrubs again
        const vegetationFolder = this.datgui.addFolder('Vegetation')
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
        vegetationFolder.open()

        // adds a folder to control the animations
        const animationFolder = this.datgui.addFolder('Animation')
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
        animationFolder.add(this.contents, 'dronePatrolEnabled')
            .name("drone patrol (test)")
            .onChange(() => this.contents.updateDronePatrolMode());
        animationFolder.open()
    }
}

export { MyGuiInterface };