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

        const terrainLoader = new THREE.TextureLoader();

        const ambientLight = new THREE.AmbientLight( 0x999999 );
        this.add(ambientLight);

        this.heightmap = terrainLoader.load('assets/heightmap.png');
        this.texture = terrainLoader.load('assets/heightmap_color.png');

        this.terrainMaterial = new THREE.MeshStandardMaterial({
            //map: this.texture,
            color: 0x4e6435,
            displacementMap: this.heightmap,
            displacementScale: 50
        })

        this.terrainWidth = 200;

        let geometry = new THREE.PlaneGeometry(this.terrainWidth, this.terrainWidth, 256, 256);
        this.terrainMesh = new THREE.Mesh( geometry, this.terrainMaterial );
        this.terrainMesh.rotation.x = -Math.PI / 2;
        this.add(this.terrainMesh);
    }
}

export { Terrain };