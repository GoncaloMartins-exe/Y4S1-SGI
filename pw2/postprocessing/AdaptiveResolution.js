const MAX_PIXEL_RATIO = 1.5;
const MIN_PIXEL_RATIO = 0.7;
const STEP = 0.8;
const SLOW_FRAME = 24;          // ms, below ~42 fps
const FAST_FRAME = 18;          // ms, the resolution can go up again
const START_TIME = 4000;        // ms, the first frames load textures and compile shaders
const PAUSE = 300;              // ms, longer frames are the page loading or in the background
const SAMPLES = 60;
const MIN_GAIN = 0.9;           // the lowest resolution has to be at least 10% faster
const FAST_SAMPLES = 4;         // groups of fast frames before going up

// lowers the resolution when the computer can not keep a good framerate, and raises it when there is time left
class AdaptiveResolution {
    constructor(renderer) {
        this.renderer = renderer;
        this.enabled = true;
        this.startTime = null;
        this.lastTime = null;
        this.total = 0;
        this.frames = 0;
        this.reset();
    }

    get pixelRatio() {
        return this.renderer.getPixelRatio();
    }

    reset() {
        this.limit = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
        this.fastSamples = 0;
        this.raised = false;
        this.slowAverage = null;
        this.useless = false;
        this.renderer.setPixelRatio(this.limit);
    }

    update(time) {
        const elapsed = time - (this.lastTime ?? time);
        this.lastTime = time;
        this.startTime ??= time;
        if (!this.enabled || this.useless || time - this.startTime < START_TIME) return;
        if (elapsed <= 0 || elapsed > PAUSE) return;

        this.total += elapsed;
        this.frames++;
        if (this.frames < SAMPLES) return;

        const average = this.total / this.frames;
        this.total = 0;
        this.frames = 0;
        this.fastSamples = average < FAST_FRAME ? this.fastSamples + 1 : 0;

        if (average > SLOW_FRAME && this.pixelRatio <= MIN_PIXEL_RATIO) {
            // the resolution is not what makes it slow, so the image goes back to normal
            if (average > this.slowAverage * MIN_GAIN) {
                this.reset();
                this.useless = true;
            }
        } else if (average > SLOW_FRAME) {
            this.slowAverage ??= average;
            this.renderer.setPixelRatio(Math.max(this.pixelRatio * STEP, MIN_PIXEL_RATIO));
            // it was too much for this computer, so it does not try it again
            if (this.raised) this.limit = this.pixelRatio;
            this.raised = false;
        } else if (this.fastSamples >= FAST_SAMPLES && this.pixelRatio < this.limit) {
            this.renderer.setPixelRatio(Math.min(this.pixelRatio / STEP, this.limit));
            this.fastSamples = 0;
            this.raised = true;
            this.slowAverage = null;
        }
    }

    addGui(gui) {
        const folder = gui.addFolder('Performance');
        folder.add(this, 'enabled').name('auto resolution').onChange((enabled) => {
            if (!enabled) this.reset();
        });
        folder.add(this, 'pixelRatio').name('pixel ratio').decimals(2).listen().disable();
        folder.close();
    }
}

export { AdaptiveResolution };
