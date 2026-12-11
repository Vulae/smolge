import {
    Collision,
    ECS,
    FrameInfo,
    Input,
    Physics,
    Transform,
    Vec2,
    Motion,
    Convex,
    ReadonlyVec2
} from 'smolge';

const PHYSICS_STEPS = 3;
const PHYSICS_COLLISION_SUBSTEPS = 2;

class Material {
    public mass: number;
    public restitution: number;
    public gravity: number = 1000;
    public constructor(
        opts: {
            mass?: number;
            restitution?: number;
            gravity?: number;
        } = {}
    ) {
        this.mass = opts.mass ?? 1;
        this.restitution = opts.restitution ?? 0.7;
        this.gravity = opts.gravity ?? 1000;
    }
}

abstract class Shape {
    public static collide(
        a: Shape,
        aTransform: Transform,
        b: Shape,
        bTransform: Transform,
        __swap: boolean = false
    ): Collision | null {
        let res: undefined | Collision | null = undefined;
        if (a instanceof Circle) {
            if (b instanceof Circle) {
                res = Collision.intersectCircleCircle(
                    aTransform.pos,
                    a.radius,
                    bTransform.pos,
                    b.radius
                );
            } else if (b instanceof Polygon) {
                res = Collision.intersectCircleConvex(
                    aTransform.pos,
                    a.radius,
                    b.convex,
                    bTransform.pos,
                    bTransform.angle
                );
            }
        }
        if (res !== undefined) {
            if (res === null) return null;
            return __swap ? res.invert() : res;
        }
        if (__swap) {
            throw new Error(
                `Collision ${b.constructor.name} ${a.constructor.name} not implemented`
            );
        }
        return Shape.collide(b, bTransform, a, aTransform, true);
    }

    public abstract draw(ctx: CanvasRenderingContext2D): void;

    public abstract inertia(mass: number): number;
}

class Circle extends Shape {
    public radius: number;
    public constructor(radius: number) {
        super();
        this.radius = radius;
    }

    public draw(ctx: CanvasRenderingContext2D): void {
        ctx.strokeStyle = 'white';
        ctx.beginPath();
        ctx.arc(0, 0, this.radius, 0, 2 * Math.PI);
        ctx.moveTo(0, 0);
        ctx.lineTo(this.radius, 0);
        ctx.stroke();
    }

    public inertia(mass: number): number {
        return 0.5 * mass * this.radius * this.radius;
    }
}

class Polygon extends Shape {
    public convex: Convex;
    public constructor(points: readonly ReadonlyVec2[]) {
        super();
        this.convex = new Convex(points).rebuildCentered();
    }

    public draw(ctx: CanvasRenderingContext2D): void {
        ctx.beginPath();
        const l = this.convex.points.at(-1)!;
        ctx.moveTo(l.x, l.y);
        for (let i = 0; i < this.convex.points.length; i++) {
            const v = this.convex.points[i]!;
            ctx.lineTo(v.x, v.y);
        }
        ctx.stroke();
    }

    public inertia(mass: number): number {
        return this.convex.inertia(mass);
    }
}

class ControlMarker {}

class Wall {
    public side: 'bottom' | 'top' | 'left' | 'right';
    public constructor(side: 'bottom' | 'top' | 'left' | 'right') {
        this.side = side;
    }
}

const SYSTEM_FRAME_START = new ECS.System(
    [FrameInfo, Input, CanvasRenderingContext2D],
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
    [CanvasRenderingContext2D, [Transform, Circle, Wall]],
    (ctx, circles) => {
        const SIZE = 100000;
        const PAD = -10;
        const width = ctx.canvas.width;
        const height = ctx.canvas.height;
        for (const [pos, circle, wall] of circles.components()) {
            pos.pos.x = width / 2;
            pos.pos.y = height / 2;
            circle.radius = SIZE;
            switch (wall.side) {
                case 'bottom':
                    pos.pos.y = height + circle.radius + PAD;
                    break;
                case 'top':
                    pos.pos.y = -circle.radius - PAD;
                    break;
                case 'left':
                    pos.pos.x = -circle.radius - PAD;
                    break;
                case 'right':
                    pos.pos.x = width + circle.radius + PAD;
                    break;
            }
        }
    }
);

const SYSTEM_UPDATE_CURSOR = new ECS.System(
    [Input, [Transform, Motion, ControlMarker]],
    (input, entities) => {
        for (const [pos, vel, _] of entities.components()) {
            if (input.isPointerLocked()) {
                vel.vel.x += input.dx * 10;
                vel.vel.y += input.dy * 10;
            } else {
                pos.pos.x = input.x;
                pos.pos.y = input.y;
                vel.vel.x = 0;
                vel.vel.y = 0;
            }
        }
    }
);

const SYSTEM_PHYSICS = new ECS.System(
    [
        FrameInfo,
        Physics,
        [Shape, Transform, Motion, Material],
        [Shape, Transform, ECS.Exclude(Motion, Material)]
    ],
    (frame, physics, dynamicEntities, staticEntities) => {
        const DT = frame.dt / PHYSICS_STEPS;
        for (let iter1 = 0; iter1 < PHYSICS_STEPS; iter1++) {
            for (const [_, pos, vel, matertial] of dynamicEntities.components()) {
                vel.vel.addScalar(new Vec2(0, matertial.gravity), DT);

                pos.pos.addScalar(vel.vel, DT);
                pos.angle += vel.angleVel * DT;
            }

            for (let iter2 = 0; iter2 < PHYSICS_COLLISION_SUBSTEPS; iter2++) {
                for (const [sShape, sTransform] of staticEntities.components()) {
                    for (const [
                        dShape,
                        dTransform,
                        dMotion,
                        dMaterial
                    ] of dynamicEntities.components()) {
                        const collision = Shape.collide(sShape, sTransform, dShape, dTransform);
                        if (!collision) continue;
                        physics.resolve(
                            collision,
                            {
                                transform: sTransform,
                                motion: new Motion(),
                                mass: 0,
                                inertia: 0,
                                restitution: Infinity,
                                staticFriction: 0.6,
                                dynamicFriction: 0.4
                            },
                            {
                                transform: dTransform,
                                motion: dMotion,
                                mass: dMaterial.mass,
                                inertia: dShape.inertia(dMaterial.mass),
                                restitution: dMaterial.restitution,
                                staticFriction: 0.6,
                                dynamicFriction: 0.4
                            }
                        );
                    }
                }

                for (let i = 0; i < dynamicEntities.length; i++) {
                    for (let j = i + 1; j < dynamicEntities.length; j++) {
                        const [aShape, aTransform, aMotion, aMaterial] =
                            dynamicEntities.get(i)!.components;
                        const [bShape, bTransform, bMotion, bMaterial] =
                            dynamicEntities.get(j)!.components;
                        const collision = Shape.collide(aShape, aTransform, bShape, bTransform);
                        if (!collision) continue;
                        physics.resolve(
                            collision,
                            {
                                transform: aTransform,
                                motion: aMotion,
                                mass: aMaterial.mass,
                                inertia: aShape.inertia(aMaterial.mass),
                                restitution: aMaterial.restitution,
                                staticFriction: 0.6,
                                dynamicFriction: 0.4
                            },
                            {
                                transform: bTransform,
                                motion: bMotion,
                                mass: bMaterial.mass,
                                inertia: bShape.inertia(bMaterial.mass),
                                restitution: bMaterial.restitution,
                                staticFriction: 0.6,
                                dynamicFriction: 0.4
                            }
                        );
                    }
                }
            }
        }

        for (const entity of dynamicEntities) {
            if (entity.components[1].pos.y > 10000) {
                console.error(entity);
                throw new Error('Entity out of bounds');
            }
        }
    }
);

const SYSTEM_RENDER = new ECS.System(
    [CanvasRenderingContext2D, [Transform, Shape]],
    (ctx, shapes) => {
        ctx.strokeStyle = 'white';
        for (const [pos, shape] of shapes.components()) {
            ctx.save();
            ctx.translate(pos.pos.x, pos.pos.y);
            ctx.rotate(pos.angle);
            shape.draw(ctx);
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
            SYSTEM_UPDATE_CURSOR,

            SYSTEM_PHYSICS,

            SYSTEM_RENDER,

            new ECS.System([CanvasRenderingContext2D, FrameInfo, Input], (ctx, frame, input) => {
                frame.render(ctx);
                input.render(ctx);
            })
        ]
    }
);

const canvas = document.querySelector('canvas')!;
const ctx = canvas.getContext('2d')!;
world.resourceSet(ctx);

world.resourceSet(
    new Input<never>(
        {
            pointerElement: canvas,
            autoRequestPointerLock: true
        },
        {}
    )
);

world.resourceSet(new FrameInfo());

world.resourceSet(new Physics());

world.entityCreate([new Circle(0), new Transform(new Vec2()), new Wall('bottom')]);
world.entityCreate([new Circle(0), new Transform(new Vec2()), new Wall('top')]);
world.entityCreate([new Circle(0), new Transform(new Vec2()), new Wall('left')]);
world.entityCreate([new Circle(0), new Transform(new Vec2()), new Wall('right')]);

world.entityCreate([
    new Polygon([
        new Vec2(-100, 0),
        new Vec2(-50, -50),
        new Vec2(50, -50),
        new Vec2(100, 0),
        new Vec2(50, 50),
        new Vec2(-50, 50)

        // new Vec2(0, 0),
        // new Vec2(25, -25),
        // new Vec2(75, -25),
        // new Vec2(100, 0),
        // new Vec2(50, 50)

        // new Vec2(0, 0),
        // new Vec2(500, 0),
        // new Vec2(500, 25),
        // new Vec2(0, 25)
    ]),
    new Transform(new Vec2(300, 200)),
    new Motion(),
    new Material({ mass: 10000 })
]);

world.entityCreate([
    new ControlMarker(),
    new Circle(50),
    new Transform(new Vec2(100, 100)),
    new Motion(),
    new Material({ mass: 10000 })
]);

for (let i = 0; i < 100; i++) {
    const radius = Math.random() * 10 + 10;
    world.entityCreate([
        new Circle(radius),
        new Transform(new Vec2(300 + Math.random(), 300 + Math.random())),
        new Motion(),
        new Material({ mass: Math.PI * Math.pow(radius, 2) })
    ]);
}

const render = () => {
    world.runStage('update');
    requestAnimationFrame(render);
};

render();
