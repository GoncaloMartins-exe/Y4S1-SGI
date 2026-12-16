import * as THREE from 'three';

// Placeholder: flat plane (it will later be replaced by real terrain geometry)
class Terrain extends THREE.Object3D {

    /**
     * constructs the terrain segment
     * @param {Object} options
     * @param {number} options.width            size along the X axis
     * @param {number} options.depth            size along the Z axis
     * @param {string|number} options.color     diffuse color
     */
    constructor({width = 500, depth = 500, color = "#3f5a32"} = {}) {
        super();

        const terrainLoader = new THREE.TextureLoader();

        this.heightmapReady = false;
        this.heightData = null;
        this.heightmap = terrainLoader.load('assets/heightmap.png', (texture) => {
            this.prepareHeightData(texture.image);
        });
        this.texture = terrainLoader.load('assets/grass.png');
        this.texture.colorSpace = THREE.SRGBColorSpace;
        this.texture.wrapS = THREE.MirroredRepeatWrapping;
        this.texture.wrapT = THREE.MirroredRepeatWrapping;
        this.texture.repeat.set(20, 20);
        this.texture.generateMipmaps = true;
        this.texture.minFilter = THREE.LinearMipmapLinearFilter;
        this.texture.magFilter = THREE.LinearFilter;

        this.terrainMaterial = new THREE.MeshStandardMaterial({
            map: this.texture,
            color: 0x6f9a4a,
            displacementMap: this.heightmap,
            displacementScale: 50
        })

        this.terrainWidth = 200;
        this.displacementScale = 50;
        this.terrainMaterial.displacementScale = this.displacementScale;

        // Split the ground into independently culled meshes. Three.js can then
        // skip terrain cells outside the camera frustum instead of submitting
        // the complete map whenever any part of one large mesh is visible.
        const chunksPerSide = 8;
        const chunkSize = this.terrainWidth / chunksPerSide;
        const segmentsPerChunk = 32;
        const halfWidth = this.terrainWidth / 2;
        this.terrainChunks = [];

        for (let chunkX = 0; chunkX < chunksPerSide; chunkX++) {
            for (let chunkZ = 0; chunkZ < chunksPerSide; chunkZ++) {
                const centerX = -halfWidth + (chunkX + 0.5) * chunkSize;
                const centerZ = -halfWidth + (chunkZ + 0.5) * chunkSize;
                const geometry = new THREE.PlaneGeometry(
                    chunkSize, chunkSize, segmentsPerChunk, segmentsPerChunk
                );
                const uv = geometry.attributes.uv;

                for (let i = 0; i < uv.count; i++) {
                    const localX = (uv.getX(i) - 0.5) * chunkSize;
                    const localY = (uv.getY(i) - 0.5) * chunkSize;
                    const worldX = centerX + localX;
                    const worldZ = centerZ - localY;
                    uv.setXY(i,
                        (worldX + halfWidth) / this.terrainWidth,
                        (halfWidth - worldZ) / this.terrainWidth
                    );
                }
                uv.needsUpdate = true;

                // Include the displaced height in the bounds used for frustum culling.
                geometry.computeBoundingBox();
                geometry.boundingBox.max.z = this.displacementScale;
                geometry.computeBoundingSphere();

                const mesh = new THREE.Mesh(geometry, this.terrainMaterial);
                mesh.position.set(centerX, 0, centerZ);
                mesh.rotation.x = -Math.PI / 2;
                mesh.castShadow = true;
                mesh.receiveShadow = true;
                this.terrainChunks.push(mesh);
                this.add(mesh);
            }
        }
        this.terrainMesh = this.terrainChunks[0];
    }

    setDisplacementEnabled(enabled) {
        this.terrainMaterial.displacementMap = enabled ? this.heightmap : null;
        this.terrainMaterial.needsUpdate = true;
    }

    setAnisotropy(anisotropy) {
        this.texture.anisotropy = anisotropy;
        if (this.texture.image) this.texture.needsUpdate = true;
    }

    /**
     * @param {CanvasImageSource} image loaded heightmap image
     */
    prepareHeightData(image) {
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;

        const context = canvas.getContext('2d', { willReadFrequently: true });
        context.drawImage(image, 0, 0);
        this.heightData = context.getImageData(0, 0, canvas.width, canvas.height);
        this.heightmapReady = true;

        if (this.onHeightmapReady) this.onHeightmapReady();
    }

    /**
     * @param {number} x terrain-space x coordinate
     * @param {number} z terrain-space z coordinate
     * @returns {number} terrain-space y coordinate
     */
    getHeightAt(x, z) {
        if (!this.heightData) return 0;

        const { width, height, data } = this.heightData;
        const halfWidth = this.terrainWidth / 2;
        const u = THREE.MathUtils.clamp((x + halfWidth) / this.terrainWidth, 0, 1);
        const v = THREE.MathUtils.clamp((halfWidth - z) / this.terrainWidth, 0, 1);

        const pixelX = u * (width - 1);
        const pixelY = (1 - v) * (height - 1);
        const x0 = Math.floor(pixelX);
        const y0 = Math.floor(pixelY);
        const x1 = Math.min(x0 + 1, width - 1);
        const y1 = Math.min(y0 + 1, height - 1);
        const tx = pixelX - x0;
        const ty = pixelY - y0;

        const sample = (sampleX, sampleY) => data[(sampleY * width + sampleX) * 4] / 255;
        const top = THREE.MathUtils.lerp(sample(x0, y0), sample(x1, y0), tx);
        const bottom = THREE.MathUtils.lerp(sample(x0, y1), sample(x1, y1), tx);

        return THREE.MathUtils.lerp(top, bottom, ty) * this.displacementScale;
    }

    /**
     * @param {THREE.Object3D} object object to place
     * @param {number} x terrain-space x coordinate
     * @param {number} z terrain-space z coordinate
     * @param {number} offset optional clearance above the terrain
     */
    placeObject(object, x, z, offset = 0) {
        object.position.set(x, this.getHeightAt(x, z) + offset, z);
    }
}

export { Terrain };
