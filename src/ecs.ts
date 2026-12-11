export type Constructor = abstract new (...args: any[]) => any;

export interface Instance {
    constructor: Function;
}

export type ConstructorFrom<T extends Instance> = T extends {
    constructor: infer J;
}
    ? J
    : never;

export type InstanceFrom<T extends Constructor> = T extends abstract new (...args: any[]) => infer J
    ? J
    : never;

export type InstancesFrom<T extends readonly Constructor[]> = {
    readonly [K in keyof T]: InstanceFrom<T[K]>;
};

const INVALID_CONSTRUCTORS: Function[] = [
    Boolean,
    Number,
    String,
    BigInt,
    Array,
    Object,
    Symbol,
    Function
];

/** @internal */
export function throwConstructorInvalid(constructor: Constructor): void {
    if (typeof constructor !== 'function') {
        throw new Error(`Constructor expected to be function, got ${typeof constructor}.`);
    }
    if (INVALID_CONSTRUCTORS.some((DISALLOW_CONSTRUCTOR) => constructor == DISALLOW_CONSTRUCTOR)) {
        throw new Error(
            `Constructor disallowed "${constructor.name}", you may create a wrapper for it instead.`
        );
    }
}

/** @internal */
export function throwInstanceInvalid(instance: Instance): void {
    if (typeof instance !== 'object') {
        throw new Error(`Instance value must be object, got ${typeof instance}.`);
    }
    if (instance === null) {
        throw new Error(`Instance value must not be null.`);
    }
    if (typeof instance['constructor'] !== 'function') {
        throw new Error(`Instance value must have a constructor`);
    }
    throwConstructorInvalid(instance.constructor as Constructor);
}

/** @internal */
export function throwConstructorsInvalid(constructors: Constructor[]): void {
    for (const constructor of constructors) {
        throwConstructorInvalid(constructor);
    }
    for (let i = 0; i < constructors.length; i++) {
        for (let j = 0; j < constructors.length; j++) {
            if (i === j) continue;
            if (constructors[i] === constructors[j]) {
                throw new Error(
                    `Constructors cannot have 2 of the same type "${constructors[i]!.name}"`
                );
            }
        }
    }
}

/** @internal */
export function throwInstancesInvalid(instances: Instance[]): void {
    for (const constructed of instances) {
        throwInstanceInvalid(constructed);
    }
    throwConstructorsInvalid(instances.map((instance) => instance.constructor as Constructor));
}

export type WorldOpts = {
    /** Should have enabled for development @default false */
    readonly safetyChecks?: boolean;
    /** Allow overwriting resources @default false */
    readonly resourceAllowOverwrite?: boolean;
    /** Allow appending components to an entity to overwrite matching components @default true */
    readonly entityComponentAppendOverwrite?: boolean;
    /** If when removing a component, it must be required to exist before removing it @default false */
    readonly entityComponentRemoveRequired?: boolean;
    /** Allow entities with no components @default 'remove' */
    readonly entityWithZeroComponents?: 'allowed' | 'remove' | 'throw';
    /** When adding or removing components, also add their prototypes @default false */
    readonly entityComponentPrototypes?: boolean;
};

export class World<const Stages extends string = string> {
    /** @internal */
    public readonly optSafetyChecks: boolean;
    /** @internal */
    public readonly optResourceAllowOverwrite: boolean;
    /** @internal */
    public readonly optEntityComponentAppendOverwrite?: boolean;
    /** @internal */
    public readonly optEntityComponentRemoveRequired?: boolean;
    /** @internal */
    public readonly optEntityWithZeroComponents?: 'allowed' | 'remove' | 'throw';
    /** @internal */
    public readonly optEntityComponentPrototypes?: boolean;

    public constructor(
        opts: WorldOpts,
        stages: {
            [_ in Stages]: System<SystemQuery>[];
        }
    ) {
        this.optSafetyChecks = opts.safetyChecks ?? false;
        this.optResourceAllowOverwrite = opts.resourceAllowOverwrite ?? false;
        this.optEntityComponentAppendOverwrite = opts.entityComponentAppendOverwrite ?? true;
        this.optEntityComponentRemoveRequired = opts.entityComponentRemoveRequired ?? false;
        this.optEntityWithZeroComponents = opts.entityWithZeroComponents ?? 'remove';
        this.optEntityComponentPrototypes = opts.entityComponentPrototypes ?? false;

        this.stages = stages;

        this.resourceSet(this);
    }

    ///////////////
    // RESOURCES //
    ///////////////

    /** @internal */
    public readonly resources: Map<Constructor, Instance> = new Map();

    public resourceSet<const T extends Instance>(resource: T): T {
        if (this.optSafetyChecks) {
            throwInstanceInvalid(resource);
        }
        const constructor = resource.constructor as Constructor;
        if (!this.optResourceAllowOverwrite && this.resources.has(constructor)) {
            throw new Error(`Resource "${constructor.name}" already exists`);
        }
        this.resources.set(constructor, resource);
        return resource;
    }

    public resource<const T extends Constructor>(constructor: T): InstanceFrom<T> {
        if (this.optSafetyChecks) {
            throwConstructorInvalid(constructor);
        }
        const resource = this.resources.get(constructor) as InstanceFrom<T>;
        if (resource === undefined) {
            throw new Error(`Resource "${constructor.name}" doesn't exist`);
        }
        return resource;
    }

    public resourcesIter(): Iterator<Instance> {
        return this.resources.values();
    }

    //////////////
    // ENTITIES //
    //////////////

    /** @internal */
    public readonly ids: Set<number> = new Set();
    public static readonly ID_NONE: number = 0;
    /** @internal */
    public idNew(): number {
        let id = 1;
        while (this.ids.has(id)) id++;
        this.ids.add(id);
        return id;
    }

    /** @internal */
    public readonly components: Map<Constructor, Map<number, Instance>> = new Map();
    private componentsGetMap<T extends Constructor>(constructor: T): Map<number, InstanceFrom<T>> {
        if (!this.components.has(constructor)) {
            this.components.set(constructor, new Map());
        }
        return this.components.get(constructor)! as Map<number, InstanceFrom<T>>;
    }

    private *iterPrototypes(constructor: Constructor): Generator<Constructor> {
        while (constructor.name != '') {
            yield constructor;
            if (!this.optEntityComponentPrototypes) break;
            constructor = Object.getPrototypeOf(constructor);
        }
    }

    /** @internal */
    public entityAppendComponents<const T extends Instance[]>(
        id: number,
        components: T
    ): Entity<T> {
        if (this.optSafetyChecks) {
            throwInstancesInvalid(components);
        }
        if (!this.ids.has(id)) {
            throw new Error(`Entity with id ${id} doesn't exist`);
        }
        for (const component of components) {
            for (const constructor of this.iterPrototypes(component.constructor as Constructor)) {
                const map = this.componentsGetMap(constructor);
                if (!this.optEntityComponentAppendOverwrite && map.has(id)) {
                    throw new Error(`Entity already has component "${constructor.name}"`);
                }
                map.set(id, component);
            }
        }
        return new Entity(this, id, components);
    }

    public entityCreate<const T extends Instance[]>(components: T): Entity<T> {
        if (this.optSafetyChecks) {
            throwInstancesInvalid(components);
        }
        if (components.length == 0) {
            if (this.optEntityWithZeroComponents == 'throw') {
                throw new Error('Cannot add entity with no components');
            }
            if (this.optEntityWithZeroComponents == 'remove') {
                return new Entity(this, World.ID_NONE, components);
            }
        }
        const id = this.idNew();
        return this.entityAppendComponents(id, components);
    }

    /** @internal */
    public entityRemoveComponents<const T extends Constructor[]>(id: number, components: T): void {
        if (this.optSafetyChecks) {
            for (const constructor of components) {
                throwConstructorInvalid(constructor);
            }
        }
        if (!this.ids.has(id)) {
            throw new Error(`Entity with id ${id} doesn't exist`);
        }

        for (const component of components) {
            for (const constructor of this.iterPrototypes(component)) {
                const map = this.componentsGetMap(constructor);
                if (!map.delete(id) && this.optEntityComponentRemoveRequired) {
                    throw new Error(
                        `Cannot remove component "${constructor.name}" from an entity that doesnt have that component`
                    );
                }
            }
        }

        for (const map of this.components.values()) {
            if (map.has(id)) {
                return;
            }
        }
        if (this.optEntityWithZeroComponents == 'throw') {
            throw new Error(
                `Removing component from entity ${id} caused entity to have no components`
            );
        }
        if (this.optEntityWithZeroComponents == 'remove') {
            this.ids.delete(id);
        }
    }

    /** @internal */
    public entityDelete(id: number): void {
        if (!this.ids.delete(id)) {
            throw new Error(`Entity with id ${id} doesn't exist`);
        }
        for (const map of this.components.values()) {
            map.delete(id);
        }
    }

    private entityExtractComponents<const T extends Constructor[]>(
        id: number,
        include: T,
        exclude: Constructor[]
    ): InstancesFrom<T> | null {
        const components: Instance[] = [];
        for (const constructor of exclude) {
            const map = this.componentsGetMap(constructor);
            if (map.has(id)) {
                return null;
            }
        }
        for (const constructor of include) {
            const map = this.componentsGetMap(constructor);
            const component = map.get(id);
            if (component === undefined) {
                return null;
            }
            components.push(component);
        }
        return components as InstancesFrom<T>;
    }

    public entity<const Q extends QueryEntity>(
        id: number,
        query: Q,
        callbackfn?: (...components: InstancesFrom<QueryEntityInclude<Q>>) => unknown
    ): Entity<InstancesFrom<QueryEntityInclude<Q>>> | null {
        if (!this.ids.has(id)) {
            throw new Error(`Entity with id ${id} doesn't exist`);
        }
        const [include, exclude] = entityQueryDeconstruct(query);
        const components = this.entityExtractComponents(id, include, exclude);
        if (components === null) {
            return null;
        }
        callbackfn?.(...components);
        return new Entity(this, id, components);
    }

    public entities<const Q extends QueryEntity>(
        query: Q,
        callbackfn?: (...components: InstancesFrom<QueryEntityInclude<Q>>) => unknown
    ): Entities<InstancesFrom<QueryEntityInclude<Q>>> {
        const [include, exclude] = entityQueryDeconstruct(query);
        const entities = [];
        for (const id of this.ids.values()) {
            const components = this.entityExtractComponents(id, include, exclude);
            if (components === null) continue;
            callbackfn?.(...components);
            entities.push(new Entity(this, id, components));
        }
        return new Entities(this, entities);
    }

    /**
     * Iterate through all raw entities
     */
    public entitiesIter(): IteratorObject<Instance[]> {
        return this.ids.values().map((id) => {
            const components: Instance[] = [];
            this.components.forEach((map) => {
                const component = map.get(id);
                if (component !== undefined) {
                    components.push(component);
                }
            });
            return components;
        });
    }

    /////////////
    // SYSTEMS //
    /////////////

    private readonly stages: {
        [_ in Stages]: System<SystemQuery>[];
    };

    public runSystem(system: System<SystemQuery>): void {
        const args = system.query.map((arg) => {
            if (Array.isArray(arg)) {
                return this.entities(arg);
            } else {
                // @ts-ignore
                return this.resource(arg);
            }
        });
        // @ts-expect-error - askjdabjdka
        system.callbackfn(...args);
    }

    /**
     * @param name Name of the stage to run
     * @param wrapper Wrap the system calling code to handle errors
     */
    public runStage(
        name: Stages,
        wrapper: (system: System<SystemQuery>) => void = (system) => {
            this.runSystem(system);
        }
    ): void {
        const stage = this.stages[name];
        if (stage === undefined) {
            throw new Error(`World stage with name "${name}" doesn't exist`);
        }
        for (const system of stage) {
            wrapper(system);
        }
    }
}

/**
 * An entity in the world, with components extracted.
 */
export class Entity<const T extends readonly Instance[]> {
    public readonly world: World;
    public readonly id: number;
    public readonly components: T;
    /** @internal */
    public constructor(world: World, id: number, components: T) {
        this.world = world;
        this.id = id;
        this.components = components;
    }

    /**
     * @returns If this entity exists
     */
    public exists(): boolean {
        return this.world.ids.has(this.id);
    }

    /**
     * Delete this entity
     */
    public delete(): void {
        this.world.entityDelete(this.id);
    }

    /**
     * Requeries this entity
     * @param callbackfn If query is successful, callbackfn gets called with new components as rest
     * @returns Entity with new components
     */
    public query<const Q extends QueryEntity>(
        query: Q,
        callbackfn?: (...components: InstancesFrom<QueryEntityInclude<Q>>) => unknown
    ): Entity<InstancesFrom<QueryEntityInclude<Q>>> | null {
        return this.world.entity(this.id, query, callbackfn);
    }

    /**
     * Appends new components to this entity
     */
    public append<const A extends Instance[]>(components: A): Entity<[...T, ...A]> {
        const appended = this.world.entityAppendComponents(this.id, components);
        if (this.world.optSafetyChecks) {
            throwInstancesInvalid([...this.components, ...appended.components]);
        }
        return new Entity(this.world, this.id, [...this.components, ...appended.components]);
    }

    /**
     * Remove components from this entity
     */
    public remove<const A extends Constructor[]>(components: A): void {
        this.world.entityRemoveComponents(this.id, components);
    }
}

/**
 * A collection of entities in the world, with components extracted.
 */
export class Entities<const T extends readonly Instance[]> {
    public readonly world: World;
    public readonly entities: readonly Entity<T>[];

    /** @internal */
    public constructor(world: World, entities: Entity<T>[]) {
        this.world = world;
        this.entities = entities;
    }

    public get length(): number {
        return this.entities.length;
    }

    public get(index: number): Entity<T> | undefined {
        return this.entities[index];
    }

    public *[Symbol.iterator](): Generator<Entity<T>> {
        yield* this.entities;
    }

    public *components(): Generator<T> {
        for (const entity of this.entities) {
            yield entity.components;
        }
    }
}

class _Exclude<T extends readonly Constructor[]> {
    public readonly components: T;
    public constructor(components: T) {
        this.components = components;
    }
}

export type Exclude<T extends readonly Constructor[]> = _Exclude<T>;

export function Exclude<T extends readonly Constructor[]>(...components: T): Exclude<T> {
    return new _Exclude(components);
}

type QueryResource = Constructor;
type QueryEntity =
    readonly Constructor[] | readonly [...(readonly Constructor[]), Exclude<Constructor[]>];
type QueryEntityInclude<Q extends QueryEntity> = Q extends [...infer T, Exclude<Constructor[]>]
    ? T extends readonly Constructor[]
        ? T
        : never
    : Q extends [...infer T]
      ? T extends readonly Constructor[]
          ? T
          : never
      : never;
type QueryEntityExclude<Q extends QueryEntity> = Q extends [...Constructor[], Exclude<infer T>]
    ? T extends Constructor[]
        ? T
        : never
    : [];
function entityQueryDeconstruct<const Q extends QueryEntity>(
    query: Q
): [QueryEntityInclude<Q>, QueryEntityExclude<Q>] {
    const excludeElem = query.at(-1);
    if (excludeElem === undefined) {
        // @ts-ignore
        return [[], []];
    }
    if (excludeElem instanceof _Exclude) {
        // @ts-ignore
        return [query.slice(0, -1), excludeElem.components];
    }
    // @ts-ignore
    return [query, []];
}

type SystemQuery = (QueryResource | QueryEntity)[];

type SystemQueryCallbackFn<T extends SystemQuery> = (
    ...args: {
        [K in keyof T]: T[K] extends readonly [...infer T, Exclude<Constructor[]>]
            ? T extends Constructor[]
                ? Entities<InstancesFrom<T>>
                : never
            : T[K] extends readonly Constructor[]
              ? Entities<InstancesFrom<T[K]>>
              : T[K] extends new (...args: any[]) => infer T
                ? T
                : never;
    }
) => unknown;

export class System<const T extends SystemQuery> {
    public readonly query: T;
    public readonly callbackfn: SystemQueryCallbackFn<T>;
    public constructor(query: T, callbackfn: SystemQueryCallbackFn<T>) {
        this.query = query;
        this.callbackfn = callbackfn;
    }
}
