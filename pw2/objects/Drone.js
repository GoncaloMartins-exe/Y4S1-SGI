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

        // Landing gear
        const landingGear = new THREE.Group();
        const supportGeometry = new THREE.BoxGeometry(0.06, 0.32, 0.06);
        const skidGeometry = new THREE.BoxGeometry(1.3, 0.06, 0.08);
        for (const x of [-0.37, 0.37]) {
            for (const z of [-0.27, 0.27]) {
                const support = new THREE.Mesh(supportGeometry, bodyMaterial);
                support.position.set(x, -0.22, z);
                support.castShadow = true;
                support.receiveShadow = true;
                landingGear.add(support);
            }
        }
        for (const z of [-0.27, 0.27]) {
            const skid = new THREE.Mesh(skidGeometry, bodyMaterial);
            skid.position.set(0, -0.39, z);
            skid.castShadow = true;
            skid.receiveShadow = true;
            landingGear.add(skid);
        }
        this.add(landingGear);

        this.propellers = [];
        const propellerBladeGeometry = new THREE.BoxGeometry(0.42, 0.025, 0.09);
        const propellerConnectorGeometry = new THREE.CylinderGeometry(0.055, 0.055, 0.03, 16);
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

            const propeller = new THREE.Group();
            propeller.position.set(x, y + 0.08, z);
            for (const bladeX of [-0.22, 0.22]) {
                const blade = new THREE.Mesh(propellerBladeGeometry, propellerMaterial);
                blade.position.x = bladeX;
                blade.castShadow = true;
                propeller.add(blade);
            }
            const connector = new THREE.Mesh(propellerConnectorGeometry, bodyMaterial);
            connector.castShadow = true;
            propeller.add(connector);
            this.add(propeller);
            this.propellers.push(propeller);
        }

        this.scale.setScalar(scale);
    }
}

export { Drone };