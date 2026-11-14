import * as THREE from 'three';

// Owl made with simple geometries (predator of the bats)
// head points to +Z, wings along X
// the wings flap a few times and then glide
class Owl extends THREE.Object3D {

    /**
     * @param {Object} options
     * @param {number} options.scale            overall scale factor
     * @param {string|number} options.color     body and head color
     * @param {string|number} options.wingColor wings and tail color
     * @param {string|number} options.faceColor facial disc color
     * @param {string|number} options.eyeColor
     * @param {number} options.flapSpeed        wingbeat speed in radians per second
     * @param {number} options.glideSpeed       how fast it changes between flapping and gliding
     */
    constructor({
        scale = 1,
        color = "#7a5a3a",
        wingColor = "#6b4a2c",
        faceColor = "#d9c3a0",
        eyeColor = "#ffb000",
        flapSpeed = 6,
        glideSpeed = 0.8
    } = {}) {
        super();

        this.flapSpeed = flapSpeed;
        this.glideSpeed = glideSpeed;
        this.flapAmplitude = THREE.MathUtils.degToRad(35);
        this.dihedral = THREE.MathUtils.degToRad(6);     // wings a bit up while gliding

        const bodyMaterial = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
        const wingMaterial = new THREE.MeshStandardMaterial({ color: wingColor, roughness: 0.9, side: THREE.DoubleSide });
        const faceMaterial = new THREE.MeshStandardMaterial({ color: faceColor, roughness: 0.9, side: THREE.DoubleSide });
        const eyeMaterial = new THREE.MeshStandardMaterial({ color: eyeColor, emissive: eyeColor, emissiveIntensity: 0.6 });
        const darkMaterial = new THREE.MeshStandardMaterial({ color: "#111111" });
        const beakMaterial = new THREE.MeshStandardMaterial({ color: "#3a3226" });

        this.buildBody(bodyMaterial, faceMaterial, eyeMaterial, darkMaterial, beakMaterial);
        this.buildWings(wingMaterial);
        this.buildTail(wingMaterial);

        this.scale.setScalar(scale);
    }

    /**
     * body, head, facial disc, eyes, beak and ear tufts
     */
    buildBody(bodyMaterial, faceMaterial, eyeMaterial, darkMaterial, beakMaterial) {
        // body: ellipsoid along Z
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 12), bodyMaterial);
        body.scale.set(0.9, 0.8, 1.4);
        this.add(body);

        this.buildHead(bodyMaterial, faceMaterial, eyeMaterial, darkMaterial, beakMaterial);

        // feet tucked under the tail
        const footGeometry = new THREE.SphereGeometry(0.04, 8, 6);
        for (const side of [-1, 1]) {
            const foot = new THREE.Mesh(footGeometry, darkMaterial);
            foot.position.set(side * 0.07, -0.16, -0.2);
            foot.scale.set(1, 0.7, 1.5);
            this.add(foot);
        }
    }

    /**
     * head with the face, eyes, beak and tufts on its surface
     */
    buildHead(bodyMaterial, faceMaterial, eyeMaterial, darkMaterial, beakMaterial) {
        const radius = 0.2;
        const head = new THREE.Group();
        head.position.set(0, 0.1, 0.36);
        this.add(head);

        head.add(new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 16), bodyMaterial));

        const up = new THREE.Vector3(0, 1, 0);
        const front = new THREE.Vector3(0, 0, 1);

        // adds a part on the head, in the direction dir
        const addOnSurface = (mesh, dir, distance, axis = front) => {
            dir.normalize();
            mesh.position.copy(dir).multiplyScalar(distance);
            mesh.quaternion.setFromUnitVectors(axis, dir);
            head.add(mesh);
            return mesh;
        };

        // facial disc: part of a slightly bigger sphere
        const disc = new THREE.Mesh(
            new THREE.SphereGeometry(radius * 1.02, 24, 8, 0, Math.PI * 2, 0, 0.85),
            faceMaterial
        );
        addOnSurface(disc, new THREE.Vector3(0, 0.12, 1), 0, up);

        // eyes and pupils (flattened spheres)
        const eyeGeometry = new THREE.SphereGeometry(0.048, 16, 10);
        const pupilGeometry = new THREE.SphereGeometry(0.024, 12, 8);
        for (const side of [-1, 1]) {
            const dir = new THREE.Vector3(side * 0.4, 0.2, 0.9);
            const eye = addOnSurface(new THREE.Mesh(eyeGeometry, eyeMaterial), dir.clone(), radius);
            eye.scale.z = 0.4;
            const pupil = addOnSurface(new THREE.Mesh(pupilGeometry, darkMaterial), dir.clone(), radius + 0.016);
            pupil.scale.z = 0.35;

            // ear tufts
            const tuft = addOnSurface(
                new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.09, 5), bodyMaterial),
                new THREE.Vector3(side * 0.5, 0.85, 0.15), radius + 0.02, up
            );
            tuft.rotateX(-0.3);
        }

        // beak pointing forward and down
        const beak = addOnSurface(
            new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.07, 6), beakMaterial),
            new THREE.Vector3(0, -0.15, 1), radius + 0.01
        );
        beak.quaternion.setFromUnitVectors(up, new THREE.Vector3(0, -0.75, 0.66).normalize());
    }

    /**
     * flat wing shape in the XZ plane (x out from the shoulder, +z to the front)
     * @param {number[][]} outline [x, forward] points
     * @param {THREE.Material} material
     */
    createFlatPart(outline, material) {
        const shape = new THREE.Shape(outline.map(([x, forward]) => new THREE.Vector2(x, forward)));
        const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), material);
        mesh.rotation.x = Math.PI / 2;      // shape +Y becomes +Z (front)
        return mesh;
    }

    /**
     * two wings, each one with an arm (shoulder) and a hand (elbow)
     */
    buildWings(material) {
        const armLength = 0.45;
        const armOutline = [
            [0, 0.14], [0.25, 0.17], [armLength, 0.15],
            [armLength, -0.2], [0.35, -0.24], [0.25, -0.2], [0.15, -0.25], [0, -0.2]
        ];
        // feathers on the back edge
        const handOutline = [
            [0, 0.15], [0.2, 0.14], [0.4, 0.06], [0.55, -0.04],
            [0.5, -0.12], [0.42, -0.08], [0.38, -0.17], [0.3, -0.12],
            [0.24, -0.21], [0.16, -0.16], [0.08, -0.23], [0, -0.2]
        ];

        this.wings = [];
        for (const side of [-1, 1]) {
            const shoulder = new THREE.Group();
            shoulder.position.set(side * 0.18, 0.05, 0.05);
            shoulder.scale.x = side;        // the left wing is a mirror of the right one

            shoulder.add(this.createFlatPart(armOutline, material));

            const elbow = new THREE.Group();
            elbow.position.x = armLength;
            elbow.add(this.createFlatPart(handOutline, material));
            shoulder.add(elbow);

            this.add(shoulder);
            this.wings.push({ side, shoulder, elbow });
        }
    }

    /**
     * fan shaped tail behind the body
     */
    buildTail(material) {
        const tail = this.createFlatPart([
            [-0.08, 0.05], [0.08, 0.05], [0.14, -0.22], [0.07, -0.27],
            [0, -0.24], [-0.07, -0.27], [-0.14, -0.22]
        ], material);
        tail.position.set(0, 0.02, -0.3);
        this.add(tail);
    }

    /**
     * a few flaps and then a glide
     * @param {number} time seconds
     */
    update(time) {
        // 0 while gliding, 1 while flapping
        const flapping = THREE.MathUtils.smoothstep(Math.sin(time * this.glideSpeed), -0.2, 0.4);
        const phase = time * this.flapSpeed;
        const arm = this.dihedral + flapping * this.flapAmplitude * Math.sin(phase);
        const hand = flapping * 0.6 * this.flapAmplitude * Math.sin(phase - 0.6);

        // the left wing is mirrored, so its shoulder rotates the other way
        for (const { side, shoulder, elbow } of this.wings) {
            shoulder.rotation.z = side * arm;
            elbow.rotation.z = hand;
        }
    }
}

export { Owl };
