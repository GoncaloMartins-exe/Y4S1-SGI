import * as THREE from 'three';

// Low poly bat made with BufferGeometry (23 vertices)
// body: 12, each wing: 4, tail: 3
// head points to +Z, wings along X
class Bat extends THREE.Object3D {

    /**
     * constructs the bat
     * @param {Object} options
     * @param {number} options.scale                overall scale factor
     * @param {string|number} options.color         body color
     * @param {string|number} options.membraneColor wings and tail color
     * @param {string} options.texturePath          texture for the wings and tail (optional)
     * @param {number} options.bodyLength           body length
     * @param {number} options.bodyWidth            body width
     * @param {number} options.bodyHeight           body height
     * @param {number} options.headLength           head length
     * @param {number} options.earLength            ear length
     * @param {number} options.wingSpan             distance between the wingtips
     * @param {number} options.wristRatio           wrist position along the wing (0 to 1)
     * @param {number} options.wristLift            wrist height
     * @param {number} options.tipSweep             how far back the wingtip goes
     * @param {number} options.tailLength           tail length
     * @param {number} options.footSpread           distance between the feet
     */
    constructor({
        scale = 1,
        color = "#222222",
        membraneColor = "#3b2b2b",
        texturePath = null,
        bodyLength = 0.5,
        bodyWidth = 0.22,
        bodyHeight = 0.18,
        headLength = 0.2,
        earLength = 0.12,
        wingSpan = 1.8,
        wristRatio = 0.45,
        wristLift = 0.08,
        tipSweep = 0.25,
        tailLength = 0.35,
        footSpread = 0.12
    } = {}) {
        super();

        this.color = color;
        this.membraneColor = membraneColor;
        this.bodyLength = bodyLength;
        this.bodyWidth = bodyWidth;
        this.bodyHeight = bodyHeight;
        this.headLength = headLength;
        this.earLength = earLength;
        this.wingSpan = wingSpan;
        this.wristRatio = wristRatio;
        this.wristLift = wristLift;
        this.tipSweep = tipSweep;
        this.tailLength = tailLength;
        this.footSpread = footSpread;

        this.hipRatio = 0.7;    // hips are narrower than the shoulders
        this.shoulderZ = this.bodyLength / 2;
        this.hipZ = -this.bodyLength / 2;

        // materials
        this.bodyMaterial = new THREE.MeshPhongMaterial({
            color: this.color,
            shininess: 20,
            flatShading: true,
            side: THREE.DoubleSide   // for the ears
        });

        this.membraneMaterial = new THREE.MeshPhongMaterial({
            color: this.membraneColor,
            shininess: 10,
            flatShading: true,
            side: THREE.DoubleSide
        });

        if (texturePath !== null) {
            this.membraneMaterial.map = new THREE.TextureLoader().load(texturePath);
        }

        // body
        this.body = new THREE.Mesh(this.buildBodyGeometry(), this.bodyMaterial);
        this.body.castShadow = true;
        this.add(this.body);

        // wings
        this.rightWing = this.createWing(1);
        this.leftWing = this.createWing(-1);
        this.add(this.rightWing, this.leftWing);

        // tail
        this.tail = new THREE.Object3D();
        this.tail.position.set(0, 0, this.hipZ);
        this.tailMesh = new THREE.Mesh(this.buildTailGeometry(), this.membraneMaterial);
        this.tailMesh.castShadow = true;
        this.tail.add(this.tailMesh);
        this.add(this.tail);

        this.scale.setScalar(scale);
    }

    /**
     * body: prism with pointed head and rear, plus two ears
     */
    buildBodyGeometry() {
        const w = this.bodyWidth / 2;
        const h = this.bodyHeight / 2;
        const k = this.hipRatio;
        const zS = this.shoulderZ;
        const zH = this.hipZ;
        const zNose = zS + this.headLength;
        const zRear = zH - this.bodyLength * 0.2;

        const positions = [
            0, h, zS,       w, 0, zS,       0, -h, zS,       -w, 0, zS,         // 0-3 shoulders
            0, h * k, zH,   w * k, 0, zH,   0, -h * k, zH,   -w * k, 0, zH,     // 4-7 hips
            0, h * 0.2, zNose,                                                  // 8 nose
            0, 0, zRear,                                                        // 9 rear
            -w * 0.6, h + this.earLength, zS - this.bodyLength * 0.05,          // 10 left ear
             w * 0.6, h + this.earLength, zS - this.bodyLength * 0.05           // 11 right ear
        ];

        const indices = [];
        for (let i = 0; i < 4; i++) {
            const next = (i + 1) % 4;

            // sides
            addOutwardTriangle(indices, positions, i, next, 4 + i);
            addOutwardTriangle(indices, positions, next, 4 + next, 4 + i);

            // head and rear
            addOutwardTriangle(indices, positions, i, next, 8);
            addOutwardTriangle(indices, positions, 4 + i, 4 + next, 9);
        }

        // ears
        indices.push(0, 3, 10);
        indices.push(1, 0, 11);

        const uvs = [];
        for (let i = 0; i < positions.length; i += 3) {
            uvs.push((positions[i] / w + 1) / 2, (positions[i + 2] - zRear) / (zNose - zRear));
        }

        return toGeometry(positions, uvs, indices);
    }

    /**
     * creates a wing with its pivot on the side of the body
     * @param {number} side 1 = right, -1 = left
     */
    createWing(side) {
        const pivot = new THREE.Object3D();
        pivot.position.set(side * this.bodyWidth / 2, 0, 0);

        const mesh = new THREE.Mesh(this.buildWingGeometry(side), this.membraneMaterial);
        mesh.castShadow = true;
        pivot.add(mesh);
        return pivot;
    }

    /**
     * wing: two triangles (shoulder, wrist, hip) and (wrist, tip, hip)
     * @param {number} side 1 = right, -1 = left
     */
    buildWingGeometry(side) {
        const w = this.bodyWidth / 2;
        const length = this.wingSpan / 2 - w;

        const shoulder = [0, 0, this.shoulderZ];
        const hip = [side * (w * this.hipRatio - w), 0, this.hipZ];
        const wrist = [side * length * this.wristRatio, this.wristLift, this.shoulderZ];
        const tip = [side * length, this.wristLift * 0.5, this.shoulderZ - this.tipSweep * length];

        const positions = [...shoulder, ...hip, ...wrist, ...tip];
        const uvs = [
            0, 1,
            0, 0,
            this.wristRatio, 1,
            1, 1 - this.tipSweep
        ];
        const indices = [
            0, 2, 1,
            2, 3, 1
        ];

        return toGeometry(positions, uvs, indices);
    }

    /**
     * tail: triangle between the feet and the tail tip
     */
    buildTailGeometry() {
        const footY = -this.bodyHeight * 0.3;
        const footZ = 0;   // feet at the hips so the tail is attached to the body

        const positions = [
            -this.footSpread, footY, footZ,
             this.footSpread, footY, footZ,
             0, 0, -this.tailLength
        ];
        const uvs = [0, 1, 1, 1, 0.5, 0];
        const indices = [0, 1, 2];

        return toGeometry(positions, uvs, indices);
    }
}

/**
 * adds a triangle facing outwards (away from the body axis)
 */
function addOutwardTriangle(indices, positions, a, b, c) {
    const pa = new THREE.Vector3().fromArray(positions, a * 3);
    const pb = new THREE.Vector3().fromArray(positions, b * 3);
    const pc = new THREE.Vector3().fromArray(positions, c * 3);

    const normal = new THREE.Vector3().crossVectors(
        new THREE.Vector3().subVectors(pb, pa),
        new THREE.Vector3().subVectors(pc, pa)
    );

    const center = new THREE.Vector3().add(pa).add(pb).add(pc).divideScalar(3);
    const outward = new THREE.Vector3(center.x, center.y, 0);
    if (outward.lengthSq() === 0) outward.z = center.z;

    if (normal.dot(outward) < 0) {
        indices.push(a, c, b);
    } else {
        indices.push(a, b, c);
    }
}

function toGeometry(positions, uvs, indices) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
}

export { Bat };
