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
        this.navigationLightTime = 0;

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

        const bodyMaterial = new THREE.MeshStandardMaterial({ color, metalness: 0.28, roughness: 0.48 });
        const frameMaterial = new THREE.MeshStandardMaterial({ color: 0x20262a, metalness: 0.45, roughness: 0.42 });
        const trimMaterial = new THREE.MeshStandardMaterial({ color: 0x68747a, metalness: 0.72, roughness: 0.28 });
        const propellerMaterial = new THREE.MeshStandardMaterial({ color: propellerColor, metalness: 0.18, roughness: 0.36 });
        const accentMaterial = new THREE.MeshStandardMaterial({ color: 0xf0a51b, metalness: 0.25, roughness: 0.42 });

        // Rounded, beveled fuselage in plan view instead of a sharp-edged box.
        const bodyShape = new THREE.Shape();
        const halfW = dimensions.body.width / 2;
        const halfD = dimensions.body.depth / 2;
        const corner = 0.075;
        bodyShape.moveTo(-halfW + corner, -halfD);
        bodyShape.lineTo(halfW - corner, -halfD);
        bodyShape.quadraticCurveTo(halfW, -halfD, halfW, -halfD + corner);
        bodyShape.lineTo(halfW, halfD - corner);
        bodyShape.quadraticCurveTo(halfW, halfD, halfW - corner, halfD);
        bodyShape.lineTo(-halfW + corner, halfD);
        bodyShape.quadraticCurveTo(-halfW, halfD, -halfW, halfD - corner);
        bodyShape.lineTo(-halfW, -halfD + corner);
        bodyShape.quadraticCurveTo(-halfW, -halfD, -halfW + corner, -halfD);
        const bodyGeometry = new THREE.ExtrudeGeometry(bodyShape, {
            depth: dimensions.body.height,
            bevelEnabled: true,
            bevelSegments: 3,
            steps: 1,
            bevelSize: 0.018,
            bevelThickness: 0.014
        });
        bodyGeometry.translate(0, 0, -dimensions.body.height / 2);
        bodyGeometry.rotateX(Math.PI / 2);
        bodyGeometry.computeVertexNormals();
        const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
        body.castShadow = true;
        body.receiveShadow = true;
        this.add(body);

        // Subtle top shell, service panels and fasteners make the central frame read as a built aircraft body.
        const bodyTop = dimensions.body.height / 2;
        const shell = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.035, 0.4), frameMaterial);
        shell.position.set(-0.035, bodyTop + 0.014, 0);
        shell.castShadow = true;
        this.add(shell);
        const hatch = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.012, 0.22), bodyMaterial);
        hatch.position.set(-0.035, bodyTop + 0.039, 0);
        this.add(hatch);
        const screwGeometry = new THREE.CylinderGeometry(0.012, 0.012, 0.008, 10);
        const screwY = bodyTop + 0.0355;
        for (const x of [-0.27, 0.2]) for (const z of [-0.19, 0.19]) {
            const screw = new THREE.Mesh(screwGeometry, trimMaterial);
            screw.position.set(x, screwY, z);
            this.add(screw);
        }
        // Cooling slots sit clear of the raised service hatch.
        for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
            const vent = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.006, 0.045), frameMaterial);
            vent.position.set(-0.22 + i * 0.105, bodyTop + 0.035, side * 0.17);
            this.add(vent);
        }

        // Gimbal camera: yaw motor + U-shaped yoke + pitch pivots + camera + lens
        const { size, lensRadius, lensLength } = dimensions.camera;
        const { motorRadius, motorHeight, yokeThickness, yokeGap } = dimensions.gimbal;
        const gimbalMaterial = new THREE.MeshStandardMaterial({ color: 0x555b60, metalness: 0.65, roughness: 0.35 });
        const cameraBodyMaterial = new THREE.MeshStandardMaterial({ color: 0x171b1e, metalness: 0.3, roughness: 0.32 });
        const lensMaterial = new THREE.MeshPhysicalMaterial({ color: 0x182b3a, metalness: 0.72, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08 });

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

        // Short contrasting bands identify the four arm ends without changing the X-frame layout.
        for (const x of [-rotorOffset * 0.79, rotorOffset * 0.79]) for (const z of [-rotorOffset * 0.79, rotorOffset * 0.79]) {
            const band = new THREE.Mesh(new THREE.BoxGeometry(0.16, armHeight + 0.008, 0.095), accentMaterial);
            band.position.set(x, armY, z);
            band.rotation.y = x * z > 0 ? -Math.PI / 4 : Math.PI / 4;
            band.castShadow = true;
            this.add(band);
        }

        // Landing gear
        const landingGear = new THREE.Group();
        const { supportSize, supportHeight, skidHeight, skidDepth } = dimensions.landingGear;
        // Fuselage edges are rounded (beveled): place the landing gear supports at the
        // rounded corners instead of the sharp virtual corners of the body bounding box.
        // Midpoint of the quadratic bevel curve that rounds each fuselage corner.
        const cx = halfW - corner / 4;
        const cz = halfD - corner / 4;
        const inset = supportSize / 2;
        const supportGeometry = new THREE.BoxGeometry(supportSize, supportHeight, supportSize);
        const skidGeometry = new THREE.BoxGeometry(dimensions.arm.length * 0.72, skidHeight, skidDepth);
        for (const sx of [-1, 1]) {
            for (const sz of [-1, 1]) {
                const support = new THREE.Mesh(supportGeometry, bodyMaterial);
                support.position.set(sx * (cx - inset), bodyBottomY - supportHeight / 2, sz * (cz - inset));
                support.castShadow = true;
                support.receiveShadow = true;
                landingGear.add(support);
            }
        }
        const skidY = bodyBottomY - supportHeight - skidHeight / 2;
        for (const sz of [-1, 1]) {
            const skid = new THREE.Mesh(skidGeometry, bodyMaterial);
            skid.position.set(0, skidY, sz * (cz - inset));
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
                const motor = new THREE.Mesh(motorGeometry, frameMaterial);
                motor.position.set(x, motorY, z);
                motor.castShadow = true;
                this.add(motor);

                // Exposed brushless motor bell and a fine metallic rim above each arm.
                const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.073, 0.078, 0.075, 24), trimMaterial);
                bell.position.set(x, motorTopY + 0.035, z);
                bell.castShadow = true;
                this.add(bell);
                const bellCap = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 20), frameMaterial);
                bellCap.position.set(x, motorTopY + 0.079, z);
                this.add(bellCap);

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

        // Four low intensity red spotlights under the arm tips, aimed down and outward.
        this.spotLights = [];
        this.spotLightIntensity = 90;
        this.beaconFrequency = 0.7;
        for (const x of [-rotorOffset, rotorOffset]) {
            for (const z of [-rotorOffset, rotorOffset]) {
                const spot = new THREE.SpotLight(0xff2020, 0, 18, Math.PI / 5, 0.45, 2.2);
                spot.position.set(x, motorY - armHeight / 2 - 0.035, z);
                spot.target.position.set(x + Math.sign(x) * 2.5, motorY - armHeight / 2 - 5, z + Math.sign(z) * 2.5);
                spot.castShadow = true;
                spot.shadow.mapSize.set(512, 512);
                spot.shadow.camera.near = 0.05;
                spot.shadow.camera.far = 18;
                spot.shadow.camera.updateProjectionMatrix();
                spot.shadow.bias = -0.0002;
                this.add(spot);
                this.add(spot.target);
                this.spotLights.push(spot);
            }
        }

        // Original forward-facing warm spotlight, kept separate from the red wing lights.
        this.frontSpotLight = new THREE.SpotLight(0xffeeaa, 0, 18, Math.PI / 5, 0.5, 2.2);
        this.frontSpotLight.position.set(dimensions.body.width / 2, bodyBottomY, 0);
        this.frontSpotLight.target.position.set(dimensions.body.width / 2 + 8, bodyBottomY - 2, 0);
        this.frontSpotLight.castShadow = true;
        this.frontSpotLight.shadow.mapSize.set(1024, 1024);
        this.frontSpotLight.shadow.camera.near = 0.1;
        this.frontSpotLight.shadow.camera.far = 18;
        this.frontSpotLight.shadow.camera.updateProjectionMatrix();
        this.frontSpotLight.shadow.bias = -0.0002;
        this.frontSpotLightIntensity = 80;
        this.add(this.frontSpotLight);
        this.add(this.frontSpotLight.target);

        // Four square LEDs: all red together, then green together. Green is mesh color only.
        this.leds = [];
        const ledSize = 0.045;
        const ledGeometry = new THREE.BoxGeometry(ledSize, 0.025, ledSize);
        for (const x of [-rotorOffset, rotorOffset]) {
            const ledMaterial = new THREE.MeshStandardMaterial({
                color: 0x222222,
                emissive: 0x000000,
                emissiveIntensity: 0
            });
            for (const z of [-rotorOffset, rotorOffset]) {
                const led = new THREE.Mesh(ledGeometry, ledMaterial);
                // Keep the square navigation LEDs close to the underside of each motor.
                led.position.set(x, motorY - armHeight / 2 - 0.004, z);
                this.add(led);
                this.leds.push(ledMaterial);
            }
        }

        this.setLights(true);

        this.traverse((object) => {
            if (object.isMesh) object.castShadow = true;
        });
        this.scale.setScalar(scale);
    }

    /**
     * turns the spotlight, the leds and the beacon on or off
     * (the intensity goes to 0 instead of hiding the light, so the shaders are not compiled again)
     * @param {boolean} on
     */
    setLights(on) {
        this.lightsOn = on;
        for (const spot of this.spotLights) spot.intensity = on ? this.spotLightIntensity : 0;
        this.frontSpotLight.intensity = on ? this.frontSpotLightIntensity : 0;
        for (const material of this.leds) {
            material.emissiveIntensity = on ? 2 : 0;
        }
    }

    toggleLights() {
        this.setLights(!this.lightsOn);
    }

    addGui(gui) {
        const folder = gui.addFolder('Drone lights');
        folder.close();
    }

    /**
     * Rotates the propellers and updates lights using elapsed time in seconds.
     * @param {number} delta seconds since the previous frame
     */
    update(delta) {
        this.navigationLightTime += delta;
        const ledPeriod = 1 / this.beaconFrequency;
        const redPhase = this.lightsOn && (this.navigationLightTime % ledPeriod) < ledPeriod / 2;
        const lightColor = redPhase ? 0xff2424 : 0x36ff9a;
        const lightEmission = redPhase ? 0x8b0808 : 0x08733b;
        this.leds.forEach(material => {
            material.color.setHex(this.lightsOn ? lightColor : 0x222222);
            material.emissive.setHex(this.lightsOn ? lightEmission : 0x000000);
        });

        if (this.lightsOn) {
            const spotPeriod = 1 / (this.beaconFrequency * 2);
            const spotlightsOn = (this.navigationLightTime % spotPeriod) < spotPeriod / 2;
            for (const spot of this.spotLights) {
                spot.intensity = spotlightsOn ? this.spotLightIntensity : 0;
            }
        }

        this.propellers.forEach((propeller, index) => {
            const direction = index % 2 === 0 ? 1 : -1;
            propeller.rotation.y = THREE.MathUtils.euclideanModulo(
                propeller.rotation.y + direction * this.propellerSpeed * delta,
                Math.PI * 2
            );
        });
    }

    /**
     * Adds the drone lights controls to the given GUI folder.
     * Creates a "Drone lights" subfolder inside the provided folder.
     * @param {GUI} folder - The parent GUI folder (should be the "Drone" folder)
     */
    addGui(folder) {
        const lightsFolder = folder.addFolder('Drone lights');

        const params = {
            spotColor: this.spotLights[0].color.getHex(),
            spotDecay: this.spotLights[0].decay,
            spotDistance: this.spotLights[0].distance,
            beaconFrequency: this.beaconFrequency,
            spotIntensity: this.spotLightIntensity
        };

        lightsFolder.addColor(params, 'spotColor')
            .name('Spot color')
            .onChange((value) => this.spotLights.forEach(spot => spot.color.setHex(value)));

        lightsFolder.add(params, 'spotDecay', 1, 3, 0.1)
            .name('Spot decay')
            .onChange((value) => this.spotLights.forEach(spot => { spot.decay = value; }));

        lightsFolder.add(params, 'spotDistance', 5, 40, 1)
            .name('Spot distance')
            .onChange((value) => this.spotLights.forEach(spot => { spot.distance = value; }));

        lightsFolder.add(params, 'beaconFrequency', 0.5, 3, 0.1)
            .name('Blink frequency (Hz)')
            .onChange((value) => { this.beaconFrequency = value; });

        lightsFolder.add(params, 'spotIntensity', 0, 90, 0.1)
            .name('Red spot intensity')
            .onChange((value) => {
                this.spotLightIntensity = value;
                for (const spot of this.spotLights) spot.intensity = this.lightsOn ? value : 0;
            });
    }
}

export { Drone };
