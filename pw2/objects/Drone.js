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

        const dimensions = {
            body: { width: 0.8, height: 0.2 * (2 / 3), depth: 0.6 },
            camera: { size: 0.20, lensRadius: 0.08, lensLength: 0.08 },
            arm: { length: 1.8, width: 0.08, heightRatio: 2 / 3 },
            landingGear: { supportSize: 0.06, supportHeight: 0.32, skidHeight: 0.06, skidDepth: 0.08 },
            motor: { radius: 0.09 },
            propeller: { bladeLength: 0.42, bladeThickness: 0.025, bladeWidth: 0.09, connectorRadius: 0.055, connectorHeight: 0.03 }
        };
        const armHeight = dimensions.body.height * dimensions.arm.heightRatio;
        const bodyTopY = dimensions.body.height / 2;
        const armY = bodyTopY - armHeight / 2;
        const armTopY = armY + armHeight / 2;
        const rotorOffset = dimensions.arm.length / (2 * Math.sqrt(2));

        const bodyMaterial = new THREE.MeshStandardMaterial({ color, flatShading: true });
        const propellerMaterial = new THREE.MeshStandardMaterial({ color: propellerColor });

        const body = new THREE.Mesh(
            new THREE.BoxGeometry(dimensions.body.width, dimensions.body.height, dimensions.body.depth),
            bodyMaterial
        );
        body.castShadow = true;
        body.receiveShadow = true;
        this.add(body);

        // Camera
        const cameraBodyMaterial = new THREE.MeshStandardMaterial({ color: 0x222222, flatShading: true });
        const cameraBody = new THREE.Mesh(
            new THREE.BoxGeometry(dimensions.camera.size, dimensions.camera.size, dimensions.camera.size),
            cameraBodyMaterial
        );
        cameraBody.position.y = -dimensions.body.height / 2 - dimensions.camera.size / 2;
        cameraBody.castShadow = true;
        cameraBody.receiveShadow = true;
        this.add(cameraBody);

        const cameraLens = new THREE.Mesh(
            new THREE.CylinderGeometry(dimensions.camera.lensRadius, dimensions.camera.lensRadius, dimensions.camera.lensLength, 16),
            new THREE.MeshStandardMaterial({ color: 0x182b3a, metalness: 0.65, roughness: 0.2 })
        );
        cameraLens.rotation.z = -Math.PI / 2;
        cameraLens.position.set(
            dimensions.camera.size / 2 + dimensions.camera.lensLength / 2,
            cameraBody.position.y,
            0
        );
        cameraLens.castShadow = true;
        this.add(cameraLens);

        const armGeometry = new THREE.BoxGeometry(dimensions.arm.length, armHeight, dimensions.arm.width);
        const arm = new THREE.Mesh(armGeometry, bodyMaterial);
        arm.castShadow = true;
        arm.position.y = armY;
        arm.rotation.y = Math.PI / 4;
        this.add(arm);

        const secondArm = arm.clone();
        secondArm.rotation.y = -Math.PI / 4;
        this.add(secondArm);

        // Landing gear
        const landingGear = new THREE.Group();
        const { supportSize, supportHeight, skidHeight, skidDepth } = dimensions.landingGear;
        const bodyBottomY = -dimensions.body.height / 2;
        const supportX = dimensions.body.width / 2 - supportSize / 2;
        const supportZ = dimensions.body.depth / 2 - supportSize / 2;
        const supportGeometry = new THREE.BoxGeometry(supportSize, supportHeight, supportSize);
        const skidGeometry = new THREE.BoxGeometry(dimensions.arm.length * 0.72, skidHeight, skidDepth);
        for (const x of [-supportX, supportX]) {
            for (const z of [-supportZ, supportZ]) {
                const support = new THREE.Mesh(supportGeometry, bodyMaterial);
                support.position.set(x, bodyBottomY - supportHeight / 2, z);
                support.castShadow = true;
                support.receiveShadow = true;
                landingGear.add(support);
            }
        }
        const skidY = bodyBottomY - supportHeight - skidHeight / 2;
        for (const z of [-supportZ, supportZ]) {
            const skid = new THREE.Mesh(skidGeometry, bodyMaterial);
            skid.position.set(0, skidY, z);
            skid.castShadow = true;
            skid.receiveShadow = true;
            landingGear.add(skid);
        }
        this.add(landingGear);

        this.propellers = [];
        const { bladeLength, bladeThickness, bladeWidth, connectorRadius, connectorHeight } = dimensions.propeller;
        const propellerBladeGeometry = new THREE.BoxGeometry(bladeLength, bladeThickness, bladeWidth);
        const propellerConnectorGeometry = new THREE.CylinderGeometry(connectorRadius, connectorRadius, connectorHeight, 16);
        const motorGeometry = new THREE.CylinderGeometry(dimensions.motor.radius, dimensions.motor.radius, armHeight, 12);
        const motorY = armY;
        const motorTopY = motorY + armHeight / 2;
        const rotorY = Math.max(armTopY, motorTopY) + connectorHeight / 2;

        for (const x of [-rotorOffset, rotorOffset]) {
            for (const z of [-rotorOffset, rotorOffset]) {
                const motor = new THREE.Mesh(motorGeometry, bodyMaterial);
                motor.position.set(x, motorY, z);
                motor.castShadow = true;
                this.add(motor);

                const propeller = new THREE.Group();
                propeller.position.set(x, rotorY, z);
                for (const bladeX of [-bladeLength / 2, bladeLength / 2]) {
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
        }

        this.scale.setScalar(scale);
    }
}

export { Drone };