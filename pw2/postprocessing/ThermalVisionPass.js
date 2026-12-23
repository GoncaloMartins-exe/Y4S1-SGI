import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const ThermalVisionShader = {
    name: 'ThermalVisionShader',

    uniforms: {
        tDiffuse: { value: null }
    },

    vertexShader: `
        varying vec2 vUv;

        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,

    // TODO: thermal colors
    fragmentShader: `
        uniform sampler2D tDiffuse;

        varying vec2 vUv;

        void main() {
            gl_FragColor = texture2D(tDiffuse, vUv);
        }
    `
};

class ThermalVisionPass extends ShaderPass {
    constructor() {
        super(ThermalVisionShader);
        this.active = true;
    }

    addGui(gui) {}
}

export { ThermalVisionPass };
