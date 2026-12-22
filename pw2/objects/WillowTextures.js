import * as THREE from 'three';
import { seededRandom } from './LSystem.js';

const SIZE = 512;
let textures = null;

// bark, foliage and hanging strands of the willow, drawn in canvases
function getWillowTextures() {
    if (!textures) {
        textures = {
            barkMap: createTexture(SIZE, SIZE, drawBark, 3, 1),
            foliageMap: createTexture(SIZE, SIZE, drawFoliage, 2, 2),
            vineMap: createTexture(SIZE / 4, SIZE, drawStrand)
        };
    }
    return textures;
}

function createTexture(width, height, draw, repeatX = 1, repeatY = 1) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext('2d'), width, height, seededRandom(11));

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
    return texture;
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

// draws again on the other side what crosses the border, so the texture repeats without seams
function drawWrapped(width, height, margin, x, y, draw) {
    for (const dx of [-width, 0, width]) {
        for (const dy of [-height, 0, height]) {
            const px = x + dx;
            const py = y + dy;
            if (px > -margin && px < width + margin && py > -margin && py < height + margin) draw(px, py);
        }
    }
}

function drawFoliage(context, width, height, random) {
    context.fillStyle = 'hsl(88, 42%, 20%)';
    context.fillRect(0, 0, width, height);

    const count = 1100;
    for (let i = 0; i < count; i++) {
        const length = 45 + random() * 40;
        const leafWidth = 7 + random() * 5;
        const angle = Math.PI + (random() - 0.5) * 1.5;
        const lightness = 22 + 24 * i / count + random() * 8;
        const hue = 72 + random() * 16;
        drawWrapped(width, height, 90, random() * width, random() * height, (x, y) =>
            drawLeaf(context, x, y, length, leafWidth, angle, lightness, hue));
    }
}

function drawBark(context, width, height, random) {
    context.fillStyle = 'hsl(32, 20%, 36%)';
    context.fillRect(0, 0, width, height);

    for (let i = 0; i < 420; i++) {
        const length = 60 + random() * 160;
        const bend = (random() - 0.5) * 30;
        const dark = random() < 0.5;
        context.strokeStyle = dark
            ? `hsla(28, 25%, ${12 + random() * 10}%, 0.6)`
            : `hsla(36, 20%, ${44 + random() * 14}%, 0.5)`;
        context.lineWidth = 1.5 + random() * (dark ? 5 : 7);
        context.lineCap = 'round';
        drawWrapped(width, height, 230, random() * width, random() * height, (x, y) => {
            context.beginPath();
            context.moveTo(x, y);
            context.quadraticCurveTo(x + bend, y + length / 2, x, y + length);
            context.stroke();
        });
    }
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

export { getWillowTextures };
