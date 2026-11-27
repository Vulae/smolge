import assert from 'node:assert';
import test from 'node:test';
import * as ECS from 'smol-ecs-ts';

test.suite('simple ecs', () => {
    test('ecs resource', () => {
        const world = new ECS.World(
            {
                safetyChecks: true,
                resourceAllowOverwrite: true
            },
            {}
        );
        class Thing {}
        const thing = new Thing();
        world.resourceSet(thing);
        assert.strictEqual(thing, world.resource(Thing));
        world.resourceSet(new Thing());
        assert.notStrictEqual(thing, world.resource(Thing));
    });

    test('ecs entity', () => {
        const world = new ECS.World(
            {
                safetyChecks: true
            },
            {}
        );
        class Thing0 {}
        class Thing1 {}
        const thing0 = new Thing0();
        const thing1 = new Thing1();
        {
            const entity = world.entityCreate([thing0, thing1]);
            assert.strictEqual(entity.components[0], thing0);
            assert.strictEqual(entity.components[1], thing1);
        }
        {
            const entities = world.entities([Thing1, Thing0]);
            assert.strictEqual(entities.length, 1);
            const entity = entities[0]!;
            assert.strictEqual(entity.components[0], thing1);
            assert.strictEqual(entity.components[1], thing0);
        }
        {
            world.entityCreate([new Thing0()]);
            world.entityCreate([new Thing0(), new Thing1()]);
            {
                const entities = world.entities([Thing0]);
                assert.strictEqual(entities.length, 3);
                for (const entity of entities) {
                    assert(entity.components[0] instanceof Thing0);
                }
            }
            {
                const entities = world.entities([Thing0, Thing1]);
                assert.strictEqual(entities.length, 2);
                for (const entity of entities) {
                    assert(entity.components[0] instanceof Thing0);
                    assert(entity.components[1] instanceof Thing1);
                }
            }
        }
    });

    test('ecs system', () => {
        class Thing1 {}
        class Thing2 {}
        const world = new ECS.World(
            {
                safetyChecks: true
            },
            {
                render: [
                    new ECS.System([Thing1, [Thing2]], (thing1, thing2s) => {
                        assert(thing1 instanceof Thing1);
                        assert.strictEqual(thing2s.length, 1);
                        for (const thing2e of thing2s) {
                            const [thing2] = thing2e.components;
                            assert(thing2 instanceof Thing2);
                        }
                    })
                ]
            }
        );
        world.resourceSet(new Thing1());
        world.entityCreate([new Thing2()]);
        world.runStage('render');
    });

    test('Invalid types', () => {
        assert.throws(() => ECS.throwConstructorInvalid(Number));
        assert.throws(() => ECS.throwConstructorInvalid(String));
        assert.throws(() => ECS.throwConstructorInvalid(Array));
        assert.throws(() => ECS.throwConstructorInvalid(Object));
        assert.throws(() => ECS.throwConstructorInvalid(Function));
        assert.throws(() => ECS.throwInstanceInvalid(67));
        assert.throws(() => ECS.throwInstanceInvalid(':3'));
        assert.throws(() => ECS.throwInstanceInvalid([]));
        assert.throws(() => ECS.throwInstanceInvalid({}));
        assert.throws(() => ECS.throwInstanceInvalid(() => {}));
        assert.doesNotThrow(() => ECS.throwConstructorInvalid(Uint8Array));
        assert.doesNotThrow(() => ECS.throwInstanceInvalid(new Uint8Array([1])));
    });
});
