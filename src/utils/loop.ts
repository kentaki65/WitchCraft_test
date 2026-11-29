export function createInterval<T = void>(
  interval: number,
  callback: (event: T) => void
): (event: T) => void {
  let tickCount = 0;

  return (event: T) => {
    tickCount++;

    if (tickCount % interval === 0) {
      callback(event);
    }
  };
}