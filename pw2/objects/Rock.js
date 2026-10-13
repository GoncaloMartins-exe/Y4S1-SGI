import * as THREE from 'three';

class Rock extends THREE.Object3D {

    /**
     * constructs the rock
     * @param {Object} options
     * @param {number} options.radius           sphere radius
     * @param {string} options.texturePath      path to the rock texture
     */
    constructor({ radius = 0.5, texturePath = "textures/rock.png" } = {}) {
        super();

        this.radius = radius;

        // texture
        const texture = new THREE.TextureLoader().load(texturePath);
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;

        this.material = new THREE.MeshPhongMaterial({
            map: texture,
            specular: "#111111",
            shininess: 5
        });

        const geometry = new THREE.SphereGeometry(this.radius, 16, 16);
        this.mesh = new THREE.Mesh(geometry, this.material);
        this.mesh.scale.set(1, 0.8, 1);
        this.mesh.position.y = 0;
        this.mesh.castShadow = true;
        this.mesh.receiveShadow = true;

        this.add(this.mesh);
    }
}

export { Rock };