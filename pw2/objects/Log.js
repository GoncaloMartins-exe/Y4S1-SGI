import * as THREE from 'three';

// Placeholder: a fallen log lying on the ground
class Log extends THREE.Object3D {

    /**
     * constructs the fallen log
     * @param {Object} options
     * @param {number} options.radius           log radius
     * @param {number} options.length           log length
     * @param {string|number} options.color     log color
     */
    constructor({ radius = 0.2, length = 2, color = "#664507" } = {}) {
        super();

        this.radius = radius;
        this.length = length;
        this.color = color;

        this.material = new THREE.MeshPhongMaterial({ color: this.color });

        const geometry = new THREE.CylinderGeometry(this.radius, this.radius, this.length, 12);
        this.mesh = new THREE.Mesh(geometry, this.material);
        this.mesh.rotation.z = Math.PI / 2;
        this.mesh.position.y = this.radius;
        this.mesh.castShadow = true;
        this.mesh.receiveShadow = true;

        this.add(this.mesh);
    }
}

export { Log };