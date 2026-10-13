import * as THREE from 'three';

class Bat extends THREE.Object3D {

    /**
     * constructs the bat
     * @param {Object} options
     * @param {number} options.scale            overall scale factor
     * @param {string|number} options.color     bat color
     */
    constructor({ scale = 1, color = "#222222" } = {}) {
        super();

        this.color = color;

        this.material = new THREE.MeshPhongMaterial({ 
            color: this.color,
            shininess: 20
        });

        // Body
        const bodyGeometry = new THREE.ConeGeometry(0.2, 0.7, 12);
        this.body = new THREE.Mesh(bodyGeometry, this.material);
        this.body.rotation.z = Math.PI;
        this.body.position.y = 0.2;
        this.body.castShadow = true;

        // Head
        const headGeometry = new THREE.SphereGeometry(0.2, 12, 12);
        this.head = new THREE.Mesh(headGeometry, this.material);
        this.head.position.y = 0.55;
        this.head.castShadow = true;

        // Ears
        const earGeometry = new THREE.ConeGeometry(0.07, 0.22, 6);

        this.leftEar = new THREE.Mesh(earGeometry, this.material);
        this.leftEar.position.set(-0.1, 0.78, 0);
        this.leftEar.rotation.z = 0.25;
        this.leftEar.castShadow = true;

        this.rightEar = new THREE.Mesh(earGeometry, this.material);
        this.rightEar.position.set(0.1, 0.78, 0);
        this.rightEar.rotation.z = -0.25;
        this.rightEar.castShadow = true;

        // Wings (3-sided cones)
        const wingGeometry = new THREE.ConeGeometry(0.80, 0.45, 3.5);

        // Left Wing
        this.leftWing = new THREE.Mesh(wingGeometry, this.material);
        this.leftWing.scale.set(1, 1, 0.08);
        this.leftWing.rotation.z = -Math.PI;
        this.leftWing.position.set(-0.1, 0.28, 0);
        this.leftWing.castShadow = true;

        // Right Wing
        this.rightWing = new THREE.Mesh(wingGeometry, this.material);
        this.rightWing.scale.set(1, 1, 0.08);
        this.rightWing.rotation.z = Math.PI;
        this.rightWing.position.set(0.1, 0.28, 0);
        this.rightWing.castShadow = true;

        this.add(this.body);
        this.add(this.head);
        this.add(this.leftEar);
        this.add(this.rightEar);
        this.add(this.leftWing);
        this.add(this.rightWing);

        this.rotation.x = Math.PI / 2;
        this.scale.set(scale, scale, scale);
    }
}

export { Bat };