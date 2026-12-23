import * as THREE from 'three';
import { Telescope } from './Telescope.js';

/**
 * fire lookout tower: wooden legs with cross braces, a ladder, a deck with a railing, a cabin with
 * lit windows and a pyramid roof
 *
 * the pieces with the same material are merged in one mesh (few draw calls). the textures are drawn
 * in canvases and the uvs of the boxes are in metres, so the wood keeps the same scale in every piece
 */

// metres of the piece for one repetition of the texture
const UV_SCALE = 1.5;

const _up = new THREE.Vector3(0, 1, 0);

class WatchTower extends THREE.Object3D {

    /**
     * @param {Object} options
     * @param {number} options.height           height of the deck
     * @param {number} options.baseWidth        distance between the legs on the ground
     * @param {number} options.topWidth         distance between the legs under the deck
     * @param {number} options.cabinSize        width of the cabin
     * @param {number} options.cabinHeight      height of the walls of the cabin
     * @param {string|number} options.lightColor   light inside the cabin
     * @param {number} options.lightIntensity   intensity of that light
     */
    constructor({
        height = 11,
        baseWidth = 4.6,
        topWidth = 3,
        cabinSize = 3,
        cabinHeight = 2.3,
        lightColor = 0xffc46b,
        lightIntensity = 8
    } = {}) {
        super();

        this.height = height;
        this.baseWidth = baseWidth;
        this.topWidth = topWidth;
        this.cabinSize = cabinSize;
        this.cabinHeight = cabinHeight;
        this.lightsOn = true;
        this.lightIntensity = lightIntensity;

        this.parts = { beam: [], deck: [], wall: [], roof: [], window: [], metal: [] };

        this.createLegs();
        this.createLadder();
        this.createDeck();
        this.createCabin();
        this.createRoof();
        this.createMeshes(lightColor);

        // warm light inside the cabin (it also lights the deck and the railing)
        this.light = new THREE.PointLight(lightColor, lightIntensity, 16, 1.6);
        this.light.position.set(0, this.cabinFloor + cabinHeight * 0.6, 0);
        this.add(this.light);

        this.createTelescope();
    }

    /**
     * telescope next to the railing, on the side that faces the middle of the forest
     */
    createTelescope() {
        this.telescope = new Telescope();
        this.telescope.position.set(-(this.topWidth / 2 + 0.38), this.cabinFloor, 0);
        this.telescope.rotation.y = Math.PI / 2;
        this.telescope.aim(-0.53, -0.2);
        this.add(this.telescope);
    }

    /**
     * simple boxes around the tower: the bats do not fly between the legs or under the roof
     * @returns {Object} same format as the trees, each matrix is a box of size 1
     */
    getHitboxParts() {
        const branches = [];
        const addBox = (width, bottom, top) => branches.push(new THREE.Matrix4().compose(
            new THREE.Vector3(0, (bottom + top) / 2, 0),
            new THREE.Quaternion(),
            new THREE.Vector3(width, top - bottom, width)
        ));

        const levels = 4;
        for (let i = 0; i < levels; i++) {
            const bottom = this.height * i / levels;
            const width = THREE.MathUtils.lerp(this.baseWidth, this.topWidth, i / levels);
            addBox(width + 0.3, bottom, this.height * (i + 1) / levels);
        }

        const roofBase = this.cabinFloor + this.cabinHeight;
        addBox(this.topWidth + 1.5, this.height - 0.3, roofBase);
        addBox(this.cabinSize + 1.2, roofBase, (roofBase + this.roofTop) / 2);
        addBox((this.cabinSize + 1.2) / 2, (roofBase + this.roofTop) / 2, this.roofTop);
        return { branches };
    }

    /**
     * position of a leg at a height (the legs get closer at the top)
     * @param {number} sx side in x (-1 or 1)
     * @param {number} sz side in z (-1 or 1)
     * @param {number} y height
     */
    legPoint(sx, sz, y) {
        const half = THREE.MathUtils.lerp(this.baseWidth, this.topWidth, y / this.height) / 2;
        return new THREE.Vector3(sx * half, y, sz * half);
    }

    createLegs() {
        const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
        const levels = [0.4, 3.9, 7.4, this.height - 0.15];

        for (const [sx, sz] of corners) {
            // the legs go a bit into the ground, on a concrete footing
            this.beam(this.legPoint(sx, sz, -0.6), this.legPoint(sx, sz, this.height), 0.22, 'beam');
            this.box(0.55, 0.45, 0.55, this.legPoint(sx, sz, 0.05), 'metal');
        }

        for (let level = 0; level < levels.length; level++) {
            for (let i = 0; i < 4; i++) {
                const [ax, az] = corners[i];
                const [bx, bz] = corners[(i + 1) % 4];
                // horizontal ring of each level
                this.beam(this.legPoint(ax, az, levels[level]), this.legPoint(bx, bz, levels[level]), 0.14, 'beam');
                // cross braces of the face, between this level and the next one
                if (level === levels.length - 1) continue;
                const low = levels[level];
                const high = levels[level + 1];
                this.beam(this.legPoint(ax, az, low), this.legPoint(bx, bz, high), 0.09, 'beam');
                this.beam(this.legPoint(bx, bz, low), this.legPoint(ax, az, high), 0.09, 'beam');
            }
        }
    }

    createLadder() {
        // vertical ladder inside the legs, up to a hatch in the deck
        const z = this.topWidth / 2 - 0.35;
        for (const x of [-0.25, 0.25]) {
            this.beam(new THREE.Vector3(x, 0, z), new THREE.Vector3(x, this.height, z), 0.07, 'beam');
        }
        for (let y = 0.35; y < this.height; y += 0.35) {
            this.box(0.5, 0.04, 0.05, new THREE.Vector3(0, y, z), 'beam');
        }
    }

    createDeck() {
        const width = this.topWidth + 1.4;
        const half = width / 2;
        const top = this.height + 0.09;
        this.box(width, 0.18, width, new THREE.Vector3(0, this.height, 0), 'deck');
        // joists under the deck
        for (const x of [-half + 0.2, 0, half - 0.2]) {
            this.box(0.14, 0.18, width, new THREE.Vector3(x, this.height - 0.18, 0), 'beam');
        }

        // railing: posts on the corners and in the middle of each side, two rails
        const railHeight = 1.0;
        const edge = half - 0.06;
        for (const x of [-edge, 0, edge]) {
            for (const z of [-edge, 0, edge]) {
                if (x === 0 && z === 0) continue;
                this.box(0.1, railHeight, 0.1, new THREE.Vector3(x, top + railHeight / 2, z), 'beam');
            }
        }
        const corners = [[-edge, -edge], [edge, -edge], [edge, edge], [-edge, edge]];
        for (let i = 0; i < 4; i++) {
            const [ax, az] = corners[i];
            const [bx, bz] = corners[(i + 1) % 4];
            for (const y of [0.5, railHeight]) {
                this.beam(new THREE.Vector3(ax, top + y, az), new THREE.Vector3(bx, top + y, bz), 0.07, 'beam');
            }
        }
        this.cabinFloor = top;
    }

    createCabin() {
        const size = this.cabinSize;
        const half = size / 2;
        const floor = this.cabinFloor;
        const wallLow = 1.0;
        const windowTop = 2.0;
        const thickness = 0.08;

        // corner posts
        for (const x of [-half, half]) {
            for (const z of [-half, half]) {
                this.box(0.14, this.cabinHeight, 0.14, new THREE.Vector3(x, floor + this.cabinHeight / 2, z), 'beam');
            }
        }

        for (let side = 0; side < 4; side++) {
            const angle = side * Math.PI / 2;
            const normal = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
            const at = (offset, y, along = 0) => normal.clone().multiplyScalar(half + offset)
                .add(new THREE.Vector3(Math.cos(angle), 0, -Math.sin(angle)).multiplyScalar(along))
                .setY(floor + y);

            // boards below the windows and above them
            this.box(size, wallLow, thickness, at(0, wallLow / 2), 'wall', angle);
            this.box(size, this.cabinHeight - windowTop, thickness, at(0, (windowTop + this.cabinHeight) / 2), 'wall', angle);
            // window band, a bit inside, with a sill and the frames
            this.box(size - 0.1, windowTop - wallLow, 0.02, at(-0.03, (wallLow + windowTop) / 2), 'window', angle);
            this.box(size + 0.1, 0.06, 0.16, at(0.04, wallLow), 'beam', angle);
            for (const along of [-half / 2, 0, half / 2]) {
                this.box(0.06, windowTop - wallLow, 0.1, at(0.01, (wallLow + windowTop) / 2, along), 'beam', angle);
            }
        }
    }

    createRoof() {
        const roofBase = this.cabinFloor + this.cabinHeight;
        const halfWidth = this.cabinSize / 2 + 0.6;
        const roofHeight = 1.3;

        // pyramid: cone with 4 sides turned 45 degrees, so the sides follow the walls
        const roof = new THREE.ConeGeometry(halfWidth * Math.SQRT2, roofHeight, 4, 1);
        roof.rotateY(Math.PI / 4);
        roof.translate(0, roofBase + roofHeight / 2, 0);
        this.parts.roof.push(roof);
        // ceiling of the cabin
        this.box(this.cabinSize + 0.2, 0.08, this.cabinSize + 0.2, new THREE.Vector3(0, roofBase, 0), 'wall');

        this.roofTop = roofBase + roofHeight;
    }

    /**
     * box with the uvs in metres, rotated around y and moved to its place
     */
    box(width, height, depth, position, part, rotationY = 0) {
        // the windows keep the uvs of the box, one pane of the texture between each frame
        const geometry = part === 'window' ? paneBox(width, height, depth, 4) : metricBox(width, height, depth);
        geometry.rotateY(rotationY);
        geometry.translate(position.x, position.y, position.z);
        this.parts[part].push(geometry);
    }

    /**
     * square beam from a to b
     */
    beam(a, b, thickness, part) {
        const direction = b.clone().sub(a);
        const geometry = metricBox(thickness, direction.length(), thickness);
        const matrix = new THREE.Matrix4().compose(
            a.clone().lerp(b, 0.5),
            new THREE.Quaternion().setFromUnitVectors(_up, direction.normalize()),
            new THREE.Vector3(1, 1, 1)
        );
        geometry.applyMatrix4(matrix);
        this.parts[part].push(geometry);
    }

    createMeshes(lightColor) {
        const textures = getTowerTextures();
        const materials = {
            beam: new THREE.MeshStandardMaterial({ map: textures.beam, color: 0x8a6a4c, roughness: 0.9 }),
            deck: new THREE.MeshStandardMaterial({ map: textures.planks, color: 0x9c7a56, roughness: 0.9 }),
            wall: new THREE.MeshStandardMaterial({ map: textures.planks, color: 0x8a4a3c, roughness: 0.85 }),
            roof: new THREE.MeshStandardMaterial({ map: textures.roof, color: 0xb0b0b0, roughness: 0.55, metalness: 0.35 }),
            window: new THREE.MeshStandardMaterial({
                map: textures.window,
                color: 0x40301a,
                emissive: lightColor,
                emissiveMap: textures.window,
                emissiveIntensity: 1.6,
                roughness: 0.3
            }),
            metal: new THREE.MeshStandardMaterial({ color: 0x6b6b6b, roughness: 0.6, metalness: 0.5 })
        };
        this.windowMaterial = materials.window;

        for (const [part, geometries] of Object.entries(this.parts)) {
            if (geometries.length === 0) continue;
            const geometry = mergeParts(geometries);
            for (const g of geometries) g.dispose();
            const mesh = new THREE.Mesh(geometry, materials[part]);
            mesh.castShadow = part !== 'window';
            mesh.receiveShadow = true;
            mesh.name = `watchtower-${part}`;
            this.add(mesh);
        }
        this.parts = null;
    }

    setLightsOn(on) {
        this.lightsOn = on;
        this.light.intensity = on ? this.lightIntensity : 0;
        this.windowMaterial.emissiveIntensity = on ? 1.6 : 0.05;
    }

    addGui(gui) {
        const folder = gui.addFolder('Watchtower');
        folder.add(this, 'visible').name('enabled');
        folder.add(this, 'lightsOn').name('cabin lights').onChange((on) => this.setLightsOn(on));
        folder.add(this, 'lightIntensity', 0, 30, 0.5).name('light intensity')
            .onChange(() => this.setLightsOn(this.lightsOn));
        folder.close();
    }
}

/**
 * joins the geometries (position, normal and uv) in one geometry without index
 * @param {THREE.BufferGeometry[]} geometries
 */
function mergeParts(geometries) {
    const parts = geometries.map((g) => g.index ? g.toNonIndexed() : g);
    const merged = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
        const total = parts.reduce((sum, g) => sum + g.attributes[name].count, 0);
        const array = new Float32Array(total * size);
        let offset = 0;
        for (const g of parts) {
            array.set(g.attributes[name].array, offset);
            offset += g.attributes[name].array.length;
        }
        merged.setAttribute(name, new THREE.BufferAttribute(array, size));
    }
    for (const g of parts) g.dispose();
    merged.computeBoundingSphere();
    return merged;
}

/**
 * box geometry with the uvs of each face in metres (divided by UV_SCALE)
 */
function metricBox(width, height, depth) {
    const geometry = new THREE.BoxGeometry(width, height, depth);
    const uv = geometry.attributes.uv;
    // faces: +x, -x, +y, -y, +z, -z (4 vertices each), size of the face along u and v
    const faceSizes = [[depth, height], [depth, height], [width, depth], [width, depth], [width, height], [width, height]];
    for (let face = 0; face < 6; face++) {
        const [u, v] = faceSizes[face];
        for (let i = face * 4; i < face * 4 + 4; i++) {
            uv.setXY(i, uv.getX(i) * u / UV_SCALE, uv.getY(i) * v / UV_SCALE);
        }
    }
    return geometry;
}

/**
 * box geometry with the texture repeated along the width (the panes of the window)
 */
function paneBox(width, height, depth, panes) {
    const geometry = new THREE.BoxGeometry(width, height, depth);
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * panes);
    return geometry;
}

let towerTextures = null;

/**
 * canvas textures of the tower (made once): beam wood, planks, roof sheet and windows
 */
function getTowerTextures() {
    if (towerTextures) return towerTextures;
    towerTextures = {
        beam: canvasTexture(256, 256, (context, w, h) => drawWood(context, w, h, 1, '#b08a64')),
        planks: canvasTexture(256, 256, (context, w, h) => drawWood(context, w, h, 5, '#c09a70')),
        roof: canvasTexture(256, 256, drawRoof),
        window: canvasTexture(128, 128, drawWindow)
    };
    return towerTextures;
}

function canvasTexture(width, height, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext('2d'), width, height);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    return texture;
}

/**
 * vertical boards with the grain along them, small knots and dark gaps between the boards
 */
function drawWood(context, width, height, boards, color) {
    const boardWidth = width / boards;
    const base = new THREE.Color(color);
    for (let i = 0; i < boards; i++) {
        const x0 = i * boardWidth;
        const shade = base.clone().offsetHSL(0, 0, (Math.random() - 0.5) * 0.12);
        context.fillStyle = `#${shade.getHexString()}`;
        context.fillRect(x0, 0, boardWidth, height);

        // grain: thin wavy lines along the board
        for (let k = 0; k < 26 * boardWidth / width + 6; k++) {
            const x = x0 + Math.random() * boardWidth;
            const amplitude = 1 + Math.random() * 3;
            const frequency = 0.01 + Math.random() * 0.03;
            context.strokeStyle = `rgba(60, 35, 15, ${0.12 + Math.random() * 0.25})`;
            context.lineWidth = 0.5 + Math.random() * 1.5;
            context.beginPath();
            for (let y = 0; y <= height; y += 8) {
                const px = x + Math.sin(y * frequency + k) * amplitude;
                if (y === 0) context.moveTo(px, y); else context.lineTo(px, y);
            }
            context.stroke();
        }
        // knots
        if (Math.random() < 0.7) {
            const kx = x0 + boardWidth * (0.3 + Math.random() * 0.4);
            const ky = Math.random() * height;
            context.fillStyle = 'rgba(55, 30, 12, 0.55)';
            context.beginPath();
            context.ellipse(kx, ky, 2 + Math.random() * 3, 5 + Math.random() * 6, 0, 0, Math.PI * 2);
            context.fill();
        }
        // gap between boards
        if (boards > 1) {
            context.fillStyle = 'rgba(25, 14, 6, 0.85)';
            context.fillRect(x0, 0, 2, height);
        }
    }
    // weathering: darker spots
    for (let i = 0; i < 40; i++) {
        context.fillStyle = `rgba(30, 20, 10, ${Math.random() * 0.08})`;
        context.beginPath();
        context.arc(Math.random() * width, Math.random() * height, 6 + Math.random() * 20, 0, Math.PI * 2);
        context.fill();
    }
}

/**
 * corrugated dark red sheet with rust streaks
 */
function drawRoof(context, width, height) {
    const ribs = 16;
    const ribWidth = width / ribs;
    for (let i = 0; i < ribs; i++) {
        const gradient = context.createLinearGradient(i * ribWidth, 0, (i + 1) * ribWidth, 0);
        gradient.addColorStop(0, '#3e0f10');
        gradient.addColorStop(0.5, '#7a2222');
        gradient.addColorStop(1, '#3e0f10');
        context.fillStyle = gradient;
        context.fillRect(i * ribWidth, 0, ribWidth, height);
    }
    for (let i = 0; i < 30; i++) {
        const x = Math.random() * width;
        const length = 20 + Math.random() * 120;
        const y = Math.random() * height;
        context.strokeStyle = `rgba(120, 60, 20, ${0.1 + Math.random() * 0.25})`;
        context.lineWidth = 1 + Math.random() * 3;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x + (Math.random() - 0.5) * 4, y + length);
        context.stroke();
    }
}

/**
 * lit window: warm light brighter in the middle, panes and a dark frame
 */
function drawWindow(context, width, height) {
    const gradient = context.createRadialGradient(width / 2, height * 0.6, 4, width / 2, height / 2, width * 0.7);
    gradient.addColorStop(0, '#fff2c0');
    gradient.addColorStop(0.6, '#ffc260');
    gradient.addColorStop(1, '#c07020');
    context.fillStyle = gradient;
    context.fillRect(0, 0, width, height);
    // panes
    context.fillStyle = 'rgba(40, 20, 5, 0.85)';
    context.fillRect(width / 2 - 2, 0, 4, height);
    context.fillRect(0, height * 0.45, width, 4);
    // frame
    context.strokeStyle = '#2a1608';
    context.lineWidth = 8;
    context.strokeRect(0, 0, width, height);
}

export { WatchTower };
