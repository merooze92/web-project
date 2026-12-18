export const compareEventCodesDescending = (leftCode, rightCode) => {
  if (leftCode === rightCode) return 0;
  return leftCode < rightCode ? 1 : -1;
};

export const hasWorkshopOverlapViolation = (windows) => {
  const points = [];

  for (const window of windows) {
    points.push({ time: new Date(window.start), delta: 1 });
    points.push({ time: new Date(window.end), delta: -1 });
  }

  points.sort((left, right) => {
    const timeDifference = left.time - right.time;
    return timeDifference || left.delta - right.delta;
  });

  let active = 0;

  for (const point of points) {
    active += point.delta;
    if (active > 2) return true;
  }

  return false;
};
