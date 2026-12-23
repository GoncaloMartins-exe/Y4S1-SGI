import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { CopyShader } from 'three/addons/shaders/CopyShader.js';

/**
 * thermal camera of the drone (other mode of the drone fps, instead of the night vision)
 *
 * the animals (owl and bats) are drawn again, alone, in a heat mask with its own depth. a pixel of an
 * animal is hot only if its depth is not behind the depth of the scene, so the trees still hide them.
 * the rest of the image is cold: a little of the light of the scene and colder far away.
 * the temperature goes through a palette from dark blue (cold) to orange and yellow (hot)
 *
 * it is the first effect after the render of the scene, because it needs the depth of the scene.
 * the result is copied back to the same buffer, so the next effects (depth of field) still have the depth
 */

// layer only used to draw the animals in the heat mask
const HEAT_LAYER = 7;

const _clearColor = new THREE.Color();

const ThermalShader = {
    name: 'ThermalShader',

    uniforms: {
        tDiffuse: { value: null },
        tDepth: { value: null },
        tHeatDepth: { value: null },
        uResolution: { value: new THREE.Vector2(1, 1) },
        cameraNear: { value: 0.1 },
        cameraFar: { value: 150 },
        uTime: { value: 0 },
        uGlow: { value: 1 },
        uNoise: { value: 0.04 },
        uColdLight: { value: 1 }
    },

    vertexShader: `
        varying vec2 vUv;

        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,

    fragmentShader: `
        #include <packing>

        uniform sampler2D tDiffuse;
        uniform sampler2D tDepth;
        uniform sampler2D tHeatDepth;
        uniform vec2 uResolution;
        uniform float cameraNear;
        uniform float cameraFar;
        uniform float uTime;
        uniform float uGlow;
        uniform float uNoise;
        uniform float uColdLight;

        varying vec2 vUv;

        float viewDistance(float depth) {
            return -perspectiveDepthToViewZ(depth, cameraNear, cameraFar);
        }

        // 1 where an animal is seen (drawn in the heat mask and not behind something of the scene)
        float animalHeat(vec2 uv) {
            float heatDepth = texture2D(tHeatDepth, uv).x;
            if (heatDepth >= 1.0) return 0.0;
            float sceneDepth = texture2D(tDepth, uv).x;
            return viewDistance(heatDepth) <= viewDistance(sceneDepth) + 0.2 ? 1.0 : 0.0;
        }

        // dark blue -> blue -> purple -> orange -> light yellow
        vec3 palette(float t) {
            vec3 color = mix(vec3(0.0, 0.01, 0.06), vec3(0.03, 0.12, 0.38), smoothstep(0.0, 0.2, t));
            color = mix(color, vec3(0.12, 0.42, 0.78), smoothstep(0.2, 0.42, t));
            color = mix(color, vec3(0.55, 0.12, 0.58), smoothstep(0.42, 0.62, t));
            color = mix(color, vec3(1.0, 0.45, 0.05), smoothstep(0.62, 0.82, t));
            color = mix(color, vec3(1.0, 0.95, 0.7), smoothstep(0.82, 1.0, t));
            return color;
        }

        float hash(vec2 p) {
            return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
        }

        void main() {
            vec3 color = texture2D(tDiffuse, vUv).rgb;
            float depth = texture2D(tDepth, vUv).x;

            // cold background: a little of the light of the scene, colder far away, the sky is the coldest
            float light = dot(color, vec3(0.2126, 0.7152, 0.0722));
            float temperature = 0.1 + 0.28 * (1.0 - exp(-light * 6.0 * uColdLight));
            temperature -= 0.08 * smoothstep(10.0, 90.0, viewDistance(depth));
            if (depth >= 1.0) temperature = 0.03;

            // animals: hot body, a bit hotter in the middle, and a glow around it (easier to find far away)
            float heat = animalHeat(vUv);
            float around = 0.0;
            for (int i = 0; i < 12; i++) {
                float angle = float(i) * 0.5236;
                vec2 direction = vec2(cos(angle), sin(angle)) / uResolution;
                around += animalHeat(vUv + direction * 4.0) + animalHeat(vUv + direction * 10.0);
            }
            around /= 24.0;
            temperature = max(temperature, heat * (0.7 + 0.2 * around));
            temperature = max(temperature, 0.62 * around * uGlow);

            // noise of the sensor
            temperature += (hash(gl_FragCoord.xy + fract(uTime) * 100.0) - 0.5) * uNoise;

            // the palette is written in srgb, the composer works in linear colors
            gl_FragColor = vec4(pow(palette(clamp(temperature, 0.0, 1.0)), vec3(2.2)), 1.0);
        }
    `
};

class ThermalPass extends ShaderPass {
    constructor() {
        super(ThermalShader);
        this.active = false;
        this.needsSwap = false;
        this.material.depthTest = false;
        this.material.depthWrite = false;

        this.scene = null;
        this.camera = null;
        this.heatSources = [];

        // heat mask: only the depth of the animals is needed
        this.heatTarget = new THREE.WebGLRenderTarget(1, 1, { depthTexture: new THREE.DepthTexture(1, 1) });
        this.heatMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
        this.uniforms.tHeatDepth.value = this.heatTarget.depthTexture;

        // the thermal image is drawn here and then copied to the read buffer (keeps its depth)
        this.output = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
        this.copyMaterial = new THREE.ShaderMaterial({
            uniforms: THREE.UniformsUtils.clone(CopyShader.uniforms),
            vertexShader: CopyShader.vertexShader,
            fragmentShader: CopyShader.fragmentShader,
            depthTest: false,
            depthWrite: false
        });
        this.copyQuad = new FullScreenQuad(this.copyMaterial);
        this.thermalQuad = new FullScreenQuad(this.material);
    }

    /**
     * @param {THREE.Scene} scene
     * @param {THREE.PerspectiveCamera} camera
     * @param {THREE.Object3D[]} sources objects that are hot (animals)
     */
    setView(scene, camera, sources) {
        this.scene = scene;
        this.camera = camera;
        this.heatSources = sources.filter(Boolean);
        this.uniforms.cameraNear.value = camera.near;
        this.uniforms.cameraFar.value = camera.far;
    }

    toggle() {
        this.active = !this.active;
    }

    render(renderer, writeBuffer, readBuffer, delta) {
        this.renderHeat(renderer);

        this.uniforms.tDiffuse.value = readBuffer.texture;
        this.uniforms.tDepth.value = readBuffer.depthTexture;
        this.uniforms.uTime.value += delta;

        renderer.setRenderTarget(this.output);
        this.thermalQuad.render(renderer);

        this.copyMaterial.uniforms.tDiffuse.value = this.output.texture;
        renderer.setRenderTarget(readBuffer);
        this.copyQuad.render(renderer);
    }

    /**
     * draws the animals alone (heat layer, white material, no background and no fog) in the heat mask
     */
    renderHeat(renderer) {
        if (!this.scene || !this.camera) return;
        // new bats can appear (flock size), so the layer is set again every frame
        for (const source of this.heatSources) source.traverse((object) => object.layers.enable(HEAT_LAYER));

        const { scene, camera } = this;
        const layers = camera.layers.mask;
        const background = scene.background;
        const fog = scene.fog;
        const overrideMaterial = scene.overrideMaterial;
        renderer.getClearColor(_clearColor);
        const clearAlpha = renderer.getClearAlpha();

        camera.layers.set(HEAT_LAYER);
        scene.background = null;
        scene.fog = null;
        scene.overrideMaterial = this.heatMaterial;
        renderer.setRenderTarget(this.heatTarget);
        renderer.setClearColor(0x000000, 0);
        renderer.clear();
        renderer.render(scene, camera);

        camera.layers.mask = layers;
        scene.background = background;
        scene.fog = fog;
        scene.overrideMaterial = overrideMaterial;
        renderer.setClearColor(_clearColor, clearAlpha);
    }

    setSize(width, height) {
        this.heatTarget.setSize(width, height);
        this.output.setSize(width, height);
        this.uniforms.uResolution.value.set(width, height);
    }

    addGui(gui) {
        const folder = gui.addFolder('Thermal Camera');
        folder.add(this, 'active').name('enabled (T)').listen();
        folder.add(this.uniforms.uGlow, 'value', 0, 2, 0.05).name('animal glow');
        folder.add(this.uniforms.uColdLight, 'value', 0, 3, 0.05).name('scene light');
        folder.add(this.uniforms.uNoise, 'value', 0, 0.2, 0.01).name('sensor noise');
    }

    dispose() {
        super.dispose();
        this.heatTarget.dispose();
        this.output.dispose();
        this.heatMaterial.dispose();
        this.copyMaterial.dispose();
        this.copyQuad.dispose();
        this.thermalQuad.dispose();
    }
}

export { ThermalPass, HEAT_LAYER };
