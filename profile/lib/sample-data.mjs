export function getSampleGithubData(username) {
  // Deterministic 53-week contribution calendar ending 2026-12-16
  const end = new Date('2026-12-16T00:00:00Z');
  const start = new Date(end);
  start.setUTCDate(end.getUTCDate() - 370);
  // Align start to Sunday
  while (start.getUTCDay() !== 0) {
    start.setUTCDate(start.getUTCDate() - 1);
  }

  const weeks = [];
  let cur = new Date(start);
  let totalContributions = 0;
  let dayIdx = 0;

  while (cur <= end) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      if (cur <= end) {
        const dateStr = cur.toISOString().slice(0, 10);
        // Deterministic pattern with a 21-day longest streak around days 180..200 and a 6-day current streak
        const inLongest = dayIdx >= 180 && dayIdx <= 200;
        const inCurrent = cur >= new Date('2026-12-11T00:00:00Z');
        const pseudo = (dayIdx * 37 + d * 13) % 11;
        let count = 0;
        if (inLongest) {
          count = 2 + (pseudo % 5);
        } else if (inCurrent) {
          count = 1 + (pseudo % 4);
        } else if (pseudo > 3) {
          count = (pseudo - 3);
        }
        totalContributions += count;
        const level =
          count === 0 ? 'NONE' :
          count <= 2 ? 'FIRST_QUARTILE' :
          count <= 4 ? 'SECOND_QUARTILE' :
          count <= 6 ? 'THIRD_QUARTILE' : 'FOURTH_QUARTILE';
        days.push({ date: dateStr, contributionCount: count, contributionLevel: level });
      }
      cur.setUTCDate(cur.getUTCDate() + 1);
      dayIdx++;
    }
    weeks.push({ contributionDays: days });
  }

  return {
    isSample: true,
    username,
    followers: 24,
    repos: 18,
    stars: 42,
    commits: 412,
    pullRequests: 19,
    issues: 14,
    calendar: {
      totalContributions,
      weeks,
    },
    languages: [
      { name: 'Python', size: 640000 },
      { name: 'TypeScript', size: 150000 },
      { name: 'JavaScript', size: 110000 },
      { name: 'HTML', size: 50000 },
      { name: 'CSS', size: 30000 },
      { name: 'Shell', size: 20000 },
    ],
  };
}
