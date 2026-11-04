import * as THREE from 'three';

class Rock extends THREE.Object3D {

    /**
     * constructs the rock
     * @param {Object} options
     * @param {number} options.radius           approximate rock radius
     * @param {string} options.texturePath      path to the rock texture
     * @param {number} options.detail           icosahedron subdivision level
     */
    constructor({ radius = 0.5, texturePath = "textures/rock.png", detail = 2 } = {}) {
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

        const geometry = new THREE.IcosahedronGeometry(this.radius, detail);
        const position = geometry.attributes.position;
        const vertex = new THREE.Vector3();
        let lowestY = Infinity;

        for (let i = 0; i < position.count; i++) {
            vertex.fromBufferAttribute(position, i);

            const angle = Math.atan2(vertex.z, vertex.x);
            const variation = 0.88
                + 0.10 * Math.sin(angle * 3.0 + vertex.y * 2.7)
                + 0.06 * Math.cos(angle * 5.0 - vertex.y * 4.0);

            vertex.x *= variation * 1.15;
            vertex.z *= variation * 0.90;
            vertex.y *= 0.72 + 0.06 * Math.sin(angle * 2.0);

            if (vertex.y < -this.radius * 0.38) {
                vertex.y = -this.radius * 0.38;
            }

            position.setXYZ(i, vertex.x, vertex.y, vertex.z);
            lowestY = Math.min(lowestY, vertex.y);
        }

        // Move the bottom of the rock onto the local ground plane
        for (let i = 0; i < position.count; i++) {
            position.setY(i, position.getY(i) - lowestY);
        }
        position.needsUpdate = true;
        geometry.computeVertexNormals();

        this.mesh = new THREE.Mesh(geometry, this.material);
        this.mesh.scale.set(1, 0.8, 1);
        this.mesh.position.y = 0;
        this.mesh.castShadow = true;
        this.mesh.receiveShadow = true;

        this.add(this.mesh);
    }
}

export { Rock };