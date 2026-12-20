import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

/**
 * night vision hud of the drone camera (last effect, after the tint and the lens dirt)
 *
 * the frame, the crosshair and the fixed marks are drawn once in a texture with the size of the screen,
 * so the circles stay round in any window. the shader puts that texture over the image of the previous
 * pass and darkens the corners, like the border of the screen of the camera
 */

// the hud texture is not drawn bigger than this (in pixels of height)
const MAX_HUD_HEIGHT = 1080;

const HudShader = {
    name: 'HudShader',

    uniforms: {
        tDiffuse: { value: null },
        tHud: { value: null },
        uAspect: { value: 1 },
        uColor: { value: new THREE.Color(0x9dffb0) },
        uOpacity: { value: 0.85 }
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
        uniform sampler2D tHud;
        uniform float uAspect;
        uniform vec3 uColor;
        uniform float uOpacity;

        varying vec2 vUv;

        // distance to a rectangle with round corners (negative inside)
        float roundBox(vec2 p, vec2 halfSize, float radius) {
            vec2 q = abs(p) - halfSize + radius;
            return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
        }

        void main() {
            vec3 color = texture2D(tDiffuse, vUv).rgb;

            // hud units: the height of the screen is 1, the width is the aspect
            vec2 p = vec2(vUv.x * uAspect, vUv.y);

            // dark border with round corners around the image
            float border = roundBox(p - vec2(uAspect, 1.0) * 0.5, vec2(uAspect, 1.0) * 0.5 - 0.015, 0.07);
            color *= mix(1.0, 0.12, smoothstep(-0.02, 0.0, border));

            float marks = texture2D(tHud, vUv).a * uOpacity;
            color = mix(color, uColor, marks);

            gl_FragColor = vec4(color, 1.0);
        }
    `
};

class HudPass extends ShaderPass {
    constructor() {
        super(HudShader);
        this.active = true;

        this.hudCanvas = document.createElement('canvas');
        this.hudTexture = new THREE.CanvasTexture(this.hudCanvas);
        this.hudTexture.colorSpace = THREE.NoColorSpace;
        this.hudTexture.generateMipmaps = false;
        this.hudTexture.minFilter = THREE.LinearFilter;
        // the textures are set after super, because ShaderPass clones the uniforms
        this.uniforms.tHud.value = this.hudTexture;

        this.setSize(window.innerWidth, window.innerHeight);
    }

    /**
     * called by the composer when the window changes, the hud is drawn again with the new aspect
     * @param {number} width
     * @param {number} height
     */
    setSize(width, height) {
        const scale = Math.min(1, MAX_HUD_HEIGHT / height);
        const canvasWidth = Math.max(1, Math.round(width * scale));
        const canvasHeight = Math.max(1, Math.round(height * scale));
        this.uniforms.uAspect.value = width / height;

        if (this.hudCanvas.width === canvasWidth && this.hudCanvas.height === canvasHeight) return;
        this.hudCanvas.width = canvasWidth;
        this.hudCanvas.height = canvasHeight;
        drawHudTexture(this.hudCanvas);
        // the size of the canvas changed, so the texture is created again on the gpu
        this.hudTexture.dispose();
        this.hudTexture.needsUpdate = true;
    }

    addGui(gui) {
        const folder = gui.addFolder('HUD');
        folder.add(this, 'active').name('enabled');
        folder.add(this.uniforms.uOpacity, 'value', 0, 1, 0.05).name('opacity');
        folder.addColor(this.uniforms.uColor, 'value').name('color');
    }

    dispose() {
        super.dispose();
        this.hudTexture.dispose();
    }
}

/**
 * frame of the hud: corners, crosshair, side brackets, ladder, compass and horizon
 * only the alpha is used (the colour is given in the shader), so everything is drawn in white
 * @param {HTMLCanvasElement} canvas
 */
function drawHudTexture(canvas) {
    const { width, height } = canvas;
    const context = canvas.getContext('2d');
    context.clearRect(0, 0, width, height);
    context.strokeStyle = 'white';
    context.fillStyle = 'white';
    context.lineCap = 'round';

    // everything is measured in fractions of the height, so the hud keeps its proportions
    const unit = height;
    const line = Math.max(1, unit * 0.0022);
    const margin = unit * 0.05;
    const cx = width / 2;
    const cy = height / 2;

    const stroke = (points) => {
        context.beginPath();
        context.moveTo(points[0], points[1]);
        for (let i = 2; i < points.length; i += 2) context.lineTo(points[i], points[i + 1]);
        context.stroke();
    };

    // corners of the frame
    context.lineWidth = line * 1.5;
    const corner = unit * 0.06;
    for (const [x, y, sx, sy] of [
        [margin, margin, 1, 1], [width - margin, margin, -1, 1],
        [margin, height - margin, 1, -1], [width - margin, height - margin, -1, -1]
    ]) {
        stroke([x, y + sy * corner, x, y, x + sx * corner, y]);
    }

    // crosshair: four lines with a gap in the middle, a dot and a broken circle
    context.lineWidth = line;
    const gap = unit * 0.014;
    const arm = unit * 0.045;
    stroke([cx - arm, cy, cx - gap, cy]);
    stroke([cx + gap, cy, cx + arm, cy]);
    stroke([cx, cy - arm, cx, cy - gap]);
    stroke([cx, cy + gap, cx, cy + arm]);
    context.beginPath();
    context.arc(cx, cy, line * 1.2, 0, Math.PI * 2);
    context.fill();
    const ring = unit * 0.07;
    for (let i = 0; i < 4; i++) {
        const start = i * Math.PI / 2 + 0.25;
        context.beginPath();
        context.arc(cx, cy, ring, start, start + Math.PI / 2 - 0.5);
        context.stroke();
    }

    // brackets on both sides of the crosshair
    const bracketX = unit * 0.3;
    const bracketY = unit * 0.12;
    const bracketEnd = unit * 0.02;
    for (const side of [-1, 1]) {
        const x = cx + side * bracketX;
        stroke([x - side * bracketEnd, cy - bracketY, x, cy - bracketY, x, cy + bracketY, x - side * bracketEnd, cy + bracketY]);
        for (let i = -2; i <= 2; i++) {
            if (i === 0) continue;
            const y = cy + i * bracketY / 3;
            stroke([x, y, x - side * bracketEnd * 0.5, y]);
        }
    }

    // ladder on the right, next to the speed
    const ladderX = width - margin - unit * 0.24;
    const ladderTop = cy - unit * 0.06;
    for (let i = 0; i <= 15; i++) {
        const y = ladderTop + i * unit * 0.014;
        stroke([ladderX, y, ladderX + unit * (i % 5 === 0 ? 0.03 : 0.015), y]);
    }

    // compass on the top left, the heading is written next to it
    const compassX = margin + unit * 0.1;
    const compassY = margin + unit * 0.1;
    const compassRadius = unit * 0.075;
    context.beginPath();
    context.arc(compassX, compassY, compassRadius, 0, Math.PI * 2);
    context.stroke();
    for (let degrees = 0; degrees < 360; degrees += 10) {
        const angle = THREE.MathUtils.degToRad(degrees);
        const inner = compassRadius * (degrees % 30 === 0 ? 0.82 : 0.9);
        stroke([
            compassX + Math.sin(angle) * inner, compassY - Math.cos(angle) * inner,
            compassX + Math.sin(angle) * compassRadius, compassY - Math.cos(angle) * compassRadius
        ]);
    }
    context.font = `bold ${Math.round(unit * 0.022)}px 'Courier New', monospace`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    const letters = compassRadius * 0.62;
    context.fillText('N', compassX, compassY - letters);
    context.fillText('E', compassX + letters, compassY);
    context.fillText('S', compassX, compassY + letters);
    context.fillText('W', compassX - letters, compassY);

    // artificial horizon on the bottom left, the altitude is written next to it
    const horizonX = margin + unit * 0.1;
    const horizonY = height - margin - unit * 0.12;
    const horizonRadius = unit * 0.08;
    context.beginPath();
    context.arc(horizonX, horizonY, horizonRadius, 0, Math.PI * 2);
    context.stroke();
    for (let i = -3; i <= 3; i++) {
        const half = horizonRadius * (i === 0 ? 0.95 : 0.3 - Math.abs(i) * 0.04);
        const y = horizonY + i * horizonRadius * 0.25;
        stroke([horizonX - half, y, horizonX + half, y]);
    }
    const wing = horizonRadius * 0.45;
    context.lineWidth = line * 1.5;
    stroke([horizonX - wing, horizonY + unit * 0.012, horizonX - wing * 0.35, horizonY + unit * 0.012,
        horizonX, horizonY + unit * 0.024, horizonX + wing * 0.35, horizonY + unit * 0.012, horizonX + wing, horizonY + unit * 0.012]);
}

export { HudPass };
