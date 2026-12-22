import * as THREE from 'three';

// height above the terrain (so they do not fight with the ground): the bank is below the water
const WATER_OFFSET = 0.06;
const BANK_OFFSET = 0.03;
// one copy of the video for each STREAM_WIDTH units
const STREAM_WIDTH = 2.0;
// width of the bank (wet ground around the water), relative to the water
const BANK_SCALE = 1.8;
// size covered by the edge mask from the border of the puddle to its middle, doubled
const EDGE_WIDTH = 4;
// segments of the terrain mesh (8 chunks of 32 segments, see Terrain)
const TERRAIN_SEGMENTS = 8 * 32;

/**
 * texture with the video of running water (512x512, loop)
 * the same texture is used by the stream and the puddle
 *
 * the browsers only start a video by themselves if it has no sound, so it is muted
 * @param {string} path
 * @returns {THREE.VideoTexture}
 */
function createWaterVideoTexture(path = 'assets/water.mp4') {
    const video = document.createElement('video');
    video.src = path;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.autoplay = true;
    video.play().catch(() => {
        // blocked by the browser: it starts on the first click
        window.addEventListener('pointerdown', () => video.play(), { once: true });
    });

    const texture = new THREE.VideoTexture(video);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    return texture;
}

/**
 * material of the water: the video as color and a bit as emissive, so it is seen at night
 * the edges are transparent and irregular (alphaMap in the second uv set, uv1,
 * so it does not depend on how the video is placed)
 */
function createWaterMaterial(videoTexture) {
    return new THREE.MeshPhongMaterial({
        map: videoTexture,
        color: 0xa8c8d0,
        emissive: 0xffffff,
        emissiveMap: videoTexture,
        emissiveIntensity: 0.25,
        specular: 0x99aabb,
        shininess: 90,
        alphaMap: getEdgeTexture(),
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4
    });
}

let bankMaterial = null;

/**
 * dark wet ground around the water, so it does not end directly on the grass
 */
function getBankMaterial() {
    if (!bankMaterial) {
        bankMaterial = new THREE.MeshPhongMaterial({
            color: 0x2b2116,
            specular: 0x0a0a0a,
            shininess: 10,
            alphaMap: getEdgeTexture(),
            transparent: true,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -2,
            polygonOffsetUnits: -2
        });
    }
    return bankMaterial;
}

let edgeTexture = null;

/**
 * mask of the edges (u across the water, v along its border): white inside and black outside,
 * with a border that goes in and out along v (it repeats in v, so it can be used along the whole stream)
 */
function getEdgeTexture() {
    if (edgeTexture) return edgeTexture;

    const width = 128;
    const height = 256;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    const image = context.createImageData(width, height);

    // waves with a whole number of periods in the texture, so the border joins when it repeats
    const border = (v, phase) => 0.16
        + 0.05 * Math.sin(2 * Math.PI * (2 * v) + phase)
        + 0.03 * Math.sin(2 * Math.PI * (5 * v) + phase * 2.3)
        + 0.015 * Math.sin(2 * Math.PI * (11 * v) + phase * 4.1);

    for (let y = 0; y < height; y++) {
        const v = y / height;
        const left = border(v, 0.0);
        const right = 1 - border(v, 1.7);
        for (let x = 0; x < width; x++) {
            const u = (x + 0.5) / width;
            const alpha = THREE.MathUtils.smoothstep(u, left - 0.1, left + 0.04)
                * (1 - THREE.MathUtils.smoothstep(u, right - 0.04, right + 0.1));
            const k = (y * width + x) * 4;
            image.data[k] = image.data[k + 1] = image.data[k + 2] = alpha * 255;
            image.data[k + 3] = 255;
        }
    }
    context.putImageData(image, 0, 0);

    edgeTexture = new THREE.CanvasTexture(canvas);
    edgeTexture.channel = 1;
    edgeTexture.wrapS = THREE.ClampToEdgeWrapping;
    edgeTexture.wrapT = THREE.RepeatWrapping;
    return edgeTexture;
}

/**
 * strip of quads along the curve
 *   uv   u across and v along the curve (the video runs in the direction of the curve)
 *   uv1  edge mask (u across, v along the border)
 * in the last capLength units of each end the strip gets narrower and the edge mask closes in,
 * so the ends are round and fade into the ground (the stream does not look cut)
 * the start stays open, because it is at the edge of the map
 */
function stripGeometry(curve, width, widthSegments = 8, capLength = width) {
    const length = curve.getLength();
    const lengthSegments = Math.ceil(length * 4);
    const rows = lengthSegments + 1;
    const columns = widthSegments + 1;
    const positions = new Float32Array(rows * columns * 3);
    const uvs = new Float32Array(rows * columns * 2);
    const edge = new Float32Array(rows * columns * 2);
    const indices = [];

    const point = new THREE.Vector3();
    const tangent = new THREE.Vector3();
    const side = new THREE.Vector3();

    for (let i = 0; i < rows; i++) {
        const t = i / lengthSegments;
        curve.getPointAt(t, point);
        curve.getTangentAt(t, tangent);
        side.set(-tangent.z, 0, tangent.x).normalize();

        // a bit narrower at the source and wider in the middle
        let halfWidth = width / 2 * (0.6 + 0.4 * Math.sin(Math.PI * Math.min(t * 1.5, 1)));
        // round ends (quarter of an ellipse): 1 far from the ends and 0 at the end
        const end = Math.min((1 - t) * length / capLength, 1);
        const round = Math.sqrt(1 - (1 - end) * (1 - end));
        halfWidth *= round;

        for (let j = 0; j < columns; j++) {
            const u = j / widthSegments;
            const k = i * columns + j;
            positions[k * 3] = point.x + side.x * (u - 0.5) * 2 * halfWidth;
            positions[k * 3 + 2] = point.z + side.z * (u - 0.5) * 2 * halfWidth;

            // one copy of the video for each STREAM_WIDTH
            uvs[k * 2] = (u - 0.5) * width / STREAM_WIDTH;
            uvs[k * 2 + 1] = -t * length / STREAM_WIDTH;
            // near the ends the mask closes in, so the border stays soft where the strip is narrow
            edge[k * 2] = 0.5 + (u - 0.5) / (0.4 + 0.6 * round);
            edge[k * 2 + 1] = t * length / 6;

            if (i < lengthSegments && j < widthSegments) {
                indices.push(k, k + 1, k + columns, k + columns, k + 1, k + columns + 1);
            }
        }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geometry.setAttribute('uv1', new THREE.BufferAttribute(edge, 2));
    geometry.setIndex(indices);
    return geometry;
}

/**
 * almost a disc (a ring with a tiny hole) with several rings, so each vertex follows the terrain
 *   uv   position (the video has the same size as in the stream)
 *   uv1  edge mask: u from the border (0) to the inside (0.5), v around the disc
 */
function discGeometry(radius, thetaSegments = 64, rings = 16) {
    const geometry = new THREE.RingGeometry(0.001, radius, thetaSegments, rings);
    geometry.rotateX(-Math.PI / 2);

    const position = geometry.attributes.position;
    const uv = geometry.attributes.uv;
    const edge = new Float32Array(position.count * 2);
    const borderRepeats = Math.round(radius * 2 * Math.PI / 6);
    for (let i = 0; i < position.count; i++) {
        // vertices of RingGeometry: one row of thetaSegments + 1 for each ring
        const ring = Math.floor(i / (thetaSegments + 1));
        const theta = (i % (thetaSegments + 1)) / thetaSegments;

        // not a perfect circle: wider in x and moved in and out around it
        const angle = theta * Math.PI * 2;
        const wobble = 1 + 0.07 * Math.sin(angle * 3) + 0.03 * Math.sin(angle * 5 + 1);
        position.setX(i, position.getX(i) * wobble * 1.15);
        position.setZ(i, position.getZ(i) * wobble * 0.85);

        uv.setXY(i, position.getX(i) / STREAM_WIDTH, -position.getZ(i) / STREAM_WIDTH);
        edge[i * 2] = Math.min(0.5, radius * (1 - ring / rings) / EDGE_WIDTH);
        edge[i * 2 + 1] = theta * borderRepeats;
    }
    geometry.setAttribute('uv1', new THREE.BufferAttribute(edge, 2));
    return geometry;
}

/**
 * same points with the last moved out (along the direction of the curve)
 * @param {number[][]} points [x, z]
 * @param {number} amount distance added
 */
function extendEnd(points, amount) {
    const [[nx, nz], [x, z]] = points.slice(-2);
    const length = Math.hypot(x - nx, z - nz);
    return [...points.slice(0, -1), [x + (x - nx) / length * amount, z + (z - nz) / length * amount]];
}

/**
 * stream along a curve on the ground, with a bank of wet ground below it
 */
class Stream extends THREE.Group {

    /**
     * @param {Object} options
     * @param {number[][]} options.points [x, z] of the curve, from the source to the end
     * @param {number} options.width width of the water
     * @param {THREE.Material} options.material material of the water
     */
    constructor({ points, width = STREAM_WIDTH, material }) {
        super();

        const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
        this.water = new THREE.Mesh(stripGeometry(curve, width, 8, width * 0.6), material);
        // the bank goes a bit further than the water at the end, so the water ends inside the wet ground
        const bankCurve = new THREE.CatmullRomCurve3(extendEnd(points, width * 0.8).map(([x, z]) => new THREE.Vector3(x, 0, z)));
        this.bank = new THREE.Mesh(stripGeometry(bankCurve, width * BANK_SCALE, 12, width), getBankMaterial());
        this.water.renderOrder = 2;
        this.bank.renderOrder = 1;
        this.water.receiveShadow = this.bank.receiveShadow = true;
        this.add(this.bank, this.water);

        this.halfWidth = width / 2;
        this.samples = curve.getSpacedPoints(Math.ceil(curve.getLength()));
    }

    distanceTo(x, z) {
        return Math.min(...this.samples.map((point) => Math.hypot(point.x - x, point.z - z))) - this.halfWidth;
    }

    /**
     * puts each vertex on the terrain (again when the heightmap is loaded)
     * @param {Terrain} terrain
     */
    placeOnTerrain(terrain) {
        placeVertices(this.bank.geometry, terrain, 0, 0, BANK_OFFSET);
        placeVertices(this.water.geometry, terrain, 0, 0, WATER_OFFSET);
    }
}

/**
 * puddle on the ground, with a bank of wet ground around it
 */
class Puddle extends THREE.Group {

    /**
     * @param {Object} options
     * @param {number} options.radius
     * @param {THREE.Material} options.material material of the water
     */
    constructor({ radius = 1.2, material }) {
        super();

        this.radius = radius;
        this.water = new THREE.Mesh(discGeometry(radius), material);
        this.bank = new THREE.Mesh(discGeometry(radius + 1), getBankMaterial());
        this.water.renderOrder = 2;
        this.bank.renderOrder = 1;
        this.water.receiveShadow = this.bank.receiveShadow = true;
        this.add(this.bank, this.water);
    }

    distanceTo(x, z) {
        return Math.hypot(x - this.position.x, z - this.position.z) - this.radius * 1.2;
    }

    /**
     * @param {Terrain} terrain
     */
    placeOnTerrain(terrain) {
        placeVertices(this.bank.geometry, terrain, this.position.x, this.position.z, BANK_OFFSET);
        placeVertices(this.water.geometry, terrain, this.position.x, this.position.z, WATER_OFFSET);
    }
}

/**
 * height of the terrain mesh at (x, z)
 *
 * the terrain is drawn with a grid of triangles, so between its vertices the ground is flat and
 * not the same as getHeightAt (that interpolates the heightmap). here the height is interpolated
 * in the same triangle that is drawn, so the ground does not come through the water
 */
function meshHeightAt(terrain, x, z) {
    const half = terrain.terrainWidth / 2;
    const step = terrain.terrainWidth / TERRAIN_SEGMENTS;
    const gx = THREE.MathUtils.clamp((x + half) / step, 0, TERRAIN_SEGMENTS - 1e-6);
    const gz = THREE.MathUtils.clamp((z + half) / step, 0, TERRAIN_SEGMENTS - 1e-6);
    const x0 = Math.floor(gx);
    const z0 = Math.floor(gz);
    const fx = gx - x0;
    const fz = gz - z0;

    const height = (ix, iz) => terrain.getHeightAt(ix * step - half, iz * step - half);
    const h00 = height(x0, z0);
    const h10 = height(x0 + 1, z0);
    const h01 = height(x0, z0 + 1);
    const h11 = height(x0 + 1, z0 + 1);

    // each square of the grid is split by the diagonal from (x0, z0 + 1) to (x0 + 1, z0)
    if (fx + fz <= 1) return h00 + fx * (h10 - h00) + fz * (h01 - h00);
    return h11 + (1 - fx) * (h01 - h11) + (1 - fz) * (h10 - h11);
}

/**
 * height of each vertex = height of the terrain under it + offset
 * (offsetX, offsetZ) is the position of the object, the y of the mesh stays 0
 */
function placeVertices(geometry, terrain, offsetX, offsetZ, offset) {
    const position = geometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
        const height = meshHeightAt(terrain, position.getX(i) + offsetX, position.getZ(i) + offsetZ);
        position.setY(i, height + offset);
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
}

export { Stream, Puddle, createWaterVideoTexture, createWaterMaterial };
