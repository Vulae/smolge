import { DEBUG_ATLAS, ECS, Input, Sprites, FrameInfo } from 'smolge';

class Position {
    public x: number;
    public y: number;
    public constructor(x: number, y: number) {
        this.x = x;
        this.y = y;
    }
}

class Sprite {
    public sprite: Sprites<typeof DEBUG_ATLAS>;
    public constructor(sprite: Sprites<typeof DEBUG_ATLAS>) {
        this.sprite = sprite;
    }

    public static readonly SYSTEM_RENDER_SPRITE = new ECS.System(
        [CanvasRenderingContext2D, [Position, Sprite]],
        (ctx, entities) => {
            for (const entity of entities) {
                const [position, sprite] = entity.components;
                ctx.save();
                ctx.translate(position.x, position.y);
                DEBUG_ATLAS.sprite(ctx, sprite.sprite);
                ctx.restore();
            }
        }
    );
}

const RENDER_SCALE: number = 64;

class PlayerInput extends Input<'up' | 'down' | 'left' | 'right' | 'change'> {}

class Player {
    public static readonly SYSTEM_UPDATE_PLAYER = new ECS.System(
        [FrameInfo, PlayerInput, [Position, Sprite, Player]],
        (frameInfo, controller, entities) => {
            for (const entity of entities) {
                const [position, sprite, _] = entity.components;

                const SPEED: number = 2.5;
                position.y -= Number(controller.isPressed('up')) * SPEED * frameInfo.dt;
                position.y += Number(controller.isPressed('down')) * SPEED * frameInfo.dt;
                position.x -= Number(controller.isPressed('left')) * SPEED * frameInfo.dt;
                position.x += Number(controller.isPressed('right')) * SPEED * frameInfo.dt;

                if (controller.isPointerLocked()) {
                    position.x += controller.dx / RENDER_SCALE;
                    position.y += controller.dy / RENDER_SCALE;
                }

                if (controller.justPressed('change')) {
                    const sprites = Object.keys(DEBUG_ATLAS.sprites) as Sprites<
                        typeof DEBUG_ATLAS
                    >[];
                    sprite.sprite = sprites[Math.floor(Math.random() * sprites.length)]!;
                }
            }
        }
    );
}

const SYSTEM_RENDER_SETUP = new ECS.System([CanvasRenderingContext2D], (ctx) => {
    const canvas = ctx.canvas;
    if (canvas.width != canvas.clientWidth || canvas.height != canvas.clientHeight) {
        ctx.canvas.width = ctx.canvas.clientWidth;
        ctx.canvas.height = ctx.canvas.clientHeight;
    }

    ctx.reset();
    ctx.imageSmoothingEnabled = false;
    ctx.scale(RENDER_SCALE, RENDER_SCALE);
});

const world = new ECS.World(
    {
        safetyChecks: true
    },
    {
        render: [
            new ECS.System([FrameInfo, PlayerInput], (frameInfo, input) => {
                frameInfo.startFrame();
                input.update();
            }),

            Player.SYSTEM_UPDATE_PLAYER,

            SYSTEM_RENDER_SETUP,
            Sprite.SYSTEM_RENDER_SPRITE,

            new ECS.System(
                [CanvasRenderingContext2D, FrameInfo, PlayerInput],
                (ctx, input, frameInfo) => {
                    input.render(ctx);
                    frameInfo.render(ctx);
                }
            )
        ]
    }
);

const canvas = document.querySelector('canvas')!;
const ctx = canvas.getContext('2d')!;
world.resourceSet(ctx);

world.resourceSet(new FrameInfo());

world.resourceSet(
    new PlayerInput(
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
    )
);

world.entityCreate([new Position(0, 0), new Sprite('circle'), new Player()]);

const render = () => {
    world.runStage('render');
    requestAnimationFrame(render);
};
render();
