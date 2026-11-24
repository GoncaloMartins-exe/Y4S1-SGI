import * as THREE from 'three';

class Drone extends THREE.Object3D {
    /**
     * @param {Object} options
     * @param {number} options.scale                    overall scale factor
     * @param {string|number} options.color             body and arm color
     * @param {string|number} options.propellerColor    propeller color
        * @param {number} options.propellerSpeed        propeller speed in radians per second
     */
    constructor({
        scale = 1,
        color = "#333333",
        propellerColor = "#777777",
        propellerSpeed = 45
    } = {}) {
        super();
        this.propellerSpeed = propellerSpeed;

        const dimensions = {
            body: { width: 0.8, height: 0.2 * (2 / 3), depth: 0.6 },
            camera: { size: 0.20, lensRadius: 0.08, lensLength: 0.08 },
            gimbal: { motorRadius: 0.035, motorHeight: 0.04, yokeThickness: 0.03, yokeGap: 0.01 },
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

        // Gimbal camera: yaw motor + U-shaped yoke + pitch pivots + camera + lens
        const { size, lensRadius, lensLength } = dimensions.camera;
        const { motorRadius, motorHeight, yokeThickness, yokeGap } = dimensions.gimbal;
        const gimbalMaterial = new THREE.MeshStandardMaterial({ color: 0x555b60, metalness: 0.65, roughness: 0.35 });
        const cameraBodyMaterial = new THREE.MeshStandardMaterial({ color: 0x222222, flatShading: true });
        const lensMaterial = new THREE.MeshStandardMaterial({ color: 0x182b3a, metalness: 0.65, roughness: 0.2 });

        const bodyBottomY = -dimensions.body.height / 2;
        const cameraX = dimensions.body.width / 2 - size / 2 - lensLength / 2;
        const barY = bodyBottomY - motorHeight - yokeThickness / 2;
        const cameraY = barY - yokeThickness / 2 - yokeGap - size / 2;
        const legZ = size / 2 + yokeGap + yokeThickness / 2;
        const legTopY = barY;
        const legBottomY = cameraY;

        const addPart = (mesh, x, y, z) => {
            mesh.position.set(x, y, z);
            mesh.castShadow = true;
            this.add(mesh);
        };

        // Yaw motor under the nose.
        addPart(
            new THREE.Mesh(new THREE.CylinderGeometry(motorRadius, motorRadius, motorHeight, 16), gimbalMaterial),
            cameraX, bodyBottomY - motorHeight / 2, 0
        );

        // U-shaped yoke: top bar + two side legs
        addPart(
            new THREE.Mesh(new THREE.BoxGeometry(0.07, yokeThickness, legZ * 2 + yokeThickness), gimbalMaterial),
            cameraX, barY, 0
        );
        const legGeometry = new THREE.BoxGeometry(0.05, legTopY - legBottomY, yokeThickness);
        const pivotLength = yokeGap + yokeThickness;
        const pivotGeometry = new THREE.CylinderGeometry(0.06, 0.06, pivotLength, 12);
        for (const side of [-1, 1]) {
            addPart(new THREE.Mesh(legGeometry, gimbalMaterial), cameraX, (legTopY + legBottomY) / 2, side * legZ);

            // Pitch pivots span from each yoke leg to the camera body side.
            const pivot = new THREE.Mesh(pivotGeometry, gimbalMaterial);
            pivot.rotation.x = Math.PI / 2;
            addPart(pivot, cameraX, cameraY, side * (size / 2 + pivotLength / 2));
        }

        // Camera and lens
        addPart(new THREE.Mesh(new THREE.BoxGeometry(size, size, size), cameraBodyMaterial), cameraX, cameraY, 0);

        const cameraLens = new THREE.Mesh(
            new THREE.CylinderGeometry(lensRadius, lensRadius, lensLength, 16),
            lensMaterial
        );
        cameraLens.rotation.z = -Math.PI / 2;
        addPart(cameraLens, cameraX + size / 2 + lensLength / 2, cameraY, 0);

        // point a little in front of the lens, used by the first person camera (Drone FPS)
        // so the parts of the drone are not seen through the near plane
        this.lensPoint = new THREE.Object3D();
        this.lensPoint.position.set(cameraX + size / 2 + lensLength + 0.06, cameraY, 0);
        this.add(this.lensPoint);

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

        // lights (L key): a spotlight under the nose pointing to the front and down, and a led under each motor
        // the target is a child of the drone, so the spotlight follows it when it moves and turns
        this.spotLight = new THREE.SpotLight(0xfff1d8, 0, 30, Math.PI / 7, 0.5, 1.5);
        this.spotLight.position.set(dimensions.body.width / 2, bodyBottomY, 0);
        this.spotLight.target.position.set(dimensions.body.width / 2 + 6, bodyBottomY - 4, 0);
        this.spotLightIntensity = 30;
        this.add(this.spotLight);
        this.add(this.spotLight.target);

        // green leds at the front (+X) and red ones at the back, like the navigation lights of a real drone
        this.leds = [];
        const ledRadius = 0.035;
        const ledGeometry = new THREE.SphereGeometry(ledRadius, 10, 8);
        for (const x of [-rotorOffset, rotorOffset]) {
            const ledMaterial = new THREE.MeshStandardMaterial({
                color: 0x222222,
                emissive: x > 0 ? 0x33ff66 : 0xff2222
            });
            for (const z of [-rotorOffset, rotorOffset]) {
                const led = new THREE.Mesh(ledGeometry, ledMaterial);
                led.position.set(x, motorY - armHeight / 2 - ledRadius * 0.6, z);
                this.add(led);
            }
            this.leds.push(ledMaterial);
        }

        this.setLights(true);

        this.scale.setScalar(scale);
    }

    /**
     * turns the spotlight and the leds on or off
     * (the intensity goes to 0 instead of hiding the light, so the shaders are not compiled again)
     * @param {boolean} on
     */
    setLights(on) {
        this.lightsOn = on;
        this.spotLight.intensity = on ? this.spotLightIntensity : 0;
        for (const material of this.leds) {
            material.emissiveIntensity = on ? 2 : 0;
        }
    }

    toggleLights() {
        this.setLights(!this.lightsOn);
    }

    /**
     * Rotates the propellers using elapsed time in seconds.
     * @param {number} delta seconds since the previous frame
     */
    update(delta) {
        this.propellers.forEach((propeller, index) => {
            const direction = index % 2 === 0 ? 1 : -1;
            propeller.rotation.y = THREE.MathUtils.euclideanModulo(
                propeller.rotation.y + direction * this.propellerSpeed * delta,
                Math.PI * 2
            );
        });
    }
}

export { Drone };