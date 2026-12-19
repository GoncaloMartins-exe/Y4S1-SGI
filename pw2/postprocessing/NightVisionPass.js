import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const NightVisionShader = {
    name: 'NightVisionShader',

    uniforms: {
        tDiffuse: { value: null },
        uTint: { value: new THREE.Color(0x3dff7a) },
        uGain: { value: 10 }
    },

    vertexShader: `
        varying vec2 vUv;

        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,

    fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec3 uTint;
        uniform float uGain;

        varying vec2 vUv;

        void main() {
            vec3 color = texture2D(tDiffuse, vUv).rgb;
            float light = dot(color, vec3(0.2126, 0.7152, 0.0722));
            float amplified = 1.0 - exp(-light * uGain);
            gl_FragColor = vec4(uTint * amplified, 1.0);
        }
    `
};

class NightVisionPass extends ShaderPass {
    constructor() {
        super(NightVisionShader);
        this.active = true;
    }

    addGui(gui) {
        const folder = gui.addFolder('Night Vision');
        folder.add(this, 'active').name('enabled');
        folder.add(this.uniforms.uGain, 'value', 1, 60, 1).name('light gain');
    }
}

export { NightVisionPass };
