import * as THREE from 'three';
import { configureMoonShadow } from './ShadowConfig.js';
import { windLighting } from '../objects/WindMaterial.js';

const DUSK = {
    sky: new THREE.Color(0x1d2740),
    moonColor: new THREE.Color(0xa9bcff),
    moonIntensity: 1.6,
    ambientColor: new THREE.Color(0x3a4a70),
    ambientIntensity: 1.2
};

const NIGHT = {
    sky: new THREE.Color(0x04060d),
    moonColor: new THREE.Color(0x7f96e0),
    moonIntensity: 0.3,
    ambientColor: new THREE.Color(0x18233f),
    ambientIntensity: 0.6
};

class SceneLighting {

    /**
     * @param {THREE.Scene} scene
     */
    constructor(scene) {
        this.scene = scene;
        this.timeOfDay = 0.75;

        this.ambientLight = new THREE.AmbientLight();
        scene.add(this.ambientLight);

        this.moonLight = new THREE.DirectionalLight();
        this.moonLight.name = 'moonLight';
        this.moonLight.position.set(-40, 80, 30);
        configureMoonShadow(this.moonLight);
        scene.add(this.moonLight);
        scene.add(this.moonLight.target);

        this.setTimeOfDay(this.timeOfDay);
    }

    /**
     * @param {number} t 0 = dusk, 1 = full night
     */
    setTimeOfDay(t) {
        this.timeOfDay = t;

        this.moonLight.color.lerpColors(DUSK.moonColor, NIGHT.moonColor, t);
        this.moonLight.intensity = THREE.MathUtils.lerp(DUSK.moonIntensity, NIGHT.moonIntensity, t);
        this.ambientLight.color.lerpColors(DUSK.ambientColor, NIGHT.ambientColor, t);
        this.ambientLight.intensity = THREE.MathUtils.lerp(DUSK.ambientIntensity, NIGHT.ambientIntensity, t);

        this.scene.background.lerpColors(DUSK.sky, NIGHT.sky, t);
        this.scene.fog.color.copy(this.scene.background);

        windLighting.uAmbientColor.value.copy(this.ambientLight.color);
        windLighting.uAmbientIntensity.value = this.ambientLight.intensity;
        windLighting.uLightColor.value.copy(this.moonLight.color);
        windLighting.uLightIntensity.value = this.moonLight.intensity;
        windLighting.uLightDirection.value
            .subVectors(this.moonLight.position, this.moonLight.target.position)
            .normalize();
    }

    addGui(gui) {
        const folder = gui.addFolder('Time of day');
        folder.add(this, 'timeOfDay', 0, 1, 0.01)
            .name("dusk → night")
            .onChange((t) => this.setTimeOfDay(t));
        folder.close();
    }
}

export { SceneLighting };
