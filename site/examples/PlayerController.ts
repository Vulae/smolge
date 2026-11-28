import * as ECS from 'smol-ecs-ts';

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

class PlayerController {
    private readonly keysNew: Set<string> = new Set();
    private readonly keys: Set<string> = new Set();

    public constructor() {
        document.addEventListener('keydown', (ev) => {
            this.keysNew.add(ev.code);
            this.keys.add(ev.code);
        });
        document.addEventListener('keyup', (ev) => {
            this.keys.delete(ev.code);
        });
    }

    public isPressed(...keys: string[]): boolean {
        return keys.some((key) => this.keys.has(key));
    }

    public justPressed(...keys: string[]): boolean {
        return keys.some((key) => this.keysNew.has(key));
    }

    public static readonly SYSTEM_UPDATE_PLAYER_CONTROLLER = new ECS.System(
        [PlayerController],
        (controller) => {
            controller.keysNew.clear();
        }
    );
}

class Player {
    public static readonly SYSTEM_UPDATE_PLAYER = new ECS.System(
        [PlayerController, [Position, Sprite, Player]],
        (controller, entities) => {
            for (const entity of entities) {
                const [position, sprite, _] = entity.components;

                const SPEED: number = 0.1;
                if (controller.isPressed('KeyW', 'ArrowUp')) {
                    position.y -= SPEED;
                }
                if (controller.isPressed('KeyS', 'ArrowDown')) {
                    position.y += SPEED;
                }
                if (controller.isPressed('KeyA', 'ArrowLeft')) {
                    position.x -= SPEED;
                }
                if (controller.isPressed('KeyD', 'ArrowRight')) {
                    position.x += SPEED;
                }

                if (controller.justPressed('Space')) {
                    sprite.color = `hsl(${Math.random() * 360}deg, 100%, 50%)`;
                    sprite.shape = Math.random() > 0.5 ? 'circle' : 'square';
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
        update: [Player.SYSTEM_UPDATE_PLAYER, PlayerController.SYSTEM_UPDATE_PLAYER_CONTROLLER],
        render: [SYSTEM_RENDER_SETUP, Sprite.SYSTEM_RENDER_SPRITE]
    }
);

const canvas = document.querySelector('canvas')!;
const ctx = canvas.getContext('2d')!;
world.resourceSet(ctx);

world.resourceSet(new PlayerController());

world.entityCreate([new Position(0, 0), new Sprite(), new Player()]);

setInterval(() => {
    world.runStage('update');
}, 1000 / 30);

const render = () => {
    requestAnimationFrame(render);
    world.runStage('render');
};
render();
