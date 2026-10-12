import * as THREE from 'three';

// Placeholder: flat plane (it will later be replaced by real terrain geometry)
class Terrain extends THREE.Object3D {

    /**
     * constructs the terrain segment
     * @param {Object} options
     * @param {number} options.width            size along the X axis
     * @param {number} options.depth            size along the Z axis
     * @param {string|number} options.color     diffuse color
     */
    constructor({width = 500, depth = 500, color = "#3f5a32"} = {}) {
        super();

        this.width = width;
        this.depth = depth;
        this.color = color;

        this.material = new THREE.MeshPhongMaterial({
            color: this.color,
            specular: "#111111",
            shininess: 10,
            side: THREE.DoubleSide
        });

        const geometry = new THREE.PlaneGeometry(this.width, this.depth);
        this.mesh = new THREE.Mesh(geometry, this.material);
        this.mesh.rotation.x = -Math.PI / 2;
        this.mesh.receiveShadow = true;

        this.add(this.mesh);
    }
}

export { Terrain };