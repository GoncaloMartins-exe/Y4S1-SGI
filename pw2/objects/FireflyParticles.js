import * as THREE from 'three';

/**
 * fireflies flying low around the puddle
 *
 * the positions are not changed in javascript: each firefly has a base position and random values
 * (phase, speed, blinking) and the vertex shader moves it with the time. so the cpu only sends the
 * time each frame, which matters because the falling particles are already updated in every frame
 *
 * particle lod: far from the camera only a part of the fireflies is drawn (geometry.setDrawRange).
 * the base positions are random, so the first ones are spread over the whole area and the cloud
 * keeps its shape with fewer points
 */

const FireflyShader = {
    vertexShader: `
        attribute vec4 aRandom;

        uniform float uTime;
        uniform float uSize;
        uniform float uScale;
        uniform float uHeight;

        varying float vGlow;
        varying float vFogDepth;

        void main() {
            float phase = aRandom.x * 6.2831;
            float speed = 0.3 + aRandom.y * 0.5;
            float t = uTime * speed + phase;

            // slow wandering around the base position, with two frequencies so it does not look like a circle
            vec3 offset = vec3(
                sin(t) * 0.6 + sin(t * 2.3 + phase) * 0.25,
                (sin(t * 0.7 + phase * 1.7) * 0.5 + 0.5) * uHeight,
                cos(t * 0.9) * 0.6 + cos(t * 1.9 + phase) * 0.25
            );
            vec4 mvPosition = modelViewMatrix * vec4(position + offset, 1.0);

            // each firefly lights up for a moment and then stays almost dark
            float blink = sin(uTime * (0.6 + aRandom.z * 0.9) + phase * 3.0) * 0.5 + 0.5;
            vGlow = 0.15 + 0.85 * pow(blink, 4.0);

            vFogDepth = -mvPosition.z;
            gl_PointSize = uSize * (0.7 + aRandom.w * 0.6) * uScale / -mvPosition.z;
            gl_Position = projectionMatrix * mvPosition;
        }
    `,

    fragmentShader: `
        uniform vec3 uColor;
        uniform vec3 fogColor;
        uniform float fogNear;
        uniform float fogFar;

        varying float vGlow;
        varying float vFogDepth;

        void main() {
            // round point with a bright centre and a soft halo
            float distance = length(gl_PointCoord - 0.5);
            float core = smoothstep(0.18, 0.0, distance);
            float halo = smoothstep(0.5, 0.0, distance);
            float alpha = (core + halo * halo * 0.6) * vGlow;

            // with additive blending the fog has to make them disappear, not change their colour
            #ifdef USE_FOG
                alpha *= 1.0 - smoothstep(fogNear, fogFar, vFogDepth);
            #endif
            if (alpha < 0.01) discard;

            gl_FragColor = vec4(uColor * alpha, alpha);
        }
    `
};

class FireflyParticles extends THREE.Object3D {

    /**
     * @param {THREE.Vector3} sourcePosition    centre of the puddle (the fireflies fly around it)
     * @param {Object} options
     * @param {number} options.count            number of fireflies
     * @param {number} options.radius           horizontal radius of the area around the source
     * @param {number} options.height           how high above the source they go
     * @param {number} options.size             size of each firefly (world units)
     * @param {string|number} options.color     light of the fireflies
     * @param {number} options.lodDistance      distance to the camera from which fewer fireflies are drawn
     * @param {number} options.lodRatio         part of the fireflies drawn when the lod is on
     */
    constructor(sourcePosition, {
        count = 160,
        radius = 4,
        height = 1.8,
        size = 0.25,
        color = 0xd8ff6a,
        lodDistance = 20,
        lodRatio = 0.25
    } = {}) {
        super();
        this.position.copy(sourcePosition);
        this.count = count;
        this.time = 0;

        this.lodEnabled = true;
        this.lodDistance = lodDistance;
        this.lodRatio = lodRatio;
        // true while fewer fireflies are drawn
        this.lodActive = false;
        this.drawCount = count;
        // text shown in the gui (only read)
        this.lodLabel = { state: 'OFF', drawn: `${count} / ${count}` };

        const positions = new Float32Array(count * 3);
        const randoms = new Float32Array(count * 4);
        for (let i = 0; i < count; i++) {
            // uniform on the disc around the puddle, a bit above the ground
            const angle = Math.random() * Math.PI * 2;
            const distance = Math.sqrt(Math.random()) * radius;
            positions[i * 3] = Math.cos(angle) * distance;
            positions[i * 3 + 1] = 0.15 + Math.random() * 0.4;
            positions[i * 3 + 2] = Math.sin(angle) * distance;
            for (let j = 0; j < 4; j++) randoms[i * 4 + j] = Math.random();
        }

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        geometry.setAttribute('aRandom', new THREE.BufferAttribute(randoms, 4));
        // the shader moves them up to ~0.85 sideways and height up, so the sphere is set by hand
        geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, height / 2, 0), radius + height + 1);

        this.material = new THREE.ShaderMaterial({
            uniforms: THREE.UniformsUtils.merge([
                THREE.UniformsLib.fog,
                {
                    uTime: { value: 0 },
                    uSize: { value: size },
                    uScale: { value: 1 },
                    uHeight: { value: height },
                    uColor: { value: new THREE.Color(color) }
                }
            ]),
            vertexShader: FireflyShader.vertexShader,
            fragmentShader: FireflyShader.fragmentShader,
            fog: true,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });

        this.points = new THREE.Points(geometry, this.material);
        // the water is drawn with order 2, the fireflies over the puddle come after it
        this.points.renderOrder = 3;
        // size in pixels like PointsMaterial: half of the height of the canvas
        this.points.onBeforeRender = (renderer) => {
            this.material.uniforms.uScale.value = renderer.getDrawingBufferSize(_bufferSize).y / 2;
        };
        this.add(this.points);
    }

    /**
     * @param {number} delta seconds since the last frame (0 when the animation is paused)
     * @param {THREE.Camera} camera
     */
    update(delta, camera) {
        this.time += delta;
        this.material.uniforms.uTime.value = this.time;
        if (camera) this.updateLod(camera);
    }

    /**
     * chooses how many fireflies are drawn, from the distance between the camera and the puddle
     * @param {THREE.Camera} camera
     */
    updateLod(camera) {
        // world positions, the drone cameras are children of the drone
        this.getWorldPosition(_source);
        camera.getWorldPosition(_camera);

        this.lodActive = this.lodEnabled && _source.distanceTo(_camera) > this.lodDistance;
        this.drawCount = this.lodActive ? Math.max(1, Math.round(this.count * this.lodRatio)) : this.count;
        this.points.geometry.setDrawRange(0, this.drawCount);

        this.lodLabel.state = this.lodActive ? 'ON' : 'OFF';
        this.lodLabel.drawn = `${this.drawCount} / ${this.count}`;
    }

    /**
     * folder of the fireflies: the label of the particle lod (ON / OFF) and its distance
     * @param {GUI} gui
     */
    addGui(gui) {
        const folder = gui.addFolder('Fireflies');
        folder.add(this, 'visible').name('enabled');
        folder.add(this.lodLabel, 'state').name('Particle LOD').disable().listen();
        folder.add(this.lodLabel, 'drawn').name('drawn fireflies').disable().listen();
        folder.add(this, 'lodEnabled').name('use particle lod');
        folder.add(this, 'lodDistance', 5, 80, 1).name('lod distance');
        folder.add(this, 'lodRatio', 0.05, 1, 0.05).name('far ratio');
        folder.close();
    }

    dispose() {
        this.points.geometry.dispose();
        this.material.dispose();
    }
}

const _bufferSize = new THREE.Vector2();
const _source = new THREE.Vector3();
const _camera = new THREE.Vector3();

export { FireflyParticles };
