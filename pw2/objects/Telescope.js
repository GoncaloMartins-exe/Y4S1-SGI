import * as THREE from 'three';

const PIVOT_HEIGHT = 1.35;

// binocular viewer of a viewpoint: a column, a fork that turns and a head that tilts
// the front is -Z, like the cameras
class Telescope extends THREE.Object3D {

    /**
     * @param {Object} options
     * @param {string|number} options.color   paint of the head and the column
     * @param {number} options.maxYaw         how much it turns to each side (radians)
     * @param {number} options.minPitch       looking down (radians)
     * @param {number} options.maxPitch       looking up (radians)
     */
    constructor({ color = '#5fa396', maxYaw = 1.4, minPitch = -0.7, maxPitch = 0.5 } = {}) {
        super();
        this.maxYaw = maxYaw;
        this.minPitch = minPitch;
        this.maxPitch = maxPitch;

        this.materials = {
            paint: new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05 }),
            steel: new THREE.MeshStandardMaterial({ color: '#a3a9ad', roughness: 0.4, metalness: 0.3 }),
            rubber: new THREE.MeshStandardMaterial({ color: '#15171a', roughness: 0.9 }),
            glass: new THREE.MeshStandardMaterial({
                color: '#1c3350', emissive: '#16304f', emissiveIntensity: 0.5, roughness: 0.08, metalness: 0.3
            }),
            brass: new THREE.MeshStandardMaterial({ color: '#c79a45', roughness: 0.35, metalness: 0.7 })
        };

        this.createColumn();
        this.createFork();
        this.createHead();
        this.aim(0, 0);
    }

    createColumn() {
        this.cylinder(this, 0.2, 0.22, 0.04, 'steel', [0, 0.02, 0]);
        this.cylinder(this, 0.055, 0.075, 1.0, 'paint', [0, 0.54, 0]);
        this.cylinder(this, 0.085, 0.085, 0.05, 'steel', [0, 1.05, 0]);
        for (let i = 0; i < 4; i++) {
            const angle = Math.PI / 4 + i * Math.PI / 2;
            this.cylinder(this, 0.018, 0.018, 0.02, 'rubber', [Math.cos(angle) * 0.15, 0.05, Math.sin(angle) * 0.15], 0, 6);
        }
    }

    createFork() {
        this.fork = new THREE.Group();
        this.fork.position.y = PIVOT_HEIGHT;
        this.add(this.fork);

        this.box(this.fork, 0.42, 0.04, 0.09, 'steel', [0, -0.25, 0]);
        for (const side of [-1, 1]) {
            this.box(this.fork, 0.03, 0.3, 0.09, 'steel', [side * 0.195, -0.12, 0]);
            const bolt = this.cylinder(this.fork, 0.045, 0.045, 0.06, 'rubber', [side * 0.2, 0, 0]);
            bolt.rotation.z = Math.PI / 2;
        }
    }

    createHead() {
        this.head = new THREE.Group();
        this.fork.add(this.head);

        const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), this.materials.paint);
        shell.scale.set(0.17, 0.14, 0.2);
        this.head.add(shell);

        // coin box under the head
        this.box(this.head, 0.13, 0.1, 0.12, 'paint', [0, -0.14, 0.05]);
        this.box(this.head, 0.06, 0.05, 0.01, 'brass', [0, -0.13, 0.115]);
        this.box(this.head, 0.006, 0.03, 0.012, 'rubber', [0, -0.13, 0.117]);

        const forward = Math.PI / 2;
        for (const side of [-1, 1]) {
            const x = side * 0.075;
            this.cylinder(this.head, 0.062, 0.056, 0.24, 'paint', [x, 0.01, -0.23], -forward);
            this.cylinder(this.head, 0.068, 0.068, 0.03, 'steel', [x, 0.01, -0.35], -forward);
            this.cylinder(this.head, 0.054, 0.054, 0.004, 'glass', [x, 0.01, -0.367], -forward);

            this.cylinder(this.head, 0.036, 0.036, 0.08, 'steel', [x * 0.6, 0.02, 0.2], forward);
            this.cylinder(this.head, 0.046, 0.036, 0.04, 'rubber', [x * 0.6, 0.02, 0.25], forward);
        }

        // where the camera is
        this.lensPoint = new THREE.Object3D();
        this.lensPoint.position.set(0, 0.01, -0.4);
        this.head.add(this.lensPoint);

        this.traverse((object) => {
            if (!object.isMesh) return;
            object.castShadow = true;
            object.receiveShadow = true;
        });
    }

    cylinder(parent, top, bottom, height, material, position, rotationX = 0, segments = 20) {
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(top, bottom, height, segments), this.materials[material]);
        mesh.position.fromArray(position);
        mesh.rotation.x = rotationX;
        parent.add(mesh);
        return mesh;
    }

    box(parent, width, height, depth, material, position) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), this.materials[material]);
        mesh.position.fromArray(position);
        parent.add(mesh);
        return mesh;
    }

    /**
     * turns the telescope, inside its limits
     * @param {number} yaw    positive to the left (radians)
     * @param {number} pitch  positive up (radians)
     */
    aim(yaw, pitch) {
        this.fork.rotation.y = THREE.MathUtils.clamp(yaw, -this.maxYaw, this.maxYaw);
        this.head.rotation.x = THREE.MathUtils.clamp(pitch, this.minPitch, this.maxPitch);
    }

    turn(yaw, pitch) {
        this.aim(this.fork.rotation.y + yaw, this.head.rotation.x + pitch);
    }
}

export { Telescope };
