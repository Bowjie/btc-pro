export class SmaStep {
  private readonly period: number;
  private readonly window: Float64Array;
  private count = 0;
  private position = 0;
  private sum = 0;

  constructor(period: number) {
    this.period = period;
    this.window = new Float64Array(period);
  }

  next(value: number, commit = true): number {
    const full = this.count === this.period;
    const sum = this.sum - (full ? this.window[this.position] : 0) + value;
    const count = full ? this.count : this.count + 1;
    if (commit) {
      this.window[this.position] = value;
      this.position = (this.position + 1) % this.period;
      this.sum = sum;
      this.count = count;
    }
    return count === this.period ? sum / this.period : NaN;
  }
}

class SmoothingStep {
  private readonly period: number;
  private readonly factor: number;
  private count = 0;
  private seedSum = 0;
  private previous = NaN;

  constructor(period: number, factor: number) {
    this.period = period;
    this.factor = factor;
  }

  next(value: number, commit = true): number {
    let result: number;
    let seedSum = this.seedSum;
    if (this.count === this.period) {
      result = this.previous + this.factor * (value - this.previous);
    } else {
      seedSum += value;
      result = this.count + 1 === this.period ? seedSum / this.period : NaN;
    }
    if (commit) {
      if (this.count < this.period) this.count += 1;
      this.seedSum = seedSum;
      this.previous = result;
    }
    return result;
  }
}

export class EmaStep extends SmoothingStep {
  constructor(period: number) {
    super(period, 2 / (period + 1));
  }
}

export class RmaStep extends SmoothingStep {
  constructor(period: number) {
    super(period, 1 / period);
  }
}

export class WindowStep {
  private readonly size: number;
  private readonly values: Float64Array;
  private readonly scratch: Float64Array;
  private count = 0;
  private position = 0;

  constructor(size: number) {
    this.size = size;
    this.values = new Float64Array(size);
    this.scratch = new Float64Array(size);
  }

  next(value: number, commit = true): Float64Array | null {
    const full = this.count === this.size;
    const count = full ? this.count : this.count + 1;
    let result: Float64Array | null = null;
    if (count === this.size) {
      const oldest = full ? this.position + 1 : 0;
      for (let offset = 0; offset < this.size - 1; offset += 1) {
        this.scratch[offset] = this.values[(oldest + offset) % this.size];
      }
      this.scratch[this.size - 1] = value;
      result = this.scratch;
    }
    if (commit) {
      this.values[this.position] = value;
      this.position = (this.position + 1) % this.size;
      this.count = count;
    }
    return result;
  }
}

export function mean(values: ArrayLike<number>): number {
  if (values.length === 0) return NaN;
  let sum = 0;
  for (let index = 0; index < values.length; index += 1) sum += values[index];
  return sum / values.length;
}

export function populationStdDev(values: ArrayLike<number>, average = mean(values)): number {
  if (values.length === 0) return NaN;
  let squares = 0;
  for (let index = 0; index < values.length; index += 1) {
    const difference = values[index] - average;
    squares += difference * difference;
  }
  return Math.sqrt(squares / values.length);
}
