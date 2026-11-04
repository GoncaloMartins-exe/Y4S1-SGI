import * as THREE from 'three';

// A bush made from three flattened lobes.
class Bush extends THREE.Object3D {

    /**
     * constructs the bush
     * @param {Object} options
     * @param {number} options.radius           bush radius
     * @param {string|number} options.color     bush color
     */
    constructor({ radius = 0.5, color = "#2f4f1f" } = {}) {
        super();

        this.radius = radius;
        this.color = color;

        this.material = new THREE.MeshPhongMaterial({ color: this.color, shininess: 5 });
        const geometry = new THREE.SphereGeometry(this.radius, 12, 8);

        // [x, z, scale]
        const lobes = [
            [0, 0, 1.0],
            [this.radius * 0.8, this.radius * 0.3, 0.7],
            [-this.radius * 0.6, -this.radius * 0.5, 0.6]
        ];

        for (const [x, z, s] of lobes) {
            const lobe = new THREE.Mesh(geometry, this.material);
            lobe.scale.set(s, s * 0.7, s);
            lobe.position.set(x, this.radius * s * 0.7, z);
            lobe.castShadow = true;
            lobe.receiveShadow = true;
            this.add(lobe);
        }
    }
}

export { Bush };
