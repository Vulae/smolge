import { DEBUG_ATLAS, FrameInfo, Input, Sprites } from 'smolge';

const RENDER_SCALE: number = 64;

const canvas = document.querySelector('canvas')!;
const ctx = canvas.getContext('2d')!;

const frameInfo = new FrameInfo();

const controller = new Input<'up' | 'down' | 'left' | 'right' | 'change'>(
    {
        keyElement: document.body,
        pointerElement: canvas,
        autoRequestPointerLock: true
    },
    {
        KeyW: 'up',
        KeyS: 'down',
        KeyA: 'left',
        KeyD: 'right',
        ArrowUp: 'up',
        ArrowDown: 'down',
        ArrowLeft: 'left',
        ArrowRight: 'right',
        Space: 'change',
        MousePrimary: 'change'
    }
);

class Player {
    public x: number = 0;
    public y: number = 0;
    public sprite: Sprites<typeof DEBUG_ATLAS> = 'circle';

    public update(): void {
        const SPEED: number = 2.5;
        player.y -= Number(controller.isPressed('up')) * SPEED * frameInfo.dt;
        player.y += Number(controller.isPressed('down')) * SPEED * frameInfo.dt;
        player.x -= Number(controller.isPressed('left')) * SPEED * frameInfo.dt;
        player.x += Number(controller.isPressed('right')) * SPEED * frameInfo.dt;

        if (controller.isPointerLocked()) {
            player.x += controller.dx / RENDER_SCALE;
            player.y += controller.dy / RENDER_SCALE;
        }

        if (controller.justPressed('change')) {
            const sprites = Object.keys(DEBUG_ATLAS.sprites) as Sprites<typeof DEBUG_ATLAS>[];
            player.sprite = sprites[Math.floor(Math.random() * sprites.length)]!;
        }
    }

    public render(): void {
        DEBUG_ATLAS.sprite(ctx, player.sprite, player.x, player.y);
    }
}

const player = new Player();

const render = () => {
    // Init
    frameInfo.startFrame();
    controller.update();

    // Update player
    player.update();

    // Init ctx
    if (canvas.width != canvas.clientWidth || canvas.height != canvas.clientHeight) {
        ctx.canvas.width = ctx.canvas.clientWidth;
        ctx.canvas.height = ctx.canvas.clientHeight;
    }

    ctx.reset();
    ctx.imageSmoothingEnabled = false;
    ctx.scale(RENDER_SCALE, RENDER_SCALE);

    // Render player
    player.render();

    // Debug
    controller.render(ctx);
    frameInfo.render(ctx);

    // Next frame
    requestAnimationFrame(render);
};
render();
