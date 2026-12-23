import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

/**
 * night vision hud of the drone camera (last effect, after the tint and the lens dirt)
 *
 * the frame, the crosshair and the fixed marks are drawn once in a texture with the size of the screen,
 * so the circles stay round in any window. the shader puts that texture over the image of the previous
 * pass and darkens the corners, like the border of the screen of the camera
 *
 * the text is not html: the font is a spritesheet (one cell per character) and a small texture keeps
 * the code of each character of each line. for each pixel inside a line the shader finds the character
 * and reads its cell of the spritesheet. the lines are written again when the drone moves (update)
 *
 * coordinates: the centre of the terrain is at the reference below, one unit is one metre,
 * the north is -Z and the east is +X. the altitude is the height above y = 0
 */

// the hud texture is not drawn bigger than this (in pixels of height)
const MAX_HUD_HEIGHT = 1080;

// spritesheet: ascii 32 (space) to 126 and the degree sign at the end, 16 cells per row
const FONT_CHARACTERS = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('') + '°';
const FONT_COLUMNS = 16;
const FONT_ROWS = Math.ceil(FONT_CHARACTERS.length / FONT_COLUMNS);
const FONT_CELL_WIDTH = 40;
const FONT_CELL_HEIGHT = 64;
const CHARACTER_ASPECT = FONT_CELL_WIDTH / FONT_CELL_HEIGHT;

// size of the texture with the text
const MAX_LINES = 11;
// the last lines (species survey) have a dark background, because they are over the middle of the image
const SURVEY_LINES = 3;
const MAX_LINE_LENGTH = 24;

/**
 * lines of text in hud units (the height of the screen is 1), y is the bottom of the line
 * x is measured from the side given by align (left, right or the centre of the screen)
 * middle puts the centre of the text there
 */
const TEXT_LINES = [
    { name: 'latitude', align: 'left', x: 0.25, y: 0.9, size: 0.032 },
    { name: 'longitude', align: 'left', x: 0.25, y: 0.86, size: 0.032 },
    { name: 'heading', align: 'left', x: 0.25, y: 0.82, size: 0.032 },
    { name: 'altitude', align: 'left', x: 0.25, y: 0.155, size: 0.032 },
    { name: 'ground', align: 'centre', x: 0.32, y: 0.53, size: 0.026 },
    { name: 'speed', align: 'right', x: 0.08, y: 0.3, size: 0.03 },
    { name: 'vertical', align: 'right', x: 0.08, y: 0.26, size: 0.03 },
    { name: 'lights', align: 'right', x: 0.08, y: 0.07, size: 0.026 },
    { name: 'target', align: 'middle', x: 0, y: 0.355, size: 0.03 },
    { name: 'scan', align: 'middle', x: 0, y: 0.315, size: 0.026 },
    { name: 'survey', align: 'middle', x: 0, y: 0.07, size: 0.03 }
];

// seconds to follow a change of the vertical speed (it is noisy from one frame to the next)
const VERTICAL_SPEED_TIME = 0.3;

// centre of the terrain (feup), in degrees
const REFERENCE_LATITUDE = 41 + 10.66 / 60;
const REFERENCE_LONGITUDE = -(8 + 35.74 / 60);
// one minute of latitude is one nautical mile
const METRES_PER_MINUTE = 1852;

const _position = new THREE.Vector3();
const _ground = new THREE.Vector3();

const HudShader = {
    name: 'HudShader',

    defines: {
        MAX_LINES,
        SURVEY_LINES,
        FONT_COLUMNS: FONT_COLUMNS.toFixed(1),
        FONT_ROWS: FONT_ROWS.toFixed(1),
        CHARACTER_ASPECT: CHARACTER_ASPECT.toFixed(4)
    },

    uniforms: {
        tDiffuse: { value: null },
        tHud: { value: null },
        tFont: { value: null },
        tText: { value: null },
        // x, y, height of the characters and number of characters of each line
        uLines: { value: Array.from({ length: MAX_LINES }, () => new THREE.Vector4()) },
        uAspect: { value: 1 },
        uColor: { value: new THREE.Color(0x9dffb0) },
        uOpacity: { value: 0.85 },
        uScan: { value: 0 }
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
        uniform sampler2D tFont;
        uniform sampler2D tText;
        uniform vec4 uLines[MAX_LINES];
        uniform float uAspect;
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform float uScan;

        varying vec2 vUv;

        // alpha of the text at the point p (in hud units)
        float text(vec2 p) {
            float alpha = 0.0;
            for (int i = 0; i < MAX_LINES; i++) {
                vec4 line = uLines[i];
                // position inside the line, in characters
                vec2 local = (p - line.xy) / vec2(line.z * CHARACTER_ASPECT, line.z);
                if (local.x < 0.0 || local.x >= line.w || local.y < 0.0 || local.y >= 1.0) continue;

                // index of the character in the spritesheet, kept in the red channel of the text texture
                float index = floor(texelFetch(tText, ivec2(int(local.x), i), 0).r * 255.0 + 0.5);
                vec2 cell = vec2(mod(index, FONT_COLUMNS), floor(index / FONT_COLUMNS));
                // the first row of cells is at the top of the spritesheet
                vec2 uv = vec2((cell.x + fract(local.x)) / FONT_COLUMNS, 1.0 - (cell.y + 1.0 - local.y) / FONT_ROWS);
                alpha = max(alpha, texture2D(tFont, uv).a);
            }
            return alpha;
        }

        float textBackground(vec2 p) {
            for (int i = MAX_LINES - SURVEY_LINES; i < MAX_LINES; i++) {
                vec4 line = uLines[i];
                vec2 size = vec2(line.w * CHARACTER_ASPECT, 1.0) * line.z;
                vec2 border = vec2(0.012, 0.004);
                if (line.w > 0.0 && all(greaterThan(p, line.xy - border)) && all(lessThan(p, line.xy + size + border))) return 1.0;
            }
            return 0.0;
        }

        // ring around the crosshair that closes while a species is scanned
        float scanRing(vec2 p) {
            float turn = atan(-p.x, -p.y) / 6.28318531 + 0.5;
            return step(turn, uScan) * step(0.0001, uScan) * smoothstep(0.003, 0.0015, abs(length(p) - 0.085));
        }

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

            color *= 1.0 - 0.65 * textBackground(p);

            float marks = max(texture2D(tHud, vUv).a, text(p));
            marks = max(marks, scanRing(p - vec2(uAspect, 1.0) * 0.5)) * uOpacity;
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

        this.fontTexture = createFontSpritesheet();
        this.uniforms.tFont.value = this.fontTexture;

        // one row per line, one texel per character (index of the cell in the red channel)
        this.textData = new Uint8Array(MAX_LINE_LENGTH * MAX_LINES * 4);
        this.textTexture = new THREE.DataTexture(this.textData, MAX_LINE_LENGTH, MAX_LINES);
        this.textTexture.needsUpdate = true;
        this.uniforms.tText.value = this.textTexture;
        this.lineTexts = TEXT_LINES.map(() => '');

        // the vertical speed comes from the altitude of the last frame
        this.lastAltitude = null;
        this.lastTime = 0;
        this.verticalSpeed = 0;

        this.setSize(window.innerWidth, window.innerHeight);
    }

    /**
     * writes the state of the drone on the hud (called every frame)
     * @param {THREE.Object3D} drone
     * @param {Terrain} terrain
     * @param {SpeciesSurvey} survey
     * @param {boolean} thermal true while the thermal camera is on
     */
    update(drone, terrain, survey, thermal = false) {
        // the old html hud has the same information, so it is hidden while this one is on the screen
        const oldHud = document.getElementById('hud');
        if (oldHud) oldHud.style.display = this.enabled && this.active ? 'none' : '';

        drone.getWorldPosition(_position);

        const time = performance.now() / 1000;
        if (this.lastAltitude !== null && time > this.lastTime) {
            const delta = time - this.lastTime;
            const speed = (_position.y - this.lastAltitude) / delta;
            this.verticalSpeed += (speed - this.verticalSpeed) * (1 - Math.exp(-delta / VERTICAL_SPEED_TIME));
        }
        this.lastAltitude = _position.y;
        this.lastTime = time;

        // height of the terrain under the drone (getHeightAt works in terrain space)
        terrain.worldToLocal(_ground.copy(_position));
        _ground.y = terrain.getHeightAt(_ground.x, _ground.z);
        terrain.localToWorld(_ground);

        const latitude = REFERENCE_LATITUDE - _position.z / METRES_PER_MINUTE / 60;
        const metresPerMinuteEast = METRES_PER_MINUTE * Math.cos(THREE.MathUtils.degToRad(REFERENCE_LATITUDE));
        const longitude = REFERENCE_LONGITUDE + _position.x / metresPerMinuteEast / 60;

        // drone.heading is 0 facing +X (east) and grows towards -Z (north), the compass grows clockwise from the north
        const compass = THREE.MathUtils.euclideanModulo(90 - THREE.MathUtils.radToDeg(drone.heading ?? 0), 360);
        const vertical = Math.abs(this.verticalSpeed) < 0.05 ? 0 : this.verticalSpeed;

        const { target, status, total, progress } = survey.getHudState();
        this.uniforms.uScan.value = progress;

        this.setLines({
            latitude: formatCoordinate(latitude, 2, 'N', 'S'),
            longitude: formatCoordinate(longitude, 3, 'E', 'W'),
            heading: `HDG ${String(Math.round(compass) % 360).padStart(3, '0')}°`,
            altitude: `ALT ${_position.y.toFixed(1)}m`,
            ground: `AGL ${(_position.y - _ground.y).toFixed(1)}m`,
            speed: `SPD ${Math.abs(drone.speed ?? 0).toFixed(1)} m/s`,
            vertical: `VS ${vertical.toFixed(1)} m/s`,
            lights: (thermal ? 'THERMAL  ' : '') + (drone.lightsOn ? 'IR AUX ON' : 'IR AUX OFF'),
            target,
            scan: status,
            survey: total
        });
    }

    /**
     * puts the text of the lines in the text texture, only if something changed
     * @param {Object} texts text of each line, by name
     */
    setLines(texts) {
        let changed = false;
        TEXT_LINES.forEach((line, i) => {
            const text = (texts[line.name] ?? '').slice(0, MAX_LINE_LENGTH);
            if (text === this.lineTexts[i]) return;
            this.lineTexts[i] = text;
            changed = true;

            for (let column = 0; column < MAX_LINE_LENGTH; column++) {
                // characters outside of the spritesheet are shown as spaces
                const index = FONT_CHARACTERS.indexOf(text[column] ?? ' ');
                this.textData[(i * MAX_LINE_LENGTH + column) * 4] = Math.max(index, 0);
            }
        });
        if (!changed) return;
        this.textTexture.needsUpdate = true;
        this.placeLines();
    }

    /**
     * position of each line on the screen, it depends on the aspect and on the length of the text
     */
    placeLines() {
        const aspect = this.uniforms.uAspect.value;
        TEXT_LINES.forEach((line, i) => {
            const length = this.lineTexts[i].length;
            const width = length * line.size * CHARACTER_ASPECT;
            let x = line.x;
            if (line.align === 'right') x = aspect - line.x - width;
            else if (line.align === 'centre') x = aspect / 2 + line.x;
            else if (line.align === 'middle') x = (aspect - width) / 2 + line.x;
            this.uniforms.uLines.value[i].set(x, line.y, line.size, length);
        });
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
        if (this.lineTexts) this.placeLines();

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
        this.fontTexture.dispose();
        this.textTexture.dispose();
    }
}

/**
 * @param {number} degrees
 * @param {number} digits digits of the degrees (2 for the latitude, 3 for the longitude)
 * @param {string} positive hemisphere when the value is positive
 * @param {string} negative hemisphere when the value is negative
 * @returns {string} degrees and minutes, e.g. 41°10.660'N
 */
function formatCoordinate(degrees, digits, positive, negative) {
    const absolute = Math.abs(degrees);
    let whole = Math.floor(absolute);
    let minutes = (absolute - whole) * 60;
    // the rounding of the minutes can give 60.000
    if (minutes >= 59.9995) {
        whole += 1;
        minutes = 0;
    }
    const minutesText = minutes.toFixed(3).padStart(6, '0');
    return `${String(whole).padStart(digits, '0')}°${minutesText}'${degrees >= 0 ? positive : negative}`;
}

/**
 * spritesheet with the font of the hud: white characters on a transparent background
 * @returns {THREE.CanvasTexture}
 */
function createFontSpritesheet() {
    const canvas = document.createElement('canvas');
    canvas.width = FONT_COLUMNS * FONT_CELL_WIDTH;
    canvas.height = FONT_ROWS * FONT_CELL_HEIGHT;
    const context = canvas.getContext('2d');
    context.fillStyle = 'white';
    context.font = `bold ${Math.round(FONT_CELL_HEIGHT * 0.78)}px 'Courier New', monospace`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';

    [...FONT_CHARACTERS].forEach((character, i) => {
        const column = i % FONT_COLUMNS;
        const row = Math.floor(i / FONT_COLUMNS);
        context.fillText(character, (column + 0.5) * FONT_CELL_WIDTH, (row + 0.5) * FONT_CELL_HEIGHT);
    });

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.NoColorSpace;
    // without mipmaps, the jumps between cells would make the gpu choose the smallest mipmap at the edges
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    return texture;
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
