import { ECS, Input } from 'smolge';

class Position {
    public x: number;
    public y: number;
    public constructor(x: number, y: number) {
        this.x = x;
        this.y = y;
    }
}

class Sprite {
    public color: string;
    public shape: 'square' | 'circle';
    public constructor(color: string = 'blue', shape: 'square' | 'circle' = 'circle') {
        this.color = color;
        this.shape = shape;
    }

    public render(ctx: CanvasRenderingContext2D): void {
        ctx.fillStyle = this.color;
        if (this.shape == 'square') {
            ctx.fillRect(0, 0, 1, 1);
        } else if (this.shape == 'circle') {
            ctx.beginPath();
            ctx.arc(0.5, 0.5, 0.5, 0, 2 * Math.PI);
            ctx.fill();
        }
    }

    public static readonly SYSTEM_RENDER_SPRITE = new ECS.System(
        [CanvasRenderingContext2D, [Position, Sprite]],
        (ctx, entities) => {
            for (const entity of entities) {
                const [position, sprite] = entity.components;
                ctx.save();
                ctx.translate(position.x, position.y);
                sprite.render(ctx);
                ctx.restore();
            }
        }
    );
}

class PlayerInput extends Input<'up' | 'down' | 'left' | 'right' | 'space'> {}

class Player {
    public static readonly SYSTEM_UPDATE_PLAYER = new ECS.System(
        [PlayerInput, [Position, Sprite, Player]],
        (controller, entities) => {
            for (const entity of entities) {
                const [position, sprite, _] = entity.components;

                const SPEED: number = 0.1;
                if (controller.isPressed('up')) {
                    position.y -= SPEED;
                }
                if (controller.isPressed('down')) {
                    position.y += SPEED;
                }
                if (controller.isPressed('left')) {
                    position.x -= SPEED;
                }
                if (controller.isPressed('right')) {
                    position.x += SPEED;
                }

                if (controller.justPressed('space')) {
                    sprite.color = `hsl(${Math.random() * 360}deg, 100%, 50%)`;
                    sprite.shape = Math.random() > 0.5 ? 'circle' : 'square';
                }

                if (controller.justReleased('space')) {
                    sprite.color = 'blue';
                    sprite.shape = 'circle';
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

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'black';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.scale(32, 32);
});

const world = new ECS.World(
    {
        safetyChecks: true
    },
    {
        update: [
            Player.SYSTEM_UPDATE_PLAYER,
            new ECS.System([PlayerInput], (input) => {
                input.update();
            })
        ],
        render: [SYSTEM_RENDER_SETUP, Sprite.SYSTEM_RENDER_SPRITE]
    }
);

const canvas = document.querySelector('canvas')!;
const ctx = canvas.getContext('2d')!;
world.resourceSet(ctx);

world.resourceSet(
    new PlayerInput(
        {
            keyElement: document.body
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
            Space: 'space'
        }
    )
);

world.entityCreate([new Position(0, 0), new Sprite(), new Player()]);

setInterval(() => {
    world.runStage('update');
}, 1000 / 30);

const render = () => {
    requestAnimationFrame(render);
    world.runStage('render');
};
render();
