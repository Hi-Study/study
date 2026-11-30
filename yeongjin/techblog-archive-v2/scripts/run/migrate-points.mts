import { log } from "../_env.mts";
import { listArticles, saveLearning } from "../../src/core/shared/db";
import type { Learning } from "../../src/core/shared/types";

// 사용: npm run migrate-points -- --dry   (먼저 몇 건 바뀌는지 보기)
//       npm run migrate-points           (실제로 옮기기)
//
// 2026-11-24 이름 통일(overview / concepts / tools / points) — 기획 포인트를 learning.overview.takeaways 에서
// learning.points 로 옮긴다. 화면은 두 자리를 다 읽으니(pointsOf) 옮기기 전·후 모두 그대로 보인다.
// ⚠ 이 코드가 배포된 뒤에 돌린다 — 예전 코드는 overview.takeaways 만 읽어서, 먼저 옮기면 배포 사이트에서 기획 포인트가 사라진다.
const dry = process.argv.includes("--dry");

let moved = 0;
for (const status of ["included", "excluded", "pending"] as const) {
  for (const a of await listArticles(status)) {
    const l = a.learning;
    const old = l?.overview?.takeaways;
    if (!l || !old) continue;
    const { takeaways: _old, ...overview } = l.overview!;
    const next: Learning = { ...l, overview, points: l.points ?? old };
    moved++;
    if (dry) log(`#${a.id} ${old.length}개 → points`);
    else await saveLearning(a.id, next);
  }
}
log(`${dry ? "옮길 글" : "옮긴 글"} ${moved}건`);
