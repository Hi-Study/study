import { log } from "../_env.mts";
import { listArticles } from "../../src/core/shared/db";

// 사용: npm run verify-detail-v2 — 포함된 글의 상세 v2 반영 현황(감사). DB 는 읽기만 한다.
const rows = await listArticles("included");
const v2 = rows.filter((a) => a.learning?.detailPromptVersion === 2);
const notV2 = rows.filter((a) => a.learning?.detailPromptVersion !== 2).map((a) => a.id);
const lostMeta = v2.filter((a) => !a.learning!.classification || !a.learning!.tags?.length || !a.learning!.cardHeadline).map((a) => a.id);
const noOverview = v2.filter((a) => !a.learning!.overview?.what).map((a) => a.id);
const withTools = v2.filter((a) => a.learning!.tools?.length);

log(`포함 ${rows.length}건 · v2 ${v2.length}건 · v2 아님 ${notV2.length}건`);
if (notV2.length) log(`  v2 아닌 ID: ${notV2.sort((a, b) => a - b).join(",")}`);
// 실패 이유 — 자동 처리가 남긴 learning.detailError. 3번 실패한 글은 자동으로 다시 하지 않는다
for (const a of rows.filter((x) => x.learning?.detailPromptVersion !== 2).sort((x, y) => x.id - y.id)) {
  const e = a.learning?.detailError;
  // 한도 초과는 횟수에 넣지 않는다 — 0번이어도 마지막 실패 이유는 남아 있다
  const count = e ? (e.attempts >= 3 ? "3번 실패(자동 재시도 끝)" : `실패 ${e.attempts}번(한도 초과 제외)`) : "";
  log(`    #${a.id} ${e ? `${count} · 마지막 ${e.at.slice(0, 16)} ${e.reason}` : "이유 기록 없음(기록 기능 이전 실패)"}`);
}
// 누가 어떤 모델로 만들었는지(learning.detailSource) — 다시 백필할 글을 고를 때 본다
const bySource = new Map<string, number[]>();
for (const a of v2) {
  const s = a.learning!.detailSource;
  const key = s ? `${s.by} · ${s.model}` : "기록 없음";
  bySource.set(key, [...(bySource.get(key) ?? []), a.id]);
}
log(`  만든 사람 · 모델:`);
for (const [key, list] of [...bySource].sort((x, y) => y[1].length - x[1].length)) {
  log(`    ${key} ${list.length}건${key.includes("gemini") || key === "기록 없음" ? `: ${list.sort((x, y) => x - y).join(",")}` : ""}`);
}
log(`  요약 없는 v2: ${noOverview.join(",") || "없음"}`);
log(`  분류·태그·카드 문구가 빠진 v2: ${lostMeta.join(",") || "없음"}`);
log(`  도구가 있는 글 ${withTools.length}건: ${withTools.map((a) => `#${a.id} ${a.learning!.tools!.map((t) => t.name).join("/")}`).join(", ") || "없음"}`);
const n = (k: "concepts" | "tools") => v2.reduce((s, a) => s + (a.learning![k]?.length ?? 0), 0);
log(`  평균 개념 ${(n("concepts") / (v2.length || 1)).toFixed(1)}개`);
