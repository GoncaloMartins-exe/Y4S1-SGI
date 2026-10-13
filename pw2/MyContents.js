import * as THREE from 'three';
import { MyAxis } from './MyAxis.js';
import { Terrain } from './objects/Terrain.js';
import { Tree } from './objects/Tree.js';
import { Log } from './objects/Log.js';
import { Rock } from './objects/Rock.js';
import { Bat } from './objects/Bat.js';
import { AirborneParticles } from './objects/AirborneParticles.js';

import { 
    TERRAIN_CONSTANTS, 
    TREE_CONSTANTS, 
    BAT_CONSTANTS, 
    PARTICLES_CONSTANTS, 
    ROCK_CONSTANTS,
    LOG_CONSTANTS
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
        this.axis = null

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
       
        // create once 
        if (this.axis === null) {
            // create and attach the axis to the scene
            this.axis = new MyAxis(this)
            this.app.scene.add(this.axis)
        }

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
        this.app.scene.add(this.terrain);

        this.particles = new AirborneParticles({
            count: PARTICLES_CONSTANTS.COUNT,
            width: PARTICLES_CONSTANTS.WIDTH,
            depth: PARTICLES_CONSTANTS.DEPTH,
            height: PARTICLES_CONSTANTS.HEIGHT
        });
        this.app.scene.add(this.particles);

        // Forest Group _____________________________________________________________
        this.forestGroup = new THREE.Group();

        const numTrees = 5;
        const minForestRadius = 2.5;

        for (let i = 0; i < numTrees; i++) {
            const angle = (i / numTrees) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
            const radius = minForestRadius + Math.random() * 2.5;
            
            const tree = new Tree({ 
                width: TREE_CONSTANTS.WIDTH + Math.random() * 0.3, 
                height: TREE_CONSTANTS.HEIGHT + Math.random() * 1.5 
            });

            tree.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
            tree.rotation.y = Math.random() * Math.PI * 2;
            this.forestGroup.add(tree);
        }

        this.forestGroup.position.set(10, 0, -10);
        this.app.scene.add(this.forestGroup);


        // Ground Group _____________________________________________________________
        this.groundGroup = new THREE.Group();

        const rock1 = new Rock({ radius: ROCK_CONSTANTS.RADIUS, texturePath: ROCK_CONSTANTS.TEXTURE_PATH });
        rock1.position.set(-1.2, 0, 0); // left

        const rock2 = new Rock({ radius: ROCK_CONSTANTS.RADIUS, texturePath: ROCK_CONSTANTS.TEXTURE_PATH });
        rock2.position.set(1.5, 0, 0.8); // right + front

        const log1 = new Log({ radius: LOG_CONSTANTS.RADIUS, length: LOG_CONSTANTS.LENGTH });
        log1.position.set(0, 0, -3.5); // back
        log1.rotation.y = Math.PI / 4;

        this.groundGroup.add(rock1, rock2, log1);
        this.groundGroup.position.set(-5, 0, 5);
        this.app.scene.add(this.groundGroup);

        // Bat Group ________________________________________________________________
        this.batColonyGroup = new THREE.Group();

        const numBats = 6;
        const minBatRadius = 2.0;

        for (let i = 0; i < numBats; i++) {
            const bat = new Bat({ scale: BAT_CONSTANTS.SCALE, color: BAT_CONSTANTS.COLOR });

            const angle = (i / numBats) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
            const radius = minBatRadius + Math.random() * 2.0;
            const heightOffset = (Math.random() - 0.5) * 1.2;

            bat.position.set(Math.cos(angle) * radius, heightOffset, Math.sin(angle) * radius);
            bat.rotation.y = angle + Math.PI / 2 + (Math.random() - 0.5) * 0.3;
            this.batColonyGroup.add(bat);
        }

        this.batColonyGroup.position.set(0, 6, 2);
        this.app.scene.add(this.batColonyGroup);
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
    update() {
        if (this.particles) {
            this.particles.update();
        }
    }

}

export { MyContents };