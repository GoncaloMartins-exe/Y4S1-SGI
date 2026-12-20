import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

/**
 * EffectComposer pass that overlays lens dirt, fine scratches and condensation.
 * The texture is generated locally so the effect does not depend on remote assets.
 */
class LensDirtPass extends ShaderPass {
    constructor({ intensity = 1, texture = null } = {}) {
        const ownsTexture = texture === null;
        const lensTexture = texture ?? createLensDirtTexture();
        super({
            uniforms: {
                tDiffuse: { value: null },
                tLensDirt: { value: lensTexture },
                uResolution: { value: new THREE.Vector2(1, 1) },
                uIntensity: { value: intensity },
                uScratchOpacity: { value: 0.10 },
                uCondensationOpacity: { value: 0.15 }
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
                uniform sampler2D tLensDirt;
                uniform vec2 uResolution;
                uniform float uIntensity;
                uniform float uScratchOpacity;
                uniform float uCondensationOpacity;
                varying vec2 vUv;

                void main() {
                    vec4 base = texture2D(tDiffuse, vUv);
                    vec3 lens = texture2D(tLensDirt, vUv).rgb;
                    float dirt = lens.r;
                    float scratches = lens.g;
                    float condensation = lens.b;

                    vec2 blurStep = 1.35 / uResolution;
                    vec3 fogBlur = (
                        texture2D(tDiffuse, vUv + vec2(blurStep.x, 0.0)).rgb +
                        texture2D(tDiffuse, vUv - vec2(blurStep.x, 0.0)).rgb +
                        texture2D(tDiffuse, vUv + vec2(0.0, blurStep.y)).rgb +
                        texture2D(tDiffuse, vUv - vec2(0.0, blurStep.y)).rgb
                    ) * 0.25;

                    vec3 color = mix(base.rgb, fogBlur, condensation * uCondensationOpacity * uIntensity);
                    color *= 1.0 - dirt * 0.32 * uIntensity;
                    color += vec3(0.72, 0.82, 0.86) * scratches * uScratchOpacity * uIntensity;
                    color += vec3(0.78, 0.88, 0.92) * condensation * 0.12 * uIntensity;
                    gl_FragColor = vec4(color, base.a);
                }
            `,
        });
        // Keep the supplied/generated texture itself; ShaderPass clones uniforms.
        this.uniforms.tLensDirt.value = lensTexture;
        this.ownsTexture = ownsTexture;
        this.active = true;
    }

    addGui(gui) {
        const folder = gui.addFolder('Lens Scratches');
        folder.add(this, 'active').name('enabled');
        folder.add(this.uniforms.uIntensity, 'value', 0, 5, 0.1).name('intensity');
    }

    setSize(width, height) {
        this.uniforms.uResolution.value.set(width, height);
    }

    dispose() {
        super.dispose();
        if (this.ownsTexture) this.uniforms.tLensDirt.value?.dispose();
    }
}

/** Creates an RGBA texture whose red, green and blue channels encode dirt, scratches and fog. */
function createLensDirtTexture(size = 512) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const context = canvas.getContext('2d');
    context.fillStyle = 'black';
    context.fillRect(0, 0, size, size);

    // Smudges and dirt patches in the red channel.
    for (let i = 0; i < 95; i++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        const radius = 2 + Math.random() * 22;
        const alpha = 0.08 + Math.random() * 0.32;
        const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
        gradient.addColorStop(0, `rgba(255,0,0,${alpha})`);
        gradient.addColorStop(1, 'rgba(255,0,0,0)');
        context.fillStyle = gradient;
        context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }

    // Thin lens scratches in the green channel.
    for (let i = 0; i < 30; i++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        const length = 8 + Math.random() * 75;
        const angle = (Math.random() - 0.5) * 0.65;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
        context.lineWidth = 0.5 + Math.random() * 1.2;
        context.strokeStyle = `rgba(0,255,0,${0.18 + Math.random() * 0.55})`;
        context.stroke();
    }

    // Faint condensation rings and soft patches in the blue channel.
    for (let i = 0; i < 10; i++) {
        const x = Math.random() * size;
        const y = Math.random() * size;
        const radius = 3 + Math.random() * 28;
        context.beginPath();
        context.ellipse(x, y, radius * (0.65 + Math.random() * 0.7), radius, Math.random() * Math.PI, 0, Math.PI * 2);
        context.fillStyle = `rgba(0,0,255,${0.06 + Math.random() * 0.2})`;
        context.fill();
        context.lineWidth = 1;
        context.strokeStyle = `rgba(0,0,255,${0.08 + Math.random() * 0.24})`;
        context.stroke();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.NoColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.needsUpdate = true;
    return texture;
}

export { LensDirtPass, createLensDirtTexture };
