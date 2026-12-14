import type { DriveInput } from "./car";

type HoldKey = "left" | "right" | "gas" | "brake" | "drift";

export class Controls {
  readonly input: DriveInput = { throttle: 0, brake: 0, steer: 0, handbrake: false };
  private readonly held = new Set<HoldKey>();
  private readonly keys = new Set<string>();
  private readonly pointers = new Map<number, HoldKey>();
  onActivity: (() => void) | null = null;

  constructor(root: HTMLElement) {
    const buttons = root.querySelectorAll<HTMLElement>("[data-control]");
    buttons.forEach((button) => {
      const action = button.dataset.control as HoldKey;
      button.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        this.pointers.set(event.pointerId, action);
        this.held.add(action);
        button.classList.add("is-held");
        this.onActivity?.();
      });
      const release = (event: PointerEvent) => {
        const mapped = this.pointers.get(event.pointerId);
        if (mapped) {
          this.pointers.delete(event.pointerId);
          if (![...this.pointers.values()].includes(mapped)) this.held.delete(mapped);
          if (!this.held.has(mapped)) {
            root
              .querySelectorAll<HTMLElement>(`[data-control="${mapped}"]`)
              .forEach((el) => el.classList.remove("is-held"));
          }
        }
      };
      button.addEventListener("pointerup", release);
      button.addEventListener("pointercancel", release);
      button.addEventListener("lostpointercapture", release);
    });

    window.addEventListener("keydown", (event) => {
      const key = event.key.toLowerCase();
      this.keys.add(key);
      if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) event.preventDefault();
      if (key === "m") this.onToggleSound?.();
      if (key === "escape" || key === "p") this.onPause?.();
      this.onActivity?.();
    });
    window.addEventListener("keyup", (event) => {
      this.keys.delete(event.key.toLowerCase());
    });
    window.addEventListener("blur", () => {
      this.keys.clear();
      this.held.clear();
      this.pointers.clear();
      root.querySelectorAll(".is-held").forEach((el) => el.classList.remove("is-held"));
    });
  }

  onToggleSound: (() => void) | null = null;
  onPause: (() => void) | null = null;

  sample(): DriveInput {
    const keys = this.keys;
    const left = this.held.has("left") || keys.has("a") || keys.has("arrowleft");
    const right = this.held.has("right") || keys.has("d") || keys.has("arrowright");
    const gas = this.held.has("gas") || keys.has("w") || keys.has("arrowup");
    const brake = this.held.has("brake") || keys.has("s") || keys.has("arrowdown");
    const drift = this.held.has("drift") || keys.has(" ");
    // Positive steer turns the car to its left. The chase camera sits behind
    // the car, so increasing `heading` swings the nose toward screen-left.
    this.input.steer = (left ? 1 : 0) - (right ? 1 : 0);
    this.input.throttle = gas ? 1 : 0;
    this.input.brake = brake ? 1 : 0;
    this.input.handbrake = drift;
    return this.input;
  }

  clear(): void {
    this.held.clear();
    this.pointers.clear();
    this.keys.clear();
    document.querySelectorAll(".is-held").forEach((el) => el.classList.remove("is-held"));
  }
}
