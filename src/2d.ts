// Alot of help from:
//     https://github.com/twobitcoder101/FlatPhysics-part-24
//     https://github.com/jdeokkim/ferox

import { clampNormal } from './utils';

/**
 * Vec2, with x & y components.
 * Every method that returns `this` operates on `this`.
 * If you don't want to operate on `this` and instead want to create a new vector, use the static method under the same name instead.
 */
export class Vec2 {
    public x: number;
    public y: number;

    public constructor(x: number = 0, y: number = 0) {
        this.x = x;
        this.y = y;
    }

    /** `this` as `ReadonlyVec2` marker type */
    public readonly(): ReadonlyVec2 {
        return this;
    }

    public static splat(v: number): Vec2 {
        return new Vec2(v, v);
    }

    public clone(): Vec2 {
        return new Vec2(this.x, this.y);
    }

    public copy(other: ReadonlyVec2): this {
        this.x = other.x;
        this.y = other.y;
        return this;
    }

    public set(x: number, y: number): this {
        this.x = x;
        this.y = y;
        return this;
    }

    public add(other: ReadonlyVec2): this {
        this.x += other.x;
        this.y += other.y;
        return this;
    }

    public static add(a: ReadonlyVec2, b: ReadonlyVec2): Vec2 {
        return new Vec2(a.x + b.x, a.y + b.y);
    }

    public addScalar(other: ReadonlyVec2, k: number): this {
        this.x += other.x * k;
        this.y += other.y * k;
        return this;
    }

    public static addScalar(a: ReadonlyVec2, b: ReadonlyVec2, k: number): Vec2 {
        return new Vec2(a.x + b.x * k, a.y + b.y * k);
    }

    public sub(other: ReadonlyVec2): this {
        this.x -= other.x;
        this.y -= other.y;
        return this;
    }

    public static sub(a: ReadonlyVec2, b: ReadonlyVec2): Vec2 {
        return new Vec2(a.x - b.x, a.y - b.y);
    }

    public subScalar(other: ReadonlyVec2, k: number): this {
        this.x -= other.x * k;
        this.y -= other.y * k;
        return this;
    }

    public static subScalar(a: ReadonlyVec2, b: ReadonlyVec2, k: number): Vec2 {
        return new Vec2(a.x - b.x * k, a.y - b.y * k);
    }

    public mulScalar(k: number): this {
        this.x *= k;
        this.y *= k;
        return this;
    }

    public static mulScalar(vec: ReadonlyVec2, k: number): Vec2 {
        return new Vec2(vec.x * k, vec.y * k);
    }

    public mul(other: ReadonlyVec2): this {
        this.x *= other.x;
        this.y *= other.y;
        return this;
    }

    public static mul(a: ReadonlyVec2, b: ReadonlyVec2): Vec2 {
        return new Vec2(a.x * b.x, a.y * b.y);
    }

    public divScalar(k: number): this {
        this.x /= k;
        this.y /= k;
        return this;
    }

    public static divScalar(vec: ReadonlyVec2, k: number): Vec2 {
        return new Vec2(vec.x / k, vec.y / k);
    }

    public negate(): this {
        this.x = -this.x;
        this.y = -this.y;
        return this;
    }

    public static negate(vec: ReadonlyVec2): Vec2 {
        return new Vec2(-vec.x, -vec.y);
    }

    public dot(other: ReadonlyVec2): number {
        return this.x * other.x + this.y * other.y;
    }

    public static dot(a: ReadonlyVec2, b: ReadonlyVec2): number {
        return a.x * b.x + a.y * b.y;
    }

    public cross(other: ReadonlyVec2): number {
        return this.x * other.y - this.y * other.x;
    }

    public static cross(a: ReadonlyVec2, b: ReadonlyVec2): number {
        return a.x * b.y - a.y * b.x;
    }

    /** Rotate 90degrees counter-clockwise */
    public perpL(): this {
        const x = this.x;
        this.x = -this.y;
        this.y = x;
        return this;
    }

    /** Rotate 90degrees clockwise */
    public perpR(): this {
        const y = this.y;
        this.y = -this.x;
        this.x = y;
        return this;
    }

    /** Rotate 90degrees counter-clockwise */
    public static perpL(vec: ReadonlyVec2): Vec2 {
        return new Vec2(-vec.y, vec.x);
    }

    /** Rotate 90degrees clockwise */
    public static perpR(vec: ReadonlyVec2): Vec2 {
        return new Vec2(vec.y, -vec.x);
    }

    /** @param angle Radians */
    public rotate(angle: number): this {
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const x = this.x;
        const y = this.y;
        this.x = x * cos - y * sin;
        this.y = x * sin + y * cos;
        return this;
    }

    /** @param angle Radians */
    public static rotate(vec: ReadonlyVec2, angle: number): Vec2 {
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        return new Vec2(vec.x * cos - vec.y * sin, vec.x * sin + vec.y * cos);
    }

    /** @param angle Radians */
    public transform(offset: ReadonlyVec2, angle: number): this {
        const x = this.x;
        const y = this.y;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        this.x = offset.x + (x * cos - y * sin);
        this.y = offset.y + (x * sin + y * cos);
        return this;
    }

    /** @param angle Radians */
    public static transform(vec: ReadonlyVec2, offset: ReadonlyVec2, angle: number): Vec2 {
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        return new Vec2(
            offset.x + (vec.x * cos - vec.y * sin),
            offset.y + (vec.x * sin + vec.y * cos)
        );
    }

    public length(): number {
        return Math.sqrt(this.x * this.x + this.y * this.y);
    }

    public lengthSquared(): number {
        return this.x * this.x + this.y * this.y;
    }

    public distance(other: ReadonlyVec2): number {
        const dx = other.x - this.x;
        const dy = other.y - this.y;
        return Math.sqrt(dx * dx + dy * dy);
    }

    public static distance(a: ReadonlyVec2, b: ReadonlyVec2): number {
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        return Math.sqrt(dx * dx + dy * dy);
    }

    public distanceSquared(other: ReadonlyVec2): number {
        const dx = other.x - this.x;
        const dy = other.y - this.y;
        return dx * dx + dy * dy;
    }

    public static distanceSquared(a: ReadonlyVec2, b: ReadonlyVec2): number {
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        return dx * dx + dy * dy;
    }

    /** If length is 0, not normalized */
    public normalize(): this {
        const lenSquared = this.x * this.x + this.y * this.y;
        if (lenSquared > 0) {
            const len = Math.sqrt(lenSquared);
            this.x /= len;
            this.y /= len;
        }
        return this;
    }

    /** If length is 0, not normalized */
    public static normalize(vec: ReadonlyVec2): Vec2 {
        const lenSquared = vec.x * vec.x + vec.y * vec.y;
        if (lenSquared > 0) {
            const len = Math.sqrt(lenSquared);
            return new Vec2(vec.x / len, vec.y / len);
        }
        return new Vec2(vec.x, vec.y);
    }

    /** @param angle Radians */
    public static fromAngle(angle: number): Vec2 {
        return new Vec2(Math.cos(angle), Math.sin(angle));
    }

    /**
     * @param angle Radians
     * @returns [Forward, Left]
     */
    public static getAxes(angle: number): [Vec2, Vec2] {
        const forward = Vec2.fromAngle(angle);
        return [forward, Vec2.perpL(forward)];
    }

    public min(other: ReadonlyVec2): this {
        this.x = Math.min(this.x, other.x);
        this.y = Math.min(this.y, other.y);
        return this;
    }

    public static min(...vecs: ReadonlyVec2[]): Vec2 {
        const min = new Vec2(Infinity, Infinity);
        for (const vec of vecs) {
            min.min(vec);
        }
        return min;
    }

    public max(other: ReadonlyVec2): this {
        this.x = Math.max(this.x, other.x);
        this.y = Math.max(this.y, other.y);
        return this;
    }

    public static max(...vecs: ReadonlyVec2[]): Vec2 {
        const min = new Vec2(-Infinity, -Infinity);
        for (const vec of vecs) {
            min.max(vec);
        }
        return min;
    }

    public clamp(min: ReadonlyVec2, max: ReadonlyVec2): this {
        this.x = Math.max(min.x, Math.min(max.x, this.x));
        this.y = Math.max(min.y, Math.min(max.y, this.y));
        return this;
    }

    public static clamp(vec: ReadonlyVec2, min: ReadonlyVec2, max: ReadonlyVec2): Vec2 {
        return new Vec2(
            Math.max(min.x, Math.min(max.x, vec.x)),
            Math.max(min.y, Math.min(max.y, vec.y))
        );
    }

    public abs(): this {
        this.x = Math.abs(this.x);
        this.y = Math.abs(this.y);
        return this;
    }

    public static abs(vec: ReadonlyVec2): Vec2 {
        return new Vec2(Math.abs(vec.x), Math.abs(vec.y));
    }

    /** @returns `this.x + this.y` */
    public sum(): number {
        return this.x + this.y;
    }

    /**
     * The sign from the angle difference from A & B to C.
     * * -1 if point C is counter-clockwise to points A & B
     * * 1 if point C is clockwise to points A & B
     * * 0 if point C is even to points A & B (A, B, & C are all on the same line)
     * ```plaintext
     * where A is the leftmost point, and C is the rightmost point.
     *
     *       •
     *      ╱   -1 because C is counter-clockwise to A & B
     *  •──•
     *
     *  •──•
     *      ╲   1 because C is clockwise to A & B
     *       •
     *
     *  •──•──• 0 because C is on the same line as A & B
     * ```
     */
    public static angleDiffSign(a: ReadonlyVec2, b: ReadonlyVec2, c: ReadonlyVec2): -1 | 0 | 1 {
        const cross = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
        if (cross < 0) return 1;
        if (cross > 0) return -1;
        return 0;
    }
}

/**
 * A marker type for readonly Vec2.
 * Mainly for Vec2 methods, so people easily understand what parameters can be changed.
 */
export type ReadonlyVec2 = Readonly<
    Omit<
        Vec2,
        | 'copy'
        | 'set'
        | 'add'
        | 'addScalar'
        | 'sub'
        | 'subScalar'
        | 'mulScalar'
        | 'mul'
        | 'divScalar'
        | 'negate'
        | 'perpL'
        | 'perpR'
        | 'rotate'
        | 'transform'
        | 'normalize'
        | 'min'
        | 'max'
        | 'clamp'
        | 'abs'
    >
>;

const PLACEHOLDER_VEC2: Vec2 = new Vec2();

/**
 * intersect row x col
 * | | **Point** | **Line** | **Circle** | **Convex** |
 * |-|-|-|-|-|
 * | **Point**  |    |    | 🔄 | ❌ |
 * | **Line**   |    |    | 🔄 | ❌ |
 * | **Circle** | ✅ | ✅ | ✅ | ✅ |
 * | **Convex** | ❌ | ❌ | 🔄 | ❌ |
 * * ✅ implemented
 * * ❌ not yet implemented
 * * 🔄 inverted (Swap objects, intersect, then Collision.invert)
 */
export class Collision {
    public readonly normal: ReadonlyVec2;
    public readonly depth: number;
    public readonly contacts: readonly [ReadonlyVec2] | readonly [ReadonlyVec2, ReadonlyVec2];
    public constructor(
        normal: ReadonlyVec2,
        depth: number,
        contacts: readonly [ReadonlyVec2] | readonly [ReadonlyVec2, ReadonlyVec2]
    ) {
        this.normal = normal;
        this.depth = depth;
        this.contacts = contacts;
    }

    public invert(): this {
        // @ts-ignore
        this.normal.negate();
        return this;
    }

    public static intersectCirclePoint(
        cirlcePos: ReadonlyVec2,
        circleRadius: number,
        point: ReadonlyVec2
    ): Collision | null {
        const fromPoint = Vec2.sub(cirlcePos, point);
        const dist = fromPoint.length();
        if (dist > circleRadius) return null;
        const normal = fromPoint.divScalar(dist).negate();
        return new Collision(normal, circleRadius - dist, [point.clone()]);
    }

    public static intersectCircleLine(
        circlePos: ReadonlyVec2,
        circleRadius: number,
        lineA: ReadonlyVec2,
        lineB: ReadonlyVec2
    ): Collision | null {
        const ab = Vec2.sub(lineB, lineA);
        const abLenSq = ab.lengthSquared();
        const t = abLenSq > 0 ? clampNormal(Vec2.sub(circlePos, lineA).dot(ab) / abLenSq) : 0;
        const closestPoint = Vec2.addScalar(lineA, ab, t);
        return Collision.intersectCirclePoint(circlePos, circleRadius, closestPoint);
    }

    public static intersectCircleCircle(
        aPos: ReadonlyVec2,
        aRadius: number,
        bPos: ReadonlyVec2,
        bRadius: number
    ): Collision | null {
        const distance = Vec2.distance(aPos, bPos);
        const sumRadius = aRadius + bRadius;
        if (distance > sumRadius) return null;
        const normal = Vec2.sub(bPos, aPos).normalize();
        return new Collision(normal, sumRadius - distance, [Vec2.addScalar(aPos, normal, aRadius)]);
    }

    public static intersectCircleConvex(
        circlePos: ReadonlyVec2,
        circleRadius: number,
        convex: Convex,
        convexPos: ReadonlyVec2,
        convexAngle: number
    ): Collision | null {
        const points = convex.points.map((p) => Vec2.transform(p, convexPos, convexAngle));

        const center = points.reduce((acc, point) => acc.add(point), new Vec2());
        center.divScalar(points.length);

        let maxDist = -Infinity;
        let maxEdgeA: Vec2 = PLACEHOLDER_VEC2;
        let maxEdgeB: Vec2 = PLACEHOLDER_VEC2;
        let maxEdgeNormal: Vec2 = PLACEHOLDER_VEC2;

        for (let i = 0; i < points.length; i++) {
            const a = points[i]!;
            const b = points[(i + 1) % points.length]!;
            const normal = Vec2.sub(b, a).perpL().normalize();

            const dist = Vec2.sub(circlePos, a).dot(normal);
            if (dist > circleRadius) {
                return null;
            }

            if (dist > maxDist) {
                maxDist = dist;
                maxEdgeA = a;
                maxEdgeB = b;
                maxEdgeNormal = normal;
            }
        }

        // Circle center is inside convex
        if (maxDist <= 0) {
            const normal = maxEdgeNormal.clone().negate();
            const contact = Vec2.addScalar(circlePos, normal, -circleRadius);
            return new Collision(normal, circleRadius - maxDist, [contact]);
        }

        return Collision.intersectCircleLine(circlePos, circleRadius, maxEdgeA, maxEdgeB);
    }

    public static intersectConvexConvex(
        aConvex: Convex,
        aPos: ReadonlyVec2,
        aAngle: number,
        bConvex: Convex,
        bPos: ReadonlyVec2,
        bAngle: number
    ): Collision | null {
        throw 'unimplemented';
    }
}

export class AABB {
    public readonly min: ReadonlyVec2;
    public readonly max: ReadonlyVec2;
    public constructor(min: ReadonlyVec2[], max: ReadonlyVec2[]);
    public constructor(...bounds: ReadonlyVec2[]);
    public constructor(...args: any[]) {
        this.min = Vec2.min(...args);
        this.max = Vec2.max(...args);
    }

    public intersects(other: AABB): boolean {
        return (
            this.min.x <= other.max.x &&
            this.max.x >= other.min.x &&
            this.min.y <= other.max.y &&
            this.max.y >= other.min.y
        );
    }

    public contains(point: Vec2): boolean {
        return (
            point.x >= this.min.x &&
            point.x <= this.max.x &&
            point.y >= this.min.y &&
            point.y <= this.max.y
        );
    }

    /**
     * Transform this AABB as a rectangle, then get AABB from that transformed rectangle.
     */
    public transform(offset: ReadonlyVec2, angle: number): AABB {
        // TODO: There's def a better way to do this
        return new AABB(
            this.min.clone().transform(offset, angle),
            new Vec2(this.max.x, this.min.y).transform(offset, angle),
            this.max.clone().transform(offset, angle),
            new Vec2(this.min.x, this.max.y).transform(offset, angle)
        );
    }
}

export class Convex {
    /**
     * Points of the convex polygon.
     * Points are ALWAYS ordered clockwise.
     */
    public readonly points: readonly ReadonlyVec2[];

    public constructor(points: readonly ReadonlyVec2[]) {
        if (points.length < 3) {
            throw new Error('Cannot construct convex hull with less than 3 points');
        }

        // https://en.wikipedia.org/wiki/Gift_wrapping_algorithm
        // TODO: Eventually do a faster algorithm
        const newPoints: ReadonlyVec2[] = [];

        let lowestIndex = 0;
        for (let i = 1; i < points.length; i++) {
            if (points[i]!.x < points[lowestIndex]!.x) {
                lowestIndex = i;
            }
        }

        let currentIndex = lowestIndex;
        let nextIndex = currentIndex;

        while (true) {
            newPoints.push(points[nextIndex]!);

            for (let i = 0; i < points.length; i++) {
                if (i == currentIndex) continue;
                nextIndex = i;
                break;
            }

            for (let i = 0; i < points.length; i++) {
                if (i == currentIndex || i == nextIndex) continue;

                const direction = Vec2.angleDiffSign(
                    points[currentIndex]!,
                    points[i]!,
                    points[nextIndex]!
                );

                if (direction < 0) continue;

                const toCandidate = Vec2.distanceSquared(points[currentIndex]!, points[i]!);
                const toNext = Vec2.distanceSquared(points[currentIndex]!, points[nextIndex]!);

                if (direction != 0 || (direction == 0 && toCandidate > toNext)) {
                    nextIndex = i;
                }
            }

            if (nextIndex == lowestIndex) break;

            currentIndex = nextIndex;
        }

        this.points = newPoints;
    }

    public area(): number {
        let sum = 0;
        const v0 = this.points[0]!;
        for (let i = 1; i < this.points.length - 1; i++) {
            const vi = this.points[i]!;
            const vi1 = this.points[i + 1]!;
            sum += Vec2.cross(Vec2.sub(vi, v0), Vec2.sub(vi1, v0));
        }
        return Math.abs(sum * 0.5);
    }

    public inertia(mass: number): number {
        let num = 0;
        let den = 0;
        for (let i = 0; i < this.points.length; i++) {
            const v1 = this.points[i]!;
            const v2 = this.points[(i + 1) % this.points.length]!;
            const cross = Vec2.cross(v1, v2);
            const dot = Vec2.dot(v1, v1) + Vec2.dot(v1, v2) + Vec2.dot(v2, v2);

            num += cross * dot;
            den += cross;
        }
        return mass * (num / (6 * den));
    }

    /** Returns this center of mass, assuming density is uniform */
    public centerOfMass(): Vec2 {
        const acc = new Vec2();
        let area = 0;
        for (let i = 0; i < this.points.length; i++) {
            const p0 = this.points[i]!;
            const p1 = this.points[(i + 1) % this.points.length]!;
            const areaSum = Vec2.cross(p0, p1);
            acc.addScalar(Vec2.add(p0, p1), areaSum);
            area += areaSum;
        }
        return acc.divScalar(area * 3);
    }

    /** Returns a new Convex built from this one where the center of mass is 0, 0 */
    public rebuildCentered(): Convex {
        const center = this.centerOfMass();
        return new Convex(this.points.map((p) => Vec2.sub(p, center)));
    }
}

export class Transform {
    public pos: Vec2;
    public angle: number;

    public constructor(pos: Vec2 = new Vec2(), angle: number = 0) {
        this.pos = pos;
        this.angle = angle;
    }
}

export class Motion {
    public vel: Vec2;
    public angleVel: number;
    public constructor(vel: Vec2 = new Vec2(), angleVel: number = 0) {
        this.vel = vel;
        this.angleVel = angleVel;
    }
}

interface CollisionObject {
    transform: Transform;
    motion: Motion;
    mass: number;
    inertia: number;
    restitution: number;
    staticFriction: number;
    dynamicFriction: number;
}

export class Physics {
    /** Correct positions of objects by offsetting them by collision normal based on the ratio of masses */
    public correctPosition(
        collision: Collision,
        a: Pick<CollisionObject, 'transform' | 'mass'>,
        b: Pick<CollisionObject, 'transform' | 'mass'>
    ) {
        const aInvMass = a.mass > 0 ? 1 / a.mass : 0;
        const bInvMass = b.mass > 0 ? 1 / b.mass : 0;
        const totalInvMass = aInvMass + bInvMass;
        if (totalInvMass == 0) return;

        const correction = Vec2.mulScalar(collision.normal, collision.depth);
        a.transform.pos.subScalar(correction, aInvMass / totalInvMass);
        b.transform.pos.addScalar(correction, bInvMass / totalInvMass);
    }

    public resolveBasic(
        collision: Collision,
        a: Pick<CollisionObject, 'transform' | 'motion' | 'mass' | 'restitution'>,
        b: Pick<CollisionObject, 'transform' | 'motion' | 'mass' | 'restitution'>
    ): void {
        const aInvMass = a.mass > 0 ? 1 / a.mass : 0;
        const bInvMass = b.mass > 0 ? 1 / b.mass : 0;
        const totalInvMass = aInvMass + bInvMass;
        if (totalInvMass == 0) return;

        this.correctPosition(collision, a, b);

        const relativeVel = Vec2.sub(b.motion.vel, a.motion.vel);
        const vecAlongNormal = Vec2.dot(relativeVel, collision.normal);
        // Objects are moving towards eachother
        if (vecAlongNormal < 0) {
            const restitution = Math.min(a.restitution, b.restitution);
            const impulseMag = -(1 + restitution) * vecAlongNormal;
            const impulse = Vec2.mulScalar(collision.normal, impulseMag);
            // Apply based on ratio of masses
            a.motion.vel.subScalar(impulse, aInvMass / totalInvMass);
            b.motion.vel.addScalar(impulse, bInvMass / totalInvMass);
        }
    }

    public resolve(collision: Collision, a: CollisionObject, b: CollisionObject): void {
        const aInvMass = a.mass > 0 ? 1 / a.mass : 0;
        const bInvMass = b.mass > 0 ? 1 / b.mass : 0;
        const aInvInertia = a.inertia > 0 ? 1 / a.inertia : 0;
        const bInvInertia = b.inertia > 0 ? 1 / b.inertia : 0;
        if (aInvMass + bInvMass === 0) return;

        this.correctPosition(collision, a, b);

        const restitution = Math.min(a.restitution, b.restitution);
        const staticFriction = Math.sqrt(a.staticFriction ** 2 + b.staticFriction ** 2);
        const dynamicFriction = Math.sqrt(a.dynamicFriction ** 2 + b.dynamicFriction ** 2);

        for (const contact of collision.contacts) {
            const ra = Vec2.sub(contact, a.transform.pos);
            const rb = Vec2.sub(contact, b.transform.pos);

            // Normal impulse
            const relativeVel = this.relativeVelocityAt(a.motion, b.motion, ra, rb);
            const velAlongNormal = Vec2.dot(relativeVel, collision.normal);
            if (velAlongNormal >= 0) continue;

            const raCrossN = Vec2.cross(ra, collision.normal);
            const rbCrossN = Vec2.cross(rb, collision.normal);
            const normalDenominator =
                aInvMass +
                bInvMass +
                raCrossN * raCrossN * aInvInertia +
                rbCrossN * rbCrossN * bInvInertia;

            let normalImpulseMag = (-(1 + restitution) * velAlongNormal) / normalDenominator;
            normalImpulseMag /= collision.contacts.length;

            this.applyImpulse(a, b, ra, rb, Vec2.mulScalar(collision.normal, normalImpulseMag));

            // Friction impulse
            const relativeVelAfter = this.relativeVelocityAt(a.motion, b.motion, ra, rb);

            const tangent = Vec2.subScalar(
                relativeVelAfter,
                collision.normal,
                Vec2.dot(relativeVelAfter, collision.normal)
            ).normalize();

            const raCrossT = Vec2.cross(ra, tangent);
            const rbCrossT = Vec2.cross(rb, tangent);
            const tangentDenominator =
                aInvMass +
                bInvMass +
                raCrossT * raCrossT * aInvInertia +
                rbCrossT * rbCrossT * bInvInertia;

            // The impulse that would completely stop the sliding.
            let frictionImpulseMag = -Vec2.dot(relativeVelAfter, tangent) / tangentDenominator;
            frictionImpulseMag /= collision.contacts.length;

            // Under the static limit the contact grips; over it, it slides.
            const frictionImpulse =
                Math.abs(frictionImpulseMag) <= normalImpulseMag * staticFriction
                    ? Vec2.mulScalar(tangent, frictionImpulseMag)
                    : Vec2.mulScalar(tangent, -normalImpulseMag * dynamicFriction);

            this.applyImpulse(a, b, ra, rb, frictionImpulse);
        }
    }

    /** Velocity of b's contact point relative to a's contact point. */
    private relativeVelocityAt(a: Motion, b: Motion, ra: ReadonlyVec2, rb: ReadonlyVec2): Vec2 {
        // Velocity of a point on a spinning body = vel + angleVel * perpL(r)
        const aPointVel = Vec2.addScalar(a.vel, Vec2.perpL(ra), a.angleVel);
        const bPointVel = Vec2.addScalar(b.vel, Vec2.perpL(rb), b.angleVel);
        return Vec2.sub(bPointVel, aPointVel);
    }

    /** Applies `impulse` to b and -impulse to a, at the contact points given by ra / rb. */
    private applyImpulse(
        a: Pick<CollisionObject, 'motion' | 'mass' | 'inertia'>,
        b: Pick<CollisionObject, 'motion' | 'mass' | 'inertia'>,
        ra: ReadonlyVec2,
        rb: ReadonlyVec2,
        impulse: ReadonlyVec2
    ): void {
        const aInvMass = a.mass > 0 ? 1 / a.mass : 0;
        const bInvMass = b.mass > 0 ? 1 / b.mass : 0;
        const aInvInertia = a.inertia > 0 ? 1 / a.inertia : 0;
        const bInvInertia = b.inertia > 0 ? 1 / b.inertia : 0;
        if (aInvMass + bInvMass === 0) return;

        a.motion.vel.subScalar(impulse, aInvMass);
        a.motion.angleVel -= Vec2.cross(ra, impulse) * aInvInertia;
        b.motion.vel.addScalar(impulse, bInvMass);
        b.motion.angleVel += Vec2.cross(rb, impulse) * bInvInertia;
    }
}
