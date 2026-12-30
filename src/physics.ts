import Matter from 'matter-js';

export interface CardBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * 词卡地图的轻量物理层：只负责矩形刚体的惯性、碰撞与边界。
 * 不涉及 Obsidian 布局，也不渲染 DOM；位置由调用方同步回卡片。
 */
export class CardPhysics {
  private engine = Matter.Engine.create();
  private bodies = new Map<string, Matter.Body>();
  private sizes = new Map<string, { w: number; h: number }>();
  private walls: Matter.Body[] = [];
  private width = 0;
  private height = 0;

  constructor() {
    this.engine.gravity.x = 0;
    this.engine.gravity.y = 0;
    this.engine.enableSleeping = true;
  }

  sync(boxes: Map<string, CardBox>, width: number, height: number) {
    this.setBounds(width, height);
    for (const [id, box] of boxes) {
      let body = this.bodies.get(id);
      const size = this.sizes.get(id);
      if (body && size && (size.w !== box.w || size.h !== box.h)) {
        Matter.Composite.remove(this.engine.world, body);
        this.bodies.delete(id);
        this.sizes.delete(id);
        body = undefined;
      }
      if (!body) {
        body = Matter.Bodies.rectangle(box.x, box.y, box.w, box.h, {
          restitution: 0.04,
          friction: 0.2,
          frictionAir: 0.28,
          frictionStatic: 0.8,
          inertia: Infinity,
          sleepThreshold: 60
        });
        this.bodies.set(id, body);
        this.sizes.set(id, { w: box.w, h: box.h });
        Matter.Composite.add(this.engine.world, body);
      } else {
        Matter.Body.setPosition(body, { x: box.x, y: box.y });
        Matter.Body.setVelocity(body, { x: 0, y: 0 });
        Matter.Body.setAngularVelocity(body, 0);
        Matter.Sleeping.set(body, true);
      }
    }
    for (const [id, body] of [...this.bodies]) {
      if (!boxes.has(id)) {
        Matter.Composite.remove(this.engine.world, body);
        this.bodies.delete(id);
        this.sizes.delete(id);
      }
    }
  }

  private setBounds(width: number, height: number) {
    if (this.width === width && this.height === height) return;
    for (const wall of this.walls) Matter.Composite.remove(this.engine.world, wall);
    this.width = width;
    this.height = height;
    const t = 40;
    const opts = { isStatic: true, friction: 0.1, restitution: 0.02 };
    this.walls = [
      Matter.Bodies.rectangle(width / 2, -t / 2, width + 2 * t, t, opts),
      Matter.Bodies.rectangle(width / 2, height + t / 2, width + 2 * t, t, opts),
      Matter.Bodies.rectangle(-t / 2, height / 2, t, height + 2 * t, opts),
      Matter.Bodies.rectangle(width + t / 2, height / 2, t, height + 2 * t, opts)
    ];
    Matter.Composite.add(this.engine.world, this.walls);
  }

  begin(id: string) {
    const body = this.bodies.get(id);
    if (!body) return;
    Matter.Sleeping.set(body, false);
    Matter.Body.setVelocity(body, { x: 0, y: 0 });
    Matter.Body.setAngularVelocity(body, 0);
  }

  moveTo(id: string, x: number, y: number) {
    const body = this.bodies.get(id);
    if (!body) return;
    Matter.Body.setPosition(body, { x, y });
    Matter.Body.setVelocity(body, { x: 0, y: 0 });
  }

  release(id: string, vx: number, vy: number) {
    const body = this.bodies.get(id);
    if (!body) return;
    Matter.Body.setVelocity(body, { x: vx, y: vy });
    Matter.Body.setAngularVelocity(body, 0);
  }

  step(dt = 16.666) {
    Matter.Engine.update(this.engine, dt);
  }

  read(): Map<string, CardBox> {
    const out = new Map<string, CardBox>();
    for (const [id, body] of this.bodies) {
      const size = this.sizes.get(id)!;
      out.set(id, { x: body.position.x, y: body.position.y, w: size.w, h: size.h });
    }
    return out;
  }

  isSettled() {
    for (const body of this.bodies.values()) if (!body.isSleeping) return false;
    return true;
  }

  destroy() {
    Matter.Composite.clear(this.engine.world, false, true);
    Matter.Engine.clear(this.engine);
  }
}
