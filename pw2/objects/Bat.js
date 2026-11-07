import * as THREE from 'three';

// Low poly bat made with BufferGeometry, all in a single skinned mesh (25 vertices)
// body: 12, each wing: 5, tail: 3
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
        color = "#222222",
        membraneColor = "#3b2b2b",
        texturePath = null,
        bodyLength = 0.5,
        bodyWidth = 0.22,
        bodyHeight = 0.18,
        headLength = 0.2,
        earLength = 0.12,
        wingSpan = 1.8,
        wristRatio = 0.3,
        wristLift = 0.2,
        tipSweep = 0.5,
        tailLength = 0.35,
        footSpread = 0.12,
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
                THREE.MathUtils.degToRad(25),
                THREE.MathUtils.degToRad(40),
                THREE.MathUtils.degToRad(60)
            ],
            tipBendAmplitude: THREE.MathUtils.degToRad(12)
        };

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
        const w = this.bodyWidth / 2;
        const length = this.wingSpan / 2 - w;
        const wristZ = this.shoulderZ + (this.shoulderZ - this.hipZ) * 0.05;
        const elbowRatio = this.wristRatio / 2;

        this.torsoBone = new THREE.Bone();

        this.leftWingBone = new THREE.Bone();
        this.leftWingBone.position.set(-w, 0, 0);

        this.rightWingBone = new THREE.Bone();
        this.rightWingBone.position.set(w, 0, 0);

        this.leftElbowBone = new THREE.Bone();
        this.leftElbowBone.position.set(
            -length * elbowRatio,
            this.wristLift * 0.5,
            (wristZ - this.shoulderZ) * 0.5
        );

        this.rightElbowBone = new THREE.Bone();
        this.rightElbowBone.position.set(
            length * elbowRatio,
            this.wristLift * 0.5,
            (wristZ - this.shoulderZ) * 0.5
        );

        this.leftTipBone = new THREE.Bone();
        this.leftTipBone.position.set(
            -length * (this.wristRatio - elbowRatio),
            this.wristLift * 0.5,
            (wristZ - this.shoulderZ) * 0.5
        );

        this.rightTipBone = new THREE.Bone();
        this.rightTipBone.position.set(
            length * (this.wristRatio - elbowRatio),
            this.wristLift * 0.5,
            (wristZ - this.shoulderZ) * 0.5
        );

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

    update(time) {
        const { frequency, delay, amplitudes, tipBendAmplitude } = this.flapConfig;
        const sideSign = [-1, 1];
        const bones = [
            [this.leftWingBone, this.leftElbowBone, this.leftTipBone],
            [this.rightWingBone, this.rightElbowBone, this.rightTipBone]
        ];

        for (let side = 0; side < bones.length; side++) {
            for (let index = 0; index < bones[side].length; index++) {
                const phase = time * frequency + this.flapPhase - index * delay;
                const wave = Math.sin(phase) + 0.3 * Math.sin(2 * phase);
                bones[side][index].rotation.z = sideSign[side] * wave * amplitudes[index];

                if (index === 2) {
                    const flapVelocity = Math.cos(phase) + 0.6 * Math.cos(2 * phase);
                    bones[side][index].rotation.y =
                        -sideSign[side] * flapVelocity * tipBendAmplitude;
                }
            }
        }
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
     * body: prism with pointed head and rear, plus two ears (vertices 0-11)
     */
    addBody(data) {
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

        // weights: middle vertices follow the torso and a bit of both wings,
        // side vertices follow the torso and a bit of the wing on that side
        for (let i = 0; i < positions.length; i += 3) {
            const [x, y, z] = positions.slice(i, i + 3);
            const weights = x === 0 ? boneWeights(0, 0.1) : boneWeights(Math.sign(x), 0.2);
            addVertex(data, x, y, z, (x / w + 1) / 2, (z - zRear) / (zNose - zRear), weights);
        }

        const indices = data.bodyIndices;
        for (let i = 0; i < 4; i++) {
            const next = (i + 1) % 4;

            // sides
            addOutwardTriangle(indices, data.positions, i, next, 4 + i);
            addOutwardTriangle(indices, data.positions, next, 4 + next, 4 + i);

            // head and rear
            addOutwardTriangle(indices, data.positions, i, next, 8);
            addOutwardTriangle(indices, data.positions, 4 + i, 4 + next, 9);
        }

        // ears
        indices.push(0, 3, 10);
        indices.push(1, 0, 11);
    }

    /**
     * wing: shoulder, hip, wrist, trailing edge and tip, in three triangles
     * short raised arm up to the wrist, then the wing drops to the tip,
     * and the trailing edge is pulled in towards the wrist (curved bat membrane)
     * @param {number} side 1 = right, -1 = left
     */
    addWing(data, side) {
        const w = this.bodyWidth / 2;
        const length = this.wingSpan / 2 - w;
        const zS = this.shoulderZ;
        const zH = this.hipZ;
        const chord = zS - zH;

        const wristZ = zS + chord * 0.15;   // the wrist is a bit ahead of the shoulder
        const tipZ = zS - this.tipSweep * length;
        const trailZ = (zH + tipZ) / 2 + chord * 0.45;   // deep curve in the membrane

        const uv = (x, z) => [(Math.abs(x) - w) / length, (z - zH) / chord];
        const add = (x, y, z, shoulder, elbow = 0, tip = 0) =>
            addVertex(data, x, y, z, ...uv(x, z), boneWeights(side, shoulder, elbow, tip));

        // The wrist and membrane trailing edge follow the elbow joint.
        const shoulder = add(side * w, 0, zS, 0.2);
        const hip = add(side * w * this.hipRatio, 0, zH, 0.2);
        const wrist = add(side * (w + length * this.wristRatio), this.wristLift, wristZ, 0, 0.6);
        const trail = add(side * (w + length * 0.45), this.wristLift * 0.1, trailZ, 0, 0.25);
        const tip = add(side * (w + length), this.wristLift * 0.2, tipZ, 0, 0.05, 0.9);

        data.membraneIndices.push(
            shoulder, wrist, trail,
            shoulder, trail, hip,
            wrist, tip, trail
        );
    }

    /**
     * tail: triangle between the feet and the tail tip
     */
    addTail(data) {
        const footY = -this.bodyHeight * 0.3;
        const zH = this.hipZ;   // feet at the hips so the tail is attached to the body

        // the tail mostly follows the torso
        const leftFoot = addVertex(data, -this.footSpread, footY, zH, 0, 1, boneWeights(-1, 0.1));
        const rightFoot = addVertex(data, this.footSpread, footY, zH, 1, 1, boneWeights(1, 0.1));
        const tip = addVertex(data, 0, 0, zH - this.tailLength, 0.5, 0, boneWeights(0, 0.1));

        data.membraneIndices.push(leftFoot, rightFoot, tip);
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

export { Bat };
