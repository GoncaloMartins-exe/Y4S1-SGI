import { GUI } from 'three/addons/libs/lil-gui.module.min.js';
import { MyApp } from './MyApp.js';
import { MyContents } from './MyContents.js';
import * as THREE from 'three';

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
        // add a folder to the gui interface for the box
        const boxFolder = this.datgui.addFolder( 'Box' );
        // note that we are using a property from the contents object 
        boxFolder.add(this.contents, 'boxMeshSize', 0, 10).name("size").onChange( () => { this.contents.rebuildBox() } );
        boxFolder.add(this.contents, 'boxEnabled', true).name("enabled");
        boxFolder.add(this.contents.boxDisplacement, 'x', -5, 5)
        boxFolder.add(this.contents.boxDisplacement, 'y', -5, 5)
        boxFolder.add(this.contents.boxDisplacement, 'z', -5, 5)
        boxFolder.open()
        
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

        // adds a folder to the gui interface for the window texture
        const windowFolder = this.datgui.addFolder( 'Window Texture' );
        windowFolder.add(this.contents, 'windowWrapMode', [ 'Clamp to Edge', 'Repeat' ]).name("wrap mode").onChange( (value) => { this.contents.updateWindowWrapMode(value) } );
        windowFolder.add(this.contents, 'windowUpsideDown').name("upside down").onChange( (value) => { this.contents.updateWindowRotation(value) } );
        windowFolder.open();

        // adds a folder to the gui interface for the camera
        const cameraFolder = this.datgui.addFolder('Camera')
        cameraFolder.add(this.app, 'activeCameraName', [ 'Perspective', 'Left', 'Top', 'Front', 'Right', 'Back' ] ).name("active camera");
        // note that we are using a property from the app 
        cameraFolder.add(this.app.activeCamera.position, 'x', 0, 10).name("x coord")
        cameraFolder.open()
        
        // SpotLight
        const spot = this.contents.spotLight;

        const spotData = {'color': '#ffffff', 'angle': 20};

        const spotLightFolder = this.datgui.addFolder('Spot Light');
        spotLightFolder.addColor( spotData, 'color' ).name('color').onChange( (value) => { spot.color.set(value) } );
        spotLightFolder.add( spot, 'intensity', 0, 50 ).name('intensity');
        spotLightFolder.add( spot, 'distance', 0, 50 ).name('distance');
        spotLightFolder.add( spotData, 'angle', 0, 90 ).name('angle').onChange( (value) => {
            spot.angle = THREE.MathUtils.degToRad(value);
            this.contents.updateSpotLightHelper();
        });
        spotLightFolder.add( spot, 'penumbra', 0, 1 ).name('penumbra');
        spotLightFolder.add( spot, 'decay', 0, 5 ).name('decay');
        spotLightFolder.add( spot.position, 'y', 0, 20 ).name('position Y').onChange( () => { this.contents.updateSpotLightHelper() } );
        spotLightFolder.add( spot.target.position, 'y', -5, 10 ).name('target Y').onChange( () => { this.contents.updateSpotLightHelper() } );
        spotLightFolder.add( spot, 'visible' ).name('visible');
        spotLightFolder.open();

    }
}

export { MyGuiInterface };