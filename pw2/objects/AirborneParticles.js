import * as THREE from 'three';

class AirborneParticles extends THREE.Object3D {

    /**
     * constructs the airborne particles system
     * @param {Object} options
     * @param {number} options.count        number of particles
     * @param {number} options.width        horizontal area width (X axis)
     * @param {number} options.depth        horizontal area depth (Z axis)
     * @param {number} options.height       vertical bounds (Y axis)
     * @param {Terrain} options.terrain     terrain used as the lower boundary
     * @param {number} options.size         particle size
     * @param {string|number} options.color particle color
     * @param {number} options.opacity      particle transparency
     * @param {number} options.speed        particle velocity
      * @param {number} options.maxDistance  maximum camera distance at which a particle is visible
     */
    constructor({
        count = 800,
        width = 40,
        depth = 40,
        height = 12,
        terrain = null,
        size = 0.08,
        color = "#ffffff",
        opacity = 0.6,
        speed = 0.005,
        maxDistance = Infinity
    } = {}) {
        super();

        this.count = count;
        this.width = width;
        this.depth = depth;
        this.height = height;
        this.terrain = terrain;
        this.speed = speed;
        this.maxDistance = maxDistance;
        this.groundOffset = size;

        const geometry = new THREE.BufferGeometry();
        const positions = new Float32Array(count * 3);
        const colors = new Float32Array(count * 3).fill(1);
        this.velocities = new Float32Array(count * 3);

        for (let i = 0; i < count; i++) {
            const i3 = i * 3;

            // Initial random position
            positions[i3] = (Math.random() - 0.5) * width;
            positions[i3 + 1] = this.getGroundHeight(positions[i3], positions[i3 + 2]) + Math.random() * height;
            positions[i3 + 2] = (Math.random() - 0.5) * depth;

            // Random movement direction
            this.velocities[i3] = (Math.random() - 0.5) * speed;
            this.velocities[i3 + 1] = (Math.random() - 0.5) * speed;
            this.velocities[i3 + 2] = (Math.random() - 0.5) * speed;
        }

        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

        this.material = new THREE.PointsMaterial({
            color,
            vertexColors: true,
            size,
            transparent: true,
            opacity,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });

        this.particles = new THREE.Points(geometry, this.material);
        // Water is rendered at order 2; keep airborne particles above its transparent pass.
        this.particles.renderOrder = 3;
        this.add(this.particles);
    }

    getGroundHeight(x, z) {
        if (!this.terrain) return 0;
        return this.terrain.getHeightAt(x, z) + this.groundOffset;
    }

    /**
     * Updates particle positions using a multiplier for the current scene speed.
     * @param {number} speedMultiplier 1 preserves the original movement speed.
        * @param {THREE.Camera|null} camera Camera used to test each particle's visibility range.
     */
    update(speedMultiplier = 1, camera = null) {
        const positions = this.particles.geometry.attributes.position;
        const colors = this.particles.geometry.attributes.color;
        const maxDistanceSquared = this.maxDistance * this.maxDistance;

        for (let i = 0; i < this.count; i++) {
            const i3 = i * 3;

            if (speedMultiplier !== 0) {
                // Update position
                positions.array[i3] += this.velocities[i3] * speedMultiplier;
                positions.array[i3 + 1] += this.velocities[i3 + 1] * speedMultiplier;
                positions.array[i3 + 2] += this.velocities[i3 + 2] * speedMultiplier;

                const groundHeight = this.getGroundHeight(positions.array[i3], positions.array[i3 + 2]);

                if (positions.array[i3 + 1] < groundHeight) {
                    positions.array[i3 + 1] = groundHeight;
                    this.velocities[i3 + 1] = Math.abs(this.velocities[i3 + 1]);
                }

                // Reverse direction when reaching boundaries
                if (Math.abs(positions.array[i3]) > this.width / 2) {
                    this.velocities[i3] *= -1;
                }

                if (positions.array[i3 + 1] > groundHeight + this.height) {
                    positions.array[i3 + 1] = groundHeight + this.height;
                    this.velocities[i3 + 1] *= -1;
                }

                if (Math.abs(positions.array[i3 + 2]) > this.depth / 2) {
                    this.velocities[i3 + 2] *= -1;
                }
            }

            if (camera) {
                const dx = positions.array[i3] - camera.position.x;
                const dy = positions.array[i3 + 1] - camera.position.y;
                const dz = positions.array[i3 + 2] - camera.position.z;
                const isVisible = dx * dx + dy * dy + dz * dz <= maxDistanceSquared;
                const colorValue = isVisible ? 1 : 0;
                colors.array[i3] = colorValue;
                colors.array[i3 + 1] = colorValue;
                colors.array[i3 + 2] = colorValue;
            }
        }

        if (speedMultiplier !== 0) positions.needsUpdate = true;
        if (camera) colors.needsUpdate = true;
    }
}

export { AirborneParticles };
