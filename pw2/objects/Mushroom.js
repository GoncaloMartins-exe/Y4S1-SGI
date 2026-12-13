import * as THREE from 'three';
import { applyMushroomNoise } from './MushroomNoise.js';

// Placeholder: cylinder stem + half sphere cap
class Mushroom extends THREE.Object3D {

    /**
     * constructs the mushroom
     * @param {Object} options
     * @param {number} options.stemRadius       stem radius
     * @param {number} options.stemHeight       stem height
     * @param {number} options.capRadius        cap radius
     * @param {string|number} options.colorStem stem color
     * @param {string|number} options.colorCap  cap color
     */
    constructor({ stemRadius = 0.05, stemHeight = 0.3, capRadius = 0.15, colorStem = "#e8dcc0", colorCap = "#a0522d" } = {}) {
        super();

        this.stemRadius = stemRadius;
        this.stemHeight = stemHeight;
        this.capRadius = capRadius;
        this.colorStem = colorStem;
        this.colorCap = colorCap;

        // stem
        this.stemMaterial = new THREE.MeshPhongMaterial({ color: this.colorStem });
        const stemGeometry = new THREE.CylinderGeometry(this.stemRadius * 0.8, this.stemRadius, this.stemHeight, 8);
        this.stem = new THREE.Mesh(stemGeometry, this.stemMaterial);
        this.stem.position.y = this.stemHeight / 2;
        this.stem.castShadow = true;
        this.stem.receiveShadow = true;

        // cap (half sphere, a bit flattened)
        this.capMaterial = new THREE.MeshPhongMaterial({ color: this.colorCap, side: THREE.DoubleSide });
        const capGeometry = new THREE.SphereGeometry(this.capRadius, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
        this.cap = new THREE.Mesh(capGeometry, this.capMaterial);
        this.cap.scale.y = 0.6;
        this.cap.position.y = this.stemHeight;
        this.cap.castShadow = true;
        // the cap also receives shadows (of the trees, the drone and of other mushrooms)
        this.cap.receiveShadow = true;

        // perlin noise: color, spots, glow and distortion on the cap, only color and glow on the stem
        applyMushroomNoise(this.capMaterial, true);
        applyMushroomNoise(this.stemMaterial, false);

        this.add(this.stem);
        this.add(this.cap);
    }
}

export { Mushroom };
