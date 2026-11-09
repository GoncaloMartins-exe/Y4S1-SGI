import * as THREE from 'three';

class Drone extends THREE.Object3D {
    /**
     * @param {Object} options
     * @param {number} options.scale                    overall scale factor
     * @param {string|number} options.color             body and arm color
     * @param {string|number} options.propellerColor    propeller color
     */
    constructor({
        scale = 1,
        color = "#333333",
        propellerColor = "#777777"
    } = {}) {
        super();

        const bodyMaterial = new THREE.MeshStandardMaterial({ color, flatShading: true });
        const propellerMaterial = new THREE.MeshStandardMaterial({ color: propellerColor });

        const body = new THREE.Mesh(
            new THREE.BoxGeometry(0.8, 0.2, 0.6),
            bodyMaterial
        );
        body.castShadow = true;
        body.receiveShadow = true;
        this.add(body);

        const armGeometry = new THREE.BoxGeometry(1.8, 0.08, 0.08);
        const arm = new THREE.Mesh(armGeometry, bodyMaterial);
        arm.castShadow = true;
        arm.rotation.y = Math.PI / 4;
        this.add(arm);

        const secondArm = arm.clone();
        secondArm.rotation.y = -Math.PI / 4;
        this.add(secondArm);

        this.propellers = [];
        const propellerGeometry = new THREE.CylinderGeometry(0.28, 0.28, 0.025, 16);
        const motorGeometry = new THREE.CylinderGeometry(0.09, 0.09, 0.12, 12);
        const positions = [
            [-0.65, 0, -0.65],
            [0.65, 0, -0.65],
            [-0.65, 0, 0.65],
            [0.65, 0, 0.65]
        ];

        for (const [x, y, z] of positions) {
            const motor = new THREE.Mesh(motorGeometry, bodyMaterial);
            motor.position.set(x, y, z);
            motor.castShadow = true;
            this.add(motor);

            const propeller = new THREE.Mesh(propellerGeometry, propellerMaterial);
            propeller.position.set(x, y + 0.08, z);
            propeller.castShadow = true;
            this.add(propeller);
            this.propellers.push(propeller);
        }

        this.scale.setScalar(scale);
    }
}

export { Drone };