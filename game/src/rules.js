// Curling rules: what counts in the house, how an end is scored, who
// holds the hammer next, and when a stone is taken off the sheet.
// Pure functions over stone lists — the scoreboard never guesses.

import { MATCH, SHEET, distance } from './config.js';

export function distanceToButton(stone) {
  return distance(stone.x, stone.y, SHEET.houseX, SHEET.houseY);
}

// A stone counts when any part of it touches the outer ring.
export function isInHouse(stone) {
  return (
    !stone.removed &&
    distanceToButton(stone) <= SHEET.houseRadius + SHEET.stoneRadius
  );
}

export function isGuard(stone) {
  return (
    !stone.removed &&
    stone.y > SHEET.teeY &&
    stone.y < SHEET.hogLineY &&
    Math.abs(stone.x - SHEET.centreX) < 190
  );
}

export function stonesInPlay(stones) {
  return stones.filter((stone) => !stone.removed);
}

export function sortedByButton(stones) {
  return stonesInPlay(stones)
    .filter(isInHouse)
    .sort((a, b) => distanceToButton(a) - distanceToButton(b));
}

// The shot stone: closest to the button. null on a blank house.
export function shotStone(stones) {
  const ranked = sortedByButton(stones);
  return ranked.length ? ranked[0] : null;
}

// Score an end the real way: only one team scores, one point for each of
// its stones closer to the button than the opponent's best stone.
export function scoreEnd(stones) {
  const ranked = sortedByButton(stones);
  if (!ranked.length) {
    return { scoringTeam: null, points: 0, counting: [], blank: true };
  }
  const scoringTeam = ranked[0].team;
  const counting = [];
  for (const stone of ranked) {
    if (stone.team !== scoringTeam) break;
    counting.push(stone);
  }
  return {
    scoringTeam,
    points: counting.length,
    counting,
    blank: false,
  };
}

// Live "if the end stopped now" read for the HUD and the AI.
export function liveScore(stones) {
  const result = scoreEnd(stones);
  return {
    team: result.scoringTeam,
    points: result.points,
    countingIds: new Set(result.counting.map((stone) => stone.id)),
  };
}

// Hammer goes to the team that did not score; a blank end keeps it.
export function hammerAfterEnd(currentHammer, endResult) {
  if (endResult.blank || endResult.scoringTeam === null) return currentHammer;
  return endResult.scoringTeam === 0 ? 1 : 0;
}

// Throwing order for one stone: the hammer team always throws last,
// so the other team leads off and they alternate from there.
export function teamToThrow(hammerTeam, stonesThrown) {
  const firstTeam = hammerTeam === 0 ? 1 : 0;
  return stonesThrown % 2 === 0 ? firstTeam : hammerTeam;
}

export function stonesLeftForTeam(team, stonesThrown, hammerTeam) {
  let thrown = 0;
  for (let i = 0; i < stonesThrown; i += 1) {
    if (teamToThrow(hammerTeam, i) === team) thrown += 1;
  }
  return MATCH.stonesPerTeam - thrown;
}

// Decide a finished stone's fate once everything stops.
// Returns 'keep', 'hog' (never crossed, touched nothing), 'back' or 'side'.
export function stoneFate(stone) {
  if (stone.y + SHEET.stoneRadius < SHEET.backLineY) return 'back';
  if (
    stone.x - SHEET.stoneRadius < SHEET.left ||
    stone.x + SHEET.stoneRadius > SHEET.right
  ) {
    return 'side';
  }
  if (!stone.crossedHog && !stone.touchedStone && stone.y > SHEET.hogLineY) {
    return 'hog';
  }
  return 'keep';
}

// Free-guard zone: before the fifth stone of the end, an opponent guard
// between hog line and tee may not be removed from play.
export function protectedGuardIds(stones, stonesThrown, throwingTeam) {
  if (stonesThrown >= MATCH.freeGuardUntil) return new Set();
  return new Set(
    stones
      .filter((stone) => stone.team !== throwingTeam && isGuard(stone))
      .map((stone) => stone.id),
  );
}

export function matchWinner(scores, endsPlayed) {
  if (endsPlayed < MATCH.ends) return null;
  if (scores[0] === scores[1]) return null; // tied: extra end decides
  return scores[0] > scores[1] ? 0 : 1;
}

export function endLabel(endNumber) {
  if (endNumber <= MATCH.ends) return `END ${endNumber} OF ${MATCH.ends}`;
  return `EXTRA END ${endNumber - MATCH.ends}`;
}
