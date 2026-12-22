import * as THREE from 'three';

// Owl (predator of the bats): body and head with a feather texture, a facial disc with big eyes,
// wings and tail made of separate feathers with dark bars
// head points to +Z, wings along X
// the wings flap a few times and then glide; on the way up the hand folds back and the primaries close,
// the body goes up and down with the wingbeat but the head stays still and looks around
class Owl extends THREE.Object3D {

    /**
     * @param {Object} options
     * @param {number} options.scale            overall scale factor
     * @param {string|number} options.color     body and head color (the back, the chest is lighter)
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

        // back and chest colors, given to the vertices (the textures only have the light and dark of the feathers)
        this.backColor = new THREE.Color(color);
        this.chestColor = new THREE.Color(color).lerp(new THREE.Color(faceColor), 0.65);

        const textures = getOwlTextures();
        const bodyMaterial = new THREE.MeshStandardMaterial({ map: textures.body, vertexColors: true, roughness: 0.95 });
        const covertMaterial = new THREE.MeshStandardMaterial({
            color: wingColor, map: textures.covert, roughness: 0.95, side: THREE.DoubleSide
        });
        const featherMaterial = new THREE.MeshStandardMaterial({
            color: wingColor, map: textures.feather, roughness: 0.9, side: THREE.DoubleSide
        });
        const faceMaterial = new THREE.MeshStandardMaterial({ color: faceColor, map: textures.face, roughness: 0.95 });
        const browMaterial = new THREE.MeshStandardMaterial({ color: new THREE.Color(faceColor).multiplyScalar(1.15), roughness: 0.95 });
        const rimMaterial = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.45), roughness: 0.95 });
        // the eyes shine a bit in the dark (like the eyeshine of the animals at night)
        const eyeMaterial = new THREE.MeshStandardMaterial({
            color: eyeColor, emissive: eyeColor, emissiveIntensity: 0.6, roughness: 0.15
        });
        const darkMaterial = new THREE.MeshStandardMaterial({ color: "#0b0906", roughness: 0.2 });
        const shineMaterial = new THREE.MeshBasicMaterial({ color: "#ffffff" });
        const beakMaterial = new THREE.MeshStandardMaterial({ color: "#4a4034", roughness: 0.5 });
        const clawMaterial = new THREE.MeshStandardMaterial({ color: "#26221d", roughness: 0.4 });

        // everything is inside the model, so the wingbeat can move the body without changing the
        // position of the owl (given by the keyframe animation)
        this.model = new THREE.Group();
        this.add(this.model);

        this.buildBody(bodyMaterial, clawMaterial);
        this.buildHead({ bodyMaterial, faceMaterial, browMaterial, rimMaterial, eyeMaterial, darkMaterial, shineMaterial, beakMaterial, featherMaterial });
        this.buildWings(covertMaterial, featherMaterial);
        this.buildTail(featherMaterial);

        this.traverse((object) => {
            if (object.isMesh) object.castShadow = true;
        });
        this.scale.setScalar(scale);
    }

    /**
     * colors of the vertices: dark on the back and light on the chest and belly
     * @param {THREE.BufferGeometry} geometry
     */
    paintFeathers(geometry) {
        geometry.computeVertexNormals();
        const normals = geometry.attributes.normal;
        const colors = new Float32Array(normals.count * 3);
        const color = new THREE.Color();
        for (let i = 0; i < normals.count; i++) {
            // 0 facing up (back), 1 facing down or to the front (chest)
            const chest = THREE.MathUtils.smoothstep(-normals.getY(i) + normals.getZ(i) * 0.4, -0.3, 0.6);
            color.copy(this.backColor).lerp(this.chestColor, chest);
            color.toArray(colors, i * 3);
        }
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    }

    /**
     * body (wide chest and narrow at the tail) and the legs tucked under the tail
     */
    buildBody(bodyMaterial, clawMaterial) {
        // profile from the tail (bottom) to the neck (top), turned around the axis
        const profile = [
            [0.001, -0.4], [0.05, -0.36], [0.11, -0.27], [0.16, -0.14], [0.195, -0.01],
            [0.2, 0.1], [0.18, 0.2], [0.13, 0.28], [0.05, 0.32], [0.001, 0.33]
        ].map(([radius, y]) => new THREE.Vector2(radius, y));
        const geometry = new THREE.LatheGeometry(profile, 24);
        // the axis of the lathe (Y) becomes the length of the body (+Z to the front)
        geometry.rotateX(Math.PI / 2);
        geometry.scale(1, 0.82, 1);
        this.paintFeathers(geometry);

        const body = new THREE.Mesh(geometry, bodyMaterial);
        body.position.z = 0.04;
        this.model.add(body);

        // feathered legs with three talons, pointing back under the tail
        const legGeometry = new THREE.CapsuleGeometry(0.032, 0.07, 4, 8);
        legGeometry.rotateX(Math.PI / 2);
        this.paintFeathers(legGeometry);
        const clawGeometry = new THREE.ConeGeometry(0.008, 0.045, 5);
        clawGeometry.rotateX(-Math.PI / 2);
        for (const side of [-1, 1]) {
            const leg = new THREE.Mesh(legGeometry, bodyMaterial);
            leg.position.set(side * 0.07, -0.14, -0.2);
            leg.rotation.x = 0.25;
            this.model.add(leg);
            for (let i = -1; i <= 1; i++) {
                const claw = new THREE.Mesh(clawGeometry, clawMaterial);
                claw.position.set(i * 0.016, -0.01, -0.075);
                claw.rotation.set(0.5, i * 0.35, 0);
                leg.add(claw);
            }
        }
    }

    /**
     * head with the facial disc, eyes, brows, beak and ear tufts on its surface
     */
    buildHead(materials) {
        const radius = 0.2;
        const head = new THREE.Group();
        this.headBase = new THREE.Vector3(0, 0.11, 0.38);
        head.position.copy(this.headBase);
        this.model.add(head);
        this.head = head;

        // a bit wider than tall, like the round head of the owls
        const skull = new THREE.SphereGeometry(radius, 32, 20);
        skull.scale(1.1, 0.95, 0.92);
        this.paintFeathers(skull);
        head.add(new THREE.Mesh(skull, materials.bodyMaterial));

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

        // facial disc: part of a slightly bigger sphere, flatter and wider than the head
        // (the border is darker in its texture)
        const disc = new THREE.Mesh(
            new THREE.SphereGeometry(radius * 1.02, 32, 10, 0, Math.PI * 2, 0, 0.95),
            materials.faceMaterial
        );
        disc.scale.set(1.12, 0.9, 0.85);
        addOnSurface(disc, new THREE.Vector3(0, 0.05, 1), 0, up);

        // eyes: iris, pupil and a small reflection, inside a dark ring
        const irisGeometry = new THREE.SphereGeometry(0.05, 20, 12);
        const pupilGeometry = new THREE.CircleGeometry(0.027, 20);
        const ringGeometry = new THREE.TorusGeometry(0.056, 0.011, 6, 24);
        const shineGeometry = new THREE.SphereGeometry(0.008, 8, 6);
        const browGeometry = new THREE.SphereGeometry(0.07, 12, 8);
        browGeometry.scale(1, 0.22, 0.35);
        for (const side of [-1, 1]) {
            const dir = new THREE.Vector3(side * 0.36, 0.16, 0.92);
            const iris = addOnSurface(new THREE.Mesh(irisGeometry, materials.eyeMaterial), dir.clone(), radius * 0.9);
            iris.scale.z = 0.4;
            addOnSurface(new THREE.Mesh(ringGeometry, materials.rimMaterial), dir.clone(), radius * 0.91);
            addOnSurface(new THREE.Mesh(pupilGeometry, materials.darkMaterial), dir.clone(), radius * 0.9 + 0.021);
            addOnSurface(new THREE.Mesh(shineGeometry, materials.shineMaterial),
                dir.clone().add(new THREE.Vector3(-side * 0.04, 0.07, 0)), radius * 0.9 + 0.022);

            // light brows above the eyes, in a v towards the beak
            const brow = addOnSurface(new THREE.Mesh(browGeometry, materials.browMaterial),
                new THREE.Vector3(side * 0.2, 0.44, 0.88), radius * 0.93);
            brow.rotateZ(side * 0.25);

            // ear tufts: three small feathers pointing up and out
            for (let i = 0; i < 3; i++) {
                const tuft = new THREE.Group();
                tuft.position.set(side * radius * (0.45 + i * 0.07), radius * 0.78, radius * (0.25 - i * 0.12));
                // mirrored for the left side, so the angles change sign too
                tuft.scale.x = side;
                tuft.rotation.set(0, side * 0.4, side * (1.25 - i * 0.12));
                tuft.add(new THREE.Mesh(featherGeometry(0.11 - i * 0.015, 0.035, 4, 0.1), materials.featherMaterial));
                head.add(tuft);
            }
        }

        // hooked beak between the eyes, the tip bends down
        const beakGeometry = new THREE.ConeGeometry(0.022, 0.075, 8, 4);
        beakGeometry.rotateX(Math.PI / 2);
        const position = beakGeometry.attributes.position;
        for (let i = 0; i < position.count; i++) {
            const along = position.getZ(i) + 0.0375;
            position.setY(i, position.getY(i) - along * along * 5);
        }
        beakGeometry.computeVertexNormals();
        const beak = new THREE.Mesh(beakGeometry, materials.beakMaterial);
        beak.position.set(0, -radius * 0.17, radius * 0.95);
        beak.rotation.x = 0.35;
        head.add(beak);
    }

    /**
     * two wings: the arm (shoulder) with the coverts and the secondaries, and the hand (wrist)
     * with the primaries, that open like fingers at the tip
     */
    buildWings(covertMaterial, featherMaterial) {
        const armLength = 0.42;
        // coverts: the small feathers on top of the wing, they cover the base of the long ones
        const armOutline = [
            [0, 0.13], [0.15, 0.17], [0.3, 0.16], [armLength, 0.13],
            [armLength, -0.05], [0.3, -0.07], [0.15, -0.06], [0, -0.09]
        ];
        const handOutline = [
            [0, 0.13], [0.12, 0.11], [0.22, 0.07], [0.28, 0.0],
            [0.2, -0.05], [0.1, -0.06], [0, -0.05]
        ];

        this.wings = [];
        for (const side of [-1, 1]) {
            const shoulder = new THREE.Group();
            shoulder.position.set(side * 0.15, 0.07, 0.1);
            shoulder.scale.x = side;        // the left wing is a mirror of the right one

            shoulder.add(flatPart(armOutline, covertMaterial, 0.004));
            // secondaries along the back edge of the arm, pointing back
            for (let i = 0; i < 9; i++) {
                const feather = new THREE.Mesh(featherGeometry(0.25 + (i % 2) * 0.015, 0.075), featherMaterial);
                feather.position.set(0.03 + i * 0.047, -0.002 * i, 0.0);
                feather.rotation.y = Math.PI / 2 - 0.08 - i * 0.025;
                shoulder.add(feather);
            }

            const wrist = new THREE.Group();
            wrist.position.set(armLength, 0, 0.04);
            wrist.add(flatPart(handOutline, covertMaterial, 0.004));
            // primaries: from the outer one (to the side) to the inner one (back)
            const primaries = [];
            const lengths = [0.37, 0.42, 0.44, 0.42, 0.38, 0.34, 0.3];
            lengths.forEach((length, i) => {
                const feather = new THREE.Mesh(featherGeometry(length, 0.07, 7, 0.12, 0.05), featherMaterial);
                feather.position.set(0.2 - i * 0.03, -0.002 * i, 0.06 - i * 0.012);
                const angle = -0.05 + i * 0.2;
                feather.rotation.y = angle;
                wrist.add(feather);
                primaries.push({ feather, angle });
            });
            shoulder.add(wrist);

            this.model.add(shoulder);
            this.wings.push({ side, shoulder, wrist, primaries });
        }
    }

    /**
     * tail: a fan of feathers behind the body
     */
    buildTail(featherMaterial) {
        this.tail = new THREE.Group();
        this.tail.position.set(0, 0.01, -0.3);
        this.tailFeathers = [];
        for (let i = -3; i <= 3; i++) {
            const feather = new THREE.Mesh(featherGeometry(0.24 - Math.abs(i) * 0.012, 0.08, 5, 0.08), featherMaterial);
            feather.position.y = -0.002 * Math.abs(i);
            this.tail.add(feather);
            this.tailFeathers.push({ feather, offset: i });
        }
        this.model.add(this.tail);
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
        // 1 while the wings go up: the hand folds back and the primaries close
        const fold = flapping * Math.max(0, Math.cos(phase));

        // the left wing is mirrored, so its shoulder rotates the other way
        for (const { side, shoulder, wrist, primaries } of this.wings) {
            shoulder.rotation.z = side * arm;
            // the front of the wing turns down on the downstroke (more lift)
            shoulder.rotation.x = flapping * 0.12 * Math.cos(phase);
            wrist.rotation.z = hand;
            wrist.rotation.y = fold * 0.45;
            const spread = 1 - 0.5 * fold;
            for (const { feather, angle } of primaries) feather.rotation.y = angle * spread;
        }

        // the body goes down when the wings go up
        this.model.position.y = -0.025 * flapping * Math.sin(phase);
        this.model.rotation.x = 0.04 * flapping * Math.cos(phase);

        // the head stays still while the body moves, and from time to time it looks around
        this.head.position.y = this.headBase.y - this.model.position.y * 0.9;
        this.head.rotation.y = 0.6 * Math.sin(time * 0.31) * Math.max(0, Math.sin(time * 0.17));
        this.head.rotation.x = -this.model.rotation.x + 0.08 * Math.sin(time * 0.23);

        // the tail opens while gliding and moves a bit with the wingbeat
        const tailSpread = 0.75 + 0.35 * (1 - flapping);
        for (const { feather, offset } of this.tailFeathers) feather.rotation.y = Math.PI / 2 + offset * 0.13 * tailSpread;
        this.tail.rotation.x = -0.06 * flapping * Math.sin(phase - 0.8);
    }
}

/**
 * one feather in the XZ plane, from the base (x = 0) to the round tip (x = length), width along Z
 * the shaft is a bit higher than the vanes and the tip bends down; uvs: u across, v from the base to the tip
 * @param {number} length
 * @param {number} width
 * @param {number} segments segments along the length
 * @param {number} ridge    height of the shaft, relative to the width
 * @param {number} bend     how much the tip goes down, relative to the length
 */
function featherGeometry(length, width, segments = 6, ridge = 0.12, bend = 0.03) {
    const positions = [];
    const uvs = [];
    const indices = [];
    for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        // narrow at the base, wider towards the tip, and round at the end
        const tip = t < 0.75 ? 1 : Math.sqrt(1 - ((t - 0.75) / 0.25) ** 2);
        const half = width / 2 * (0.5 + 0.5 * Math.sin(Math.PI / 2 * Math.min(t * 2, 1))) * tip;
        const x = t * length;
        const y = -bend * length * t * t;
        positions.push(x, y, half, x, y + ridge * width * tip, 0, x, y, -half);
        uvs.push(0, t, 0.5, t, 1, t);
        if (i > 0) {
            const a = (i - 1) * 3;
            const b = i * 3;
            indices.push(a, b, a + 1, a + 1, b, b + 1, a + 1, b + 1, a + 2, a + 2, b + 1, b + 2);
        }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
}

/**
 * flat part of the wing in the XZ plane (x out from the shoulder, +z to the front), a bit above the feathers
 * @param {number[][]} outline [x, forward] points
 * @param {THREE.Material} material
 * @param {number} height
 */
function flatPart(outline, material, height) {
    const shape = new THREE.Shape(outline.map(([x, forward]) => new THREE.Vector2(x, forward)));
    const geometry = new THREE.ShapeGeometry(shape);
    geometry.rotateX(Math.PI / 2);      // shape +Y becomes +Z (front)
    geometry.translate(0, height, 0);
    return new THREE.Mesh(geometry, material);
}

let owlTextures = null;

/**
 * textures of the owl, in shades of gray (the color comes from the material or the vertices),
 * made once and shared by all the owls
 *   body     small round feathers in rows, with a dark streak in the middle
 *   covert   the same feathers, bigger (uvs of the wing shapes are in world units)
 *   feather  long feather: light shaft and dark bars across
 *   face     feathers going out from the eyes, darker at the border of the disc
 */
function getOwlTextures() {
    if (owlTextures) return owlTextures;

    const canvasTexture = (width, height, draw, repeat = [1, 1]) => {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        draw(canvas.getContext('2d'), width, height);
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        texture.repeat.set(...repeat);
        return texture;
    };

    const drawScales = (context, width, height) => {
        context.fillStyle = '#d0d0d0';
        context.fillRect(0, 0, width, height);
        // rows of feathers, each one a bit moved and with its own shade, so it does not look like a grid
        const size = width / 6;
        for (let row = 0; row < 8; row++) {
            for (let column = -1; column < 7; column++) {
                const x = (column + (row % 2) * 0.5 + (Math.random() - 0.5) * 0.25) * size;
                const y = (row + (Math.random() - 0.5) * 0.2) * size * 0.8;
                const shade = 180 + Math.random() * 60;
                context.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
                context.beginPath();
                context.ellipse(x, y, size * 0.48, size * 0.42, 0, 0, Math.PI * 2);
                context.fill();
                // dark streak along the feather and a soft light border at its end
                context.fillStyle = 'rgba(40, 30, 20, 0.3)';
                context.beginPath();
                context.ellipse(x, y - size * 0.05, size * 0.06, size * 0.25, 0, 0, Math.PI * 2);
                context.fill();
                context.strokeStyle = 'rgba(255, 255, 255, 0.25)';
                context.lineWidth = size * 0.07;
                context.beginPath();
                context.arc(x, y, size * 0.4, 0.2 * Math.PI, 0.8 * Math.PI);
                context.stroke();
            }
        }
    };

    owlTextures = {
        body: canvasTexture(256, 256, drawScales, [4, 2]),
        covert: canvasTexture(256, 256, drawScales, [4, 4]),
        feather: canvasTexture(64, 256, (context, width, height) => {
            context.fillStyle = '#e4e4e4';
            context.fillRect(0, 0, width, height);
            // dark bars across the feather (v goes up the canvas, the tip is at the top)
            for (let i = 0; i < 6; i++) {
                const y = height * (0.08 + i * 0.15);
                context.fillStyle = 'rgba(35, 25, 15, 0.55)';
                context.beginPath();
                context.moveTo(0, y);
                context.quadraticCurveTo(width / 2, y - height * 0.03, width, y);
                context.lineTo(width, y + height * 0.06);
                context.quadraticCurveTo(width / 2, y + height * 0.03, 0, y + height * 0.06);
                context.fill();
            }
            // light shaft in the middle and darker edges
            context.fillStyle = 'rgba(255, 255, 255, 0.6)';
            context.fillRect(width / 2 - 2, 0, 4, height);
            const edges = context.createLinearGradient(0, 0, width, 0);
            edges.addColorStop(0, 'rgba(0, 0, 0, 0.3)');
            edges.addColorStop(0.2, 'rgba(0, 0, 0, 0)');
            edges.addColorStop(0.8, 'rgba(0, 0, 0, 0)');
            edges.addColorStop(1, 'rgba(0, 0, 0, 0.3)');
            context.fillStyle = edges;
            context.fillRect(0, 0, width, height);
        }),
        face: canvasTexture(128, 128, (context, width, height) => {
            context.fillStyle = '#e8e8e8';
            context.fillRect(0, 0, width, height);
            // u goes around the disc, so the vertical lines are feathers going out from the middle
            for (let x = 0; x < width; x += 3) {
                context.fillStyle = `rgba(60, 45, 30, ${0.1 + Math.random() * 0.25})`;
                context.fillRect(x, height * 0.15, 1.5, height * 0.85);
            }
            // the border of the disc is at the bottom of the canvas
            const border = context.createLinearGradient(0, 0, 0, height);
            border.addColorStop(0.6, 'rgba(40, 25, 10, 0)');
            border.addColorStop(1, 'rgba(40, 25, 10, 0.7)');
            context.fillStyle = border;
            context.fillRect(0, 0, width, height);
        })
    };
    return owlTextures;
}

export { Owl };
