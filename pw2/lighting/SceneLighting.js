import * as THREE from 'three';
import { configureMoonShadow } from './ShadowConfig.js';

class SceneLighting {

    /**
     * @param {THREE.Scene} scene
     */
    constructor(scene) {
        this.scene = scene;

        this.pointLight = new THREE.PointLight(0xffffff, 500, 60);
        this.pointLight.position.set(0, 14, 0);
        scene.add(this.pointLight);
        scene.add(new THREE.PointLightHelper(this.pointLight, 0.5));

        this.ambientLight = new THREE.AmbientLight(0x222222, 0.45);
        scene.add(this.ambientLight);

        this.moonLight = new THREE.DirectionalLight(0xb9ccff, 0.8);
        this.moonLight.name = 'moonLight';
        this.moonLight.position.set(-40, 80, 30);
        configureMoonShadow(this.moonLight);
        scene.add(this.moonLight);
        scene.add(this.moonLight.target);
    }

    addGui(gui) {
        const folder = gui.addFolder('Time of day');
        folder.close();
    }
}

export { SceneLighting };
