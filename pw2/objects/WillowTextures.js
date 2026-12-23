import * as THREE from 'three';
import { seededRandom } from './LSystem.js';

const WIDTH = 128;
const HEIGHT = 512;
let vineMap = null;

function getWillowVineMap() {
    if (vineMap) return vineMap;

    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    drawStrand(canvas.getContext('2d'), WIDTH, HEIGHT, seededRandom(11));

    vineMap = new THREE.CanvasTexture(canvas);
    vineMap.colorSpace = THREE.SRGBColorSpace;
    vineMap.wrapT = THREE.RepeatWrapping;
    return vineMap;
}

function drawLeaf(context, x, y, length, width, angle, lightness, hue = 78) {
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    context.fillStyle = `hsl(${hue}, 48%, ${lightness}%)`;
    context.beginPath();
    context.moveTo(0, 0);
    context.quadraticCurveTo(width, -length * 0.4, 0, -length);
    context.quadraticCurveTo(-width, -length * 0.4, 0, 0);
    context.fill();
    context.strokeStyle = `hsl(${hue - 8}, 45%, ${lightness + 14}%)`;
    context.lineWidth = 1.2;
    context.beginPath();
    context.moveTo(0, 0);
    context.lineTo(0, -length * 0.9);
    context.stroke();
    context.restore();
}

// stem with narrow leaves on both sides, on a transparent background
function drawStrand(context, width, height, random) {
    context.strokeStyle = 'hsl(60, 38%, 30%)';
    context.lineWidth = 7;
    context.beginPath();
    context.moveTo(width / 2, 0);
    context.lineTo(width / 2, height);
    context.stroke();

    const leaves = 22;
    for (let i = 0; i < leaves; i++) {
        const side = i % 2 ? 1 : -1;
        const angle = side * (0.4 + random() * 0.3);
        const length = 85 + random() * 25;
        const lightness = 34 + random() * 18;
        const y = i / leaves * height;
        for (const dy of [0, height]) drawLeaf(context, width / 2, y + dy, length, 17, angle, lightness);
    }
}

export { getWillowVineMap };
