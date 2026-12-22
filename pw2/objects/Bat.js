import * as THREE from 'three';

// Low poly bat made with BufferGeometry, all in a single skinned mesh
// body and head: rings of 8 vertices, wings: curved membranes stretched between the arm and three fingers
// head points to +Z, wings along X
// skeleton: torso, two wing bones, and a wrist joint on each wing
// to move the wings, rotate leftWingBone / rightWingBone around Z (the body's long axis)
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
     * @param {number} options.flapPhase            starting phase of the wingbeat
     * @param {number} options.flapSpeed            wingbeat speed in radians per second
     */
    constructor({
        scale = 1,
        color = "#54433a",
        membraneColor = "#3a2c2a",
        texturePath = null,
        bodyLength = 0.38,
        bodyWidth = 0.2,
        bodyHeight = 0.19,
        headLength = 0.17,
        earLength = 0.11,
        wingSpan = 1.8,
        wristRatio = 0.36,
        wristLift = 0.12,
        tipSweep = 0.5,
        tailLength = 0.16,
        footSpread = 0.11,
        flapPhase = 0,
        flapSpeed = 5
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
        this.flapPhase = flapPhase;
        this.flapSpeed = flapSpeed;
        this.flapConfig = {
            frequency: flapSpeed,
            delay: 0.75,
            amplitudes: [
                THREE.MathUtils.degToRad(28),
                THREE.MathUtils.degToRad(16),
                THREE.MathUtils.degToRad(26)
            ],
            foldAmplitude: THREE.MathUtils.degToRad(38),
            dihedral: THREE.MathUtils.degToRad(8)
        };

        this.shoulderZ = this.bodyLength * 0.3;
        this.hipZ = -this.bodyLength / 2;

        // materials (a bit of emissive light, so they are not black against the night sky)
        const emissiveIntensity = 0.08;
        this.bodyMaterial = new THREE.MeshPhongMaterial({
            color: this.color,
            emissive: this.color,
            emissiveIntensity,
            shininess: 5,
            side: THREE.DoubleSide   // for the ears
        });

        this.membraneMaterial = new THREE.MeshPhongMaterial({
            color: this.membraneColor,
            emissive: this.membraneColor,
            emissiveIntensity,
            shininess: 15,
            side: THREE.DoubleSide
        });

        if (texturePath !== null) {
            this.membraneMaterial.map = new THREE.TextureLoader().load(texturePath);
        }

        // one mesh for the whole bat (group 0 = body, group 1 = membranes)
        this.mesh = new THREE.SkinnedMesh(this.buildGeometry(), [this.bodyMaterial, this.membraneMaterial]);
        this.mesh.castShadow = true;
        this.add(this.mesh);

        this.buildSkeleton();

        this.scale.setScalar(scale);
    }

    /**
     * creates the articulated wing bones and binds them to the mesh
     */
    buildSkeleton() {
        const { shoulder, elbow, wrist } = this.wingPoints(1);
        const joint = (side, point, parent = new THREE.Vector3()) => {
            const bone = new THREE.Bone();
            bone.position.subVectors(point, parent);
            bone.position.x *= side;
            return bone;
        };

        this.torsoBone = new THREE.Bone();
        this.leftWingBone = joint(-1, shoulder);
        this.rightWingBone = joint(1, shoulder);
        this.leftElbowBone = joint(-1, elbow, shoulder);
        this.rightElbowBone = joint(1, elbow, shoulder);
        this.leftTipBone = joint(-1, wrist, elbow);
        this.rightTipBone = joint(1, wrist, elbow);

        this.leftWingBone.add(this.leftElbowBone);
        this.leftElbowBone.add(this.leftTipBone);
        this.rightWingBone.add(this.rightElbowBone);
        this.rightElbowBone.add(this.rightTipBone);
        this.torsoBone.add(this.leftWingBone, this.rightWingBone);
        this.mesh.add(this.torsoBone);

        // bone matrices must be up to date before the skeleton saves the bind pose
        this.mesh.updateMatrixWorld(true);

        // order matters: it is the bone index used in skinIndex
        this.skeleton = new THREE.Skeleton([
            this.torsoBone,
            this.leftWingBone,
            this.rightWingBone,
            this.leftElbowBone,
            this.rightElbowBone,
            this.leftTipBone,
            this.rightTipBone
        ]);
        this.mesh.bind(this.skeleton);
    }

    /**
     * wingbeat: the wings go down open, and the hands fold back while they go up
     */
    update(time) {
        const { frequency, delay, amplitudes, foldAmplitude, dihedral } = this.flapConfig;
        const wings = [
            [-1, this.leftWingBone, this.leftElbowBone, this.leftTipBone],
            [1, this.rightWingBone, this.rightElbowBone, this.rightTipBone]
        ];
        const phase = time * frequency + this.flapPhase;
        const fold = (0.5 + 0.5 * Math.cos(phase - delay)) ** 2 * foldAmplitude;

        for (const [side, ...bones] of wings) {
            bones.forEach((bone, index) => {
                bone.rotation.z = side * Math.sin(phase - index * delay) * amplitudes[index];
            });
            const [shoulder, elbow, tip] = bones;
            shoulder.rotation.z += side * dihedral;
            elbow.rotation.y = -side * fold * 0.5;
            tip.rotation.y = side * fold;
        }
        this.mesh.position.y = -Math.sin(phase) * this.bodyHeight * 0.25;
    }

    /**
     * builds the whole bat: body, both wings and tail
     */
    buildGeometry() {
        const data = { positions: [], uvs: [], skinIndices: [], skinWeights: [], bodyIndices: [], membraneIndices: [] };

        this.addBody(data);
        this.addWing(data, 1);
        this.addWing(data, -1);
        this.addTail(data);

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3));
        geometry.setAttribute('uv', new THREE.Float32BufferAttribute(data.uvs, 2));
        geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(data.skinIndices, 4));
        geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(data.skinWeights, 4));
        geometry.setIndex([...data.bodyIndices, ...data.membraneIndices]);

        // body triangles use the body material, the rest uses the membrane material
        geometry.addGroup(0, data.bodyIndices.length, 0);
        geometry.addGroup(data.bodyIndices.length, data.membraneIndices.length, 1);

        geometry.computeVertexNormals();
        return geometry;
    }

    /**
     * body, neck, head and snout: rings of 8 vertices along Z, closed by the rump and the nose, plus two ears
     */
    addBody(data) {
        const w = this.bodyWidth / 2;
        const h = this.bodyHeight / 2;
        const length = this.bodyLength;
        const zH = this.hipZ;
        const zS = this.shoulderZ;
        const zHead = this.hipZ + length;
        const head = this.headLength;
        const sides = 8;

        // [z, width, height, y]
        const rings = [
            [zH, w * 0.4, h * 0.4, 0],
            [zH + length * 0.2, w * 0.75, h * 0.75, 0],
            [zH + length * 0.5, w * 0.95, h * 0.98, h * 0.02],
            [zS, w, h, h * 0.1],
            [zHead - length * 0.04, w * 0.7, h * 0.72, h * 0.25],
            [zHead + head * 0.25, w * 0.78, h * 0.82, h * 0.35],
            [zHead + head * 0.55, w * 0.6, h * 0.62, h * 0.28],
            [zHead + head * 0.85, w * 0.3, h * 0.3, h * 0.12]
        ];
        const zRear = zH - length * 0.06;
        const zNose = zHead + head;
        const add = (x, y, z) => addVertex(data, x, y, z, (x / w + 1) / 2, (z - zRear) / (zNose - zRear),
            Math.abs(x) < 1e-6 ? boneWeights(0, 0.05) : boneWeights(Math.sign(x), 0.1));

        const loops = rings.map(([z, width, height, y]) => Array.from({ length: sides }, (_, i) => {
            const angle = i / sides * Math.PI * 2;
            return add(Math.cos(angle) * width, y + Math.sin(angle) * height, z);
        }));
        const rump = add(0, 0, zRear);
        const nose = add(0, h * 0.1, zNose);

        const indices = data.bodyIndices;
        const snout = loops[loops.length - 1];
        for (let i = 0; i < sides; i++) {
            const next = (i + 1) % sides;
            indices.push(loops[0][next], loops[0][i], rump);
            for (let r = 0; r < loops.length - 1; r++) {
                indices.push(loops[r][i], loops[r][next], loops[r + 1][i]);
                indices.push(loops[r][next], loops[r + 1][next], loops[r + 1][i]);
            }
            indices.push(snout[i], snout[next], nose);
        }

        // ears: round leaves, hollow in front
        const earZ = zHead + head * 0.28;
        const earY = h * 0.85;
        const ear = this.earLength;
        for (const side of [-1, 1]) {
            const leaf = (across, up, forward) =>
                add(side * (w * 0.5 + across * w * 0.36 + up * ear * 0.35), earY + up * ear, earZ + forward * head * 0.2);
            const outline = [leaf(-0.8, 0, 0), leaf(-1, 0.45, 0), leaf(-0.45, 0.85, 0), leaf(0, 1, 0),
                leaf(0.5, 0.8, 0), leaf(1, 0.4, 0), leaf(0.9, -0.25, 0)];
            const center = leaf(0, 0.3, -1);
            for (let i = 0; i < outline.length - 1; i++) indices.push(center, outline[i], outline[i + 1]);
        }
    }

    /**
     * joints and fingertips of a wing
     * @param {number} side 1 = right, -1 = left
     */
    wingPoints(side) {
        const w = this.bodyWidth / 2;
        const h = this.bodyHeight;
        const length = this.wingSpan / 2 - w;
        const chord = length * 0.55;
        const zS = this.shoulderZ;
        const r = this.wristRatio;
        const lift = this.wristLift;
        const point = (along, y, z) => new THREE.Vector3(side * (w * 0.75 + length * along), y, z);

        return {
            shoulder: point(0, h * 0.2, zS),
            elbow: point(r * 0.55, h * 0.2 + lift * 0.4, zS - chord * 0.3),
            wrist: point(r, h * 0.2 + lift, zS + chord * 0.2),
            thumb: point(r + 0.02, h * 0.2 + lift * 1.2, zS + chord * 0.36),
            wingtip: point(1, lift * 0.4, zS - this.tipSweep * length * 0.7),
            ringTip: point(r + (1 - r) * 0.58, lift * 0.1, zS - chord * 1.02),
            littleTip: point(r + (1 - r) * 0.1, 0, zS - chord * 1.15),
            hip: new THREE.Vector3(side * w * 0.5, 0, this.hipZ + this.bodyLength * 0.12),
            foot: new THREE.Vector3(side * this.footSpread, -h * 0.15, this.hipZ - this.tailLength * 0.45)
        };
    }

    /**
     * wing: grid of columns that go from the arm to the trailing edge, one column on each finger
     * and three more between two fingers, pulled in to make the curved edge
     * @param {number} side 1 = right, -1 = left
     */
    addWing(data, side) {
        const points = this.wingPoints(side);
        const { shoulder, elbow, wrist, thumb, wingtip, ringTip, littleTip, hip, foot } = points;
        const length = this.wingSpan / 2 - this.bodyWidth / 2;
        const rows = [0, 0.35, 0.7, 1];
        const between = 4;

        // weights: how much each point follows the shoulder, elbow and tip bones
        const hand = [0, 0.15, 0.85];
        const fingers = [
            { root: wrist, tip: wingtip, rootWeights: hand, tipWeights: [0, 0, 1], bow: 0.07 },
            { root: wrist, tip: ringTip, rootWeights: hand, tipWeights: [0, 0.1, 0.9], bow: 0.05 },
            { root: wrist, tip: littleTip, rootWeights: hand, tipWeights: [0.05, 0.4, 0.55], bow: 0.03 },
            { root: hip, tip: foot, rootWeights: [0.1, 0, 0], tipWeights: [0.05, 0, 0], bow: 0 }
        ];
        // the last membrane goes along the arm, from the wrist to the hip
        const arm = [[wrist, [0, 0.9, 0.1]], [elbow, [0.9, 0.1, 0]], [shoulder, [0.4, 0, 0]]];
        const scallops = [0.16, 0.2, 0.3];

        const fingerPoint = ({ root, tip, bow }, v) => {
            const position = new THREE.Vector3().lerpVectors(root, tip, v);
            const outwards = new THREE.Vector3(side * (root.z - tip.z), 0, side * (tip.x - root.x)).normalize();
            return position.addScaledVector(outwards, bow * length * 4 * v * (1 - v));
        };
        const mix = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);
        const uv = ({ x, z }) => [Math.abs(x) / (length + this.bodyWidth), (z - this.hipZ) / length];
        const addPoint = (position, weights) =>
            addVertex(data, position.x, position.y, position.z, ...uv(position), boneWeights(side, ...weights));

        const columns = [];
        for (let f = 0; f < fingers.length; f++) {
            const a = fingers[f];
            columns.push(rows.map((v) => addPoint(fingerPoint(a, v), mix(a.rootWeights, a.tipWeights, v))));
            if (f === fingers.length - 1) break;

            const b = fingers[f + 1];
            for (let c = 1; c < between; c++) {
                const t = c / between;
                const curve = 4 * t * (1 - t);
                const armJoint = f === 2 ? arm[c - 1] : null;
                columns.push(rows.map((v) => {
                    const position = fingerPoint(a, v).lerp(fingerPoint(b, v), t);
                    const root = armJoint ? armJoint[0] : fingerPoint(a, 0);
                    if (armJoint) position.lerp(root, 1 - v);
                    position.lerp(root, scallops[f] * curve * v);
                    position.y += Math.sin(v * Math.PI * 0.8) * curve * length * 0.035;

                    const rootWeights = armJoint ? armJoint[1] : mix(a.rootWeights, b.rootWeights, t);
                    return addPoint(position, mix(rootWeights, mix(a.tipWeights, b.tipWeights, t), v));
                }));
            }
        }

        const membrane = data.membraneIndices;
        const quad = (a, b, c, d) => {
            if (side > 0) membrane.push(a, b, d, b, c, d);
            else membrane.push(a, d, b, b, d, c);
        };
        for (let c = 0; c < columns.length - 1; c++) {
            for (let r = 0; r < rows.length - 1; r++) {
                quad(columns[c][r], columns[c][r + 1], columns[c + 1][r + 1], columns[c + 1][r]);
            }
        }

        // membrane in front of the arm
        const front = new THREE.Vector3().lerpVectors(shoulder, wrist, 0.5).lerp(elbow, 0.15);
        const [s, e, w, m] = [[shoulder, [0.4, 0, 0]], [elbow, [0.9, 0.1, 0]], [wrist, [0, 0.9, 0.1]], [front, [0.5, 0.4, 0]]]
            .map(([position, weights]) => addPoint(position, weights));
        if (side > 0) membrane.push(s, m, e, m, w, e);
        else membrane.push(s, e, m, m, e, w);

        const thickness = length * 0.016;
        const bone = (path, weights, size) => this.addWingBone(data, side, path, weights, thickness * size);
        bone([shoulder, elbow], [[0.4, 0, 0], [0.9, 0.1, 0]], 1.8);
        bone([elbow, wrist], [[0.9, 0.1, 0], [0, 0.9, 0.1]], 1.5);
        bone([wrist, thumb], [hand, hand], 1);
        for (const finger of fingers.slice(0, 3)) {
            bone(rows.map((v) => fingerPoint(finger, v)), rows.map((v) => mix(finger.rootWeights, finger.tipWeights, v)), 1);
        }
    }

    /**
     * bone of the arm or of a finger: tube with 3 sides along the path, thinner at the end
     */
    addWingBone(data, side, path, weights, thickness) {
        const rings = path.map((point, i) => {
            const direction = new THREE.Vector3().subVectors(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)]);
            const across = new THREE.Vector3(direction.z, 0, -direction.x).normalize();
            const radius = thickness * (1 - 0.7 * i / (path.length - 1));
            return [[-1, -0.5], [1, -0.5], [0, 1]].map(([a, up]) => addVertex(data,
                point.x + across.x * a * radius, point.y + up * radius, point.z + across.z * a * radius,
                0, 0, boneWeights(side, ...weights[i])));
        });
        for (let r = 0; r < rings.length - 1; r++) {
            for (let i = 0; i < 3; i++) {
                const next = (i + 1) % 3;
                data.bodyIndices.push(rings[r][i], rings[r][next], rings[r + 1][i]);
                data.bodyIndices.push(rings[r][next], rings[r + 1][next], rings[r + 1][i]);
            }
        }
    }

    /**
     * tail: membrane between the legs and the tail tip, curved in on both sides
     */
    addTail(data) {
        const { hip, foot } = this.wingPoints(1);
        const zTip = this.hipZ - this.tailLength;
        const add = (x, y, z) => addVertex(data, x, y, z, (x / this.footSpread + 1) / 2, (z - zTip) / this.tailLength,
            boneWeights(Math.sign(x), 0.05));

        const center = add(0, 0, hip.z);
        const tip = add(0, 0, zTip);
        for (const side of [-1, 1]) {
            const hipVertex = add(side * hip.x, hip.y, hip.z);
            const footVertex = add(side * foot.x, foot.y, foot.z);
            const edge = add(side * foot.x * 0.45, foot.y * 0.5, (foot.z + zTip) / 2 + this.tailLength * 0.1);
            const fan = [hipVertex, footVertex, edge, tip];
            for (let i = 0; i < fan.length - 1; i++) {
                if (side > 0) data.membraneIndices.push(center, fan[i], fan[i + 1]);
                else data.membraneIndices.push(center, fan[i + 1], fan[i]);
            }
        }
    }
}

/**
 * adds a vertex and returns its index
 * @param {{indices: number[], values: number[]}} weights skinning indices and weights
 */
function addVertex(data, x, y, z, u, v, weights) {
    data.positions.push(x, y, z);
    data.uvs.push(u, v);
    data.skinIndices.push(...weights.indices);
    data.skinWeights.push(...weights.values);
    return data.positions.length / 3 - 1;
}

/**
 * skin weights for the torso, matching wing, and optional wrist bone
 * @param {number} side 0 = middle of the body, 1 = right, -1 = left
 * @param {number} shoulder how much the vertex follows the shoulder bone
 * @param {number} elbow how much the vertex follows the elbow bone
 * @param {number} tip how much the vertex follows the tip bone
 */
function boneWeights(side, shoulder, elbow = 0, tip = 0) {
    if (side === 0) {
        return {
            indices: [0, 1, 2, 0],
            values: [1 - 2 * shoulder, shoulder, shoulder, 0]
        };
    }

    if (side > 0) {
        return {
            indices: [0, 2, 4, 6],
            values: [1 - shoulder - elbow - tip, shoulder, elbow, tip]
        };
    }

    return {
        indices: [0, 1, 3, 5],
        values: [1 - shoulder - elbow - tip, shoulder, elbow, tip]
    };
}

export { Bat };
