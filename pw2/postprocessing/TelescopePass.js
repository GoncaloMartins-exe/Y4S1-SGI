import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const TelescopeShader = {
    name: 'TelescopeShader',

    uniforms: {
        tDiffuse: { value: null },
        uResolution: { value: new THREE.Vector2(1, 1) },
        uRadius: { value: 0.46 }
    },

    vertexShader: `
        varying vec2 vUv;

        void main() {
            vUv = uv;
            gl_Position = vec4(position.xy, 0.0, 1.0);
        }
    `,

    fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec2 uResolution;
        uniform float uRadius;

        varying vec2 vUv;

        // the two eyepieces are two circles that overlap
        void main() {
            vec2 p = (vUv - 0.5) * vec2(uResolution.x / uResolution.y, 1.0);
            p.x = abs(p.x) - uRadius * 0.55;
            float edge = length(p) / uRadius;

            vec3 color = texture2D(tDiffuse, vUv).rgb;
            color *= 1.0 - 0.55 * smoothstep(0.6, 1.0, edge);
            color *= 1.0 - smoothstep(0.97, 1.0, edge);
            gl_FragColor = vec4(color, 1.0);
        }
    `
};

// what is seen through the eyepieces of the telescope, black around them
class TelescopePass extends ShaderPass {
    constructor() {
        super(TelescopeShader);
        this.active = true;
    }

    setSize(width, height) {
        this.uniforms.uResolution.value.set(width, height);
    }

    addGui(gui) {
        const folder = gui.addFolder('Telescope');
        folder.add(this, 'active').name('enabled');
        folder.add(this.uniforms.uRadius, 'value', 0.3, 0.7, 0.01).name('eyepiece size');
    }
}

export { TelescopePass };
