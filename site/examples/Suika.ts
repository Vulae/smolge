// TODO: Clean this all up! it is all pretty trash and rushed together.

import { Collision, Convex, ECS, FrameInfo, Input, Motion, Physics, Transform, Vec2 } from 'smolge';

const GRAVITY = 1000;
const PHYSICS_STEPS = 4;
const PHYSICS_COLLISION_SUBSTEPS = 2;

abstract class Shape {
    public static contact(
        a: Shape,
        aPos: Transform,
        b: Shape,
        bPos: Transform,
        __swap: boolean = false
    ): Collision | null {
        let res: undefined | Collision | null = undefined;
        if (a instanceof Suika) {
            if (b instanceof Suika) {
                res = Collision.intersectCircleCircle(aPos.pos, a.radius(), bPos.pos, b.radius());
            } else if (b instanceof Wall) {
                res = Collision.intersectCircleConvex(
                    aPos.pos,
                    a.radius(),
                    b.convex(),
                    bPos.pos,
                    bPos.angle
                );
            }
        }
        if (res !== undefined) {
            if (res === null) return null;
            return __swap ? res.invert() : res;
        }
        if (__swap) {
            throw new Error(`Contact ${b.constructor.name} ${a.constructor.name} not implemented`);
        }
        return Shape.contact(b, bPos, a, aPos, true);
    }

    public interia(_mass: number): number {
        return 0;
    }
}

enum SuikaType {
    Cherry,
    Strawberry,
    Grape,
    Dekopon,
    Persimmon,
    Apple,
    Pear,
    Peach,
    Pineapple,
    Melon,
    Watermelon,
    Blueberry
}

function nextSuikaType(type: SuikaType): SuikaType | null {
    return {
        [SuikaType.Cherry]: SuikaType.Strawberry,
        [SuikaType.Strawberry]: SuikaType.Grape,
        [SuikaType.Grape]: SuikaType.Dekopon,
        [SuikaType.Dekopon]: SuikaType.Persimmon,
        [SuikaType.Persimmon]: SuikaType.Apple,
        [SuikaType.Apple]: SuikaType.Pear,
        [SuikaType.Pear]: SuikaType.Peach,
        [SuikaType.Peach]: SuikaType.Pineapple,
        [SuikaType.Pineapple]: SuikaType.Melon,
        [SuikaType.Melon]: SuikaType.Watermelon,
        [SuikaType.Watermelon]: SuikaType.Blueberry,
        [SuikaType.Blueberry]: null
    }[type];
}

class Suika extends Shape {
    public type: SuikaType;
    public constructor(type: SuikaType) {
        super();
        this.type = type;
    }

    public radius(): number {
        return (
            {
                [SuikaType.Cherry]: 1.5,
                [SuikaType.Strawberry]: 2,
                [SuikaType.Grape]: 3,
                [SuikaType.Dekopon]: 4,
                [SuikaType.Persimmon]: 5,
                [SuikaType.Apple]: 6,
                [SuikaType.Pear]: 8,
                [SuikaType.Peach]: 10,
                [SuikaType.Pineapple]: 14,
                [SuikaType.Melon]: 18,
                [SuikaType.Watermelon]: 24,
                [SuikaType.Blueberry]: 1
            }[this.type] * 10
        );
    }

    public mass(): number {
        return Math.PI * this.radius() ** 2;
    }

    public interia(): number {
        return 0.5 * this.mass() * this.radius() ** 2;
    }

    public color(): string {
        return {
            [SuikaType.Cherry]: 'red',
            [SuikaType.Strawberry]: 'pink',
            [SuikaType.Grape]: 'purple',
            [SuikaType.Dekopon]: 'lightorange',
            [SuikaType.Persimmon]: 'orange',
            [SuikaType.Apple]: 'red',
            [SuikaType.Pear]: 'yellow',
            [SuikaType.Peach]: 'pink',
            [SuikaType.Pineapple]: 'yellow',
            [SuikaType.Melon]: 'lightgreen',
            [SuikaType.Watermelon]: 'green',
            [SuikaType.Blueberry]: 'blue'
        }[this.type];
    }

    public render(ctx: CanvasRenderingContext2D): void {
        const radius = this.radius();
        ctx.strokeStyle = this.color();
        ctx.beginPath();
        ctx.arc(0, 0, this.radius(), 0, 2 * Math.PI);
        ctx.moveTo(0, 0);
        ctx.lineTo(radius, 0);
        ctx.stroke();
    }
}

class Wall extends Shape {
    public size: Vec2 = new Vec2();
    public side: 'bottom' | 'top' | 'left' | 'right';
    public constructor(side: 'bottom' | 'top' | 'left' | 'right') {
        super();
        this.side = side;
    }

    public convex(): Convex {
        return new Convex([
            Vec2.mul(this.size, new Vec2(-0.5, -0.5)),
            Vec2.mul(this.size, new Vec2(0.5, -0.5)),
            Vec2.mul(this.size, new Vec2(0.5, 0.5)),
            Vec2.mul(this.size, new Vec2(-0.5, 0.5))
        ]);
    }
}

class GameInput extends Input<'click'> {
    public nextType: SuikaType = SuikaType.Cherry;
}

const SYSTEM_FRAME_START = new ECS.System(
    [FrameInfo, GameInput, CanvasRenderingContext2D],
    (frame, input, ctx) => {
        frame.startFrame();
        input.update();

        const canvas = ctx.canvas;
        if (canvas.width != canvas.clientWidth || canvas.height != canvas.clientHeight) {
            ctx.canvas.width = ctx.canvas.clientWidth;
            ctx.canvas.height = ctx.canvas.clientHeight;
        }
        ctx.reset();
    }
);

const SYSTEM_INIT_WALLS = new ECS.System(
    [CanvasRenderingContext2D, [Transform, Wall]],
    (ctx, boxes) => {
        const SIZE = 100000;
        const PAD = -10;
        const width = ctx.canvas.width;
        const height = ctx.canvas.height;
        for (const [pos, wall] of boxes.components()) {
            pos.pos.x = width / 2;
            pos.pos.y = height / 2;
            wall.size.x = SIZE;
            wall.size.y = SIZE;
            switch (wall.side) {
                case 'bottom':
                    pos.pos.y = height + wall.size.y / 2 + PAD;
                    break;
                case 'top':
                    pos.pos.y = -wall.size.y / 2 - PAD;
                    break;
                case 'left':
                    pos.pos.x = -wall.size.x / 2 - PAD;
                    break;
                case 'right':
                    pos.pos.x = width + wall.size.x / 2 + PAD;
                    break;
            }
        }
    }
);

const SYSTEM_PHYSICS = new ECS.System(
    [ECS.World, FrameInfo, Physics, [Suika, Transform, Motion], [Wall, Transform]],
    (world, frame, physics, suikas, walls) => {
        const DT = frame.dt / PHYSICS_STEPS;
        for (let iter1 = 0; iter1 < PHYSICS_STEPS; iter1++) {
            for (const [_, pos, vel] of suikas.components()) {
                pos.angle += vel.angleVel * DT;
                vel.vel.addScalar(new Vec2(0, GRAVITY), DT);
                pos.pos.addScalar(vel.vel, DT);
            }

            outer: for (let iter2 = 0; iter2 < PHYSICS_COLLISION_SUBSTEPS; iter2++) {
                for (const [sWall, sPos] of walls.components()) {
                    for (const [dSuika, dPos, dVel] of suikas.components()) {
                        const contact = Shape.contact(sWall, sPos, dSuika, dPos);
                        if (!contact) continue;
                        physics.resolve(
                            contact,
                            {
                                transform: sPos,
                                motion: new Motion(),
                                mass: 0,
                                inertia: 0,
                                restitution: 0.5,
                                staticFriction: 0.6,
                                dynamicFriction: 0.8
                            },
                            {
                                transform: dPos,
                                motion: dVel,
                                mass: dSuika.mass(),
                                inertia: dSuika.interia(),
                                restitution: 0.5,
                                staticFriction: 0.6,
                                dynamicFriction: 0.8
                            }
                        );
                    }
                }

                for (let i = 0; i < suikas.length; i++) {
                    for (let j = i + 1; j < suikas.length; j++) {
                        const aEnt = suikas.get(i)!;
                        const bEnt = suikas.get(j)!;
                        const [aSuika, aPos, aVel] = aEnt.components;
                        const [bSuika, bPos, bVel] = bEnt.components;
                        const contact = Shape.contact(aSuika, aPos, bSuika, bPos);
                        if (!contact) continue;

                        if (aSuika.type == bSuika.type) {
                            const newType = nextSuikaType(aSuika.type);
                            if (newType !== null) {
                                aEnt.delete();
                                bEnt.delete();
                                world.entityCreate([
                                    new Suika(newType),
                                    new Transform(
                                        Vec2.add(aPos.pos, bPos.pos).mulScalar(0.5),
                                        Math.random() * Math.PI * 2
                                    ),
                                    new Motion(
                                        Vec2.add(aVel.vel, bVel.vel).mulScalar(0.5),
                                        (aVel.angleVel + bVel.angleVel) * 0.5
                                    )
                                ]);
                                suikas = world.entities([Suika, Transform, Motion]);
                                iter2--;
                                continue outer;
                            }
                        }

                        physics.resolve(
                            contact,
                            {
                                transform: aPos,
                                motion: aVel,
                                mass: aSuika.mass(),
                                inertia: aSuika.interia(),
                                restitution: 0.5,
                                staticFriction: 0.6,
                                dynamicFriction: 0.8
                            },
                            {
                                transform: bPos,
                                motion: bVel,
                                mass: bSuika.mass(),
                                inertia: bSuika.interia(),
                                restitution: 0.5,
                                staticFriction: 0.6,
                                dynamicFriction: 0.8
                            }
                        );
                    }
                }
            }
        }

        for (const entity of suikas) {
            if (entity.components[1].pos.y > 10000) {
                console.error(entity);
                throw new Error('Entity out of bounds');
            }
        }
    }
);

const SYSTEM_RENDER = new ECS.System(
    [ECS.World, CanvasRenderingContext2D, GameInput, [Transform, Suika], [Transform, Wall]],
    (world, ctx, input, circles, boxes) => {
        if (input.hasPointer) {
            ctx.save();
            ctx.translate(input.x, 50);
            new Suika(input.nextType).render(ctx);
            ctx.restore();
            if (input.justPressed('click')) {
                world.entityCreate([
                    new Transform(new Vec2(input.x, 50)),
                    new Motion(),
                    new Suika(input.nextType)
                ]);
                input.nextType = Math.random() > 0.7 ? SuikaType.Cherry : SuikaType.Strawberry;
            }
        }
        ctx.strokeStyle = 'white';
        for (const [pos, suika] of circles.components()) {
            ctx.save();
            ctx.translate(pos.pos.x, pos.pos.y);
            ctx.rotate(pos.angle);
            suika.render(ctx);
            ctx.restore();
        }
        for (const [pos, box] of boxes.components()) {
            ctx.save();
            ctx.translate(pos.pos.x, pos.pos.y);
            ctx.rotate(pos.angle);
            ctx.strokeRect(-box.size.x / 2, -box.size.y / 2, box.size.x, box.size.y);
            ctx.restore();
        }
    }
);

const world = new ECS.World(
    {
        safetyChecks: true,
        entityComponentPrototypes: true
    },
    {
        update: [
            SYSTEM_FRAME_START,

            SYSTEM_INIT_WALLS,

            SYSTEM_PHYSICS,

            SYSTEM_RENDER,

            new ECS.System(
                [CanvasRenderingContext2D, FrameInfo, GameInput],
                (ctx, frame, input) => {
                    frame.render(ctx);
                    input.render(ctx);
                }
            )
        ]
    }
);

const canvas = document.querySelector('canvas')!;
const ctx = canvas.getContext('2d')!;
world.resourceSet(ctx);

world.resourceSet(
    new GameInput(
        {
            pointerElement: canvas
        },
        {
            MousePrimary: 'click'
        }
    )
);

world.resourceSet(new FrameInfo());

world.resourceSet(new Physics());

world.entityCreate([new Transform(new Vec2()), new Wall('bottom')]);
// world.entityCreate([new Transform(new Vec2()), new Wall('top')]);
world.entityCreate([new Transform(new Vec2()), new Wall('left')]);
world.entityCreate([new Transform(new Vec2()), new Wall('right')]);

for (let i = 0; i < 25; i++) {
    world.entityCreate([
        new Suika(SuikaType.Cherry),
        new Transform(new Vec2(300 + Math.random(), 300 + Math.random())),
        new Motion()
    ]);
}

const render = () => {
    world.runStage('update');
    requestAnimationFrame(render);
};

render();
