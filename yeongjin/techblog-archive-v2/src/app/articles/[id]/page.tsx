import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { KIND_LABEL } from "@/components/article/kinds";
import { BookmarkButton, MarkRead } from "@/components/article/ArticleActions";
import { ReadToggle } from "@/components/common/ReadState";
import { BackLink } from "@/components/common/BackNav";
import { formatDate } from "@/components/common/CompanyBadge";
import { PerspectiveSheet } from "@/components/article/PerspectiveSheet";
import { ReadingDigest } from "@/components/article/ReadingDigest";
import { DetailCard, DetailItem, DetailQA } from "@/components/article/DetailCard";
import { collectAnnotations, excerptExists } from "@/core/1-analyze/annotate";
import { companyById } from "@/core/0-collect/companies";
import { companyLogo } from "@/core/0-collect/logos";
import { EXPERIENCE_META } from "@/core/2-classify/taxonomy";
import { cls, headlineOf } from "@/core/3-place/home";
import { splitBlocks } from "@/core/0-collect/content";
import { requireUser } from "@/core/shared/auth";
import { getArticle } from "@/core/shared/db";
import { pointsOf, type ReadingGuide } from "@/core/shared/types";
import { TrackView } from "@/components/common/TrackView";

/**
 * 2026-10-15 상세 화면 정리 — 핵심 내용 · 결론부터 말하면 · 기획자 관점 보기 · 더 들어가 볼까요? · 원문에서 짚어 볼 문장은
 * 화면에서 숨겨 둔다(한눈에 보기 · 기획 포인트는 그대로 보인다). 코드와 데이터는 그대로라 true 로 바꾸면 다시 보인다.
 */
const SHOW_ANALYSIS = false;

/** 탭 제목은 글마다 다르게 하지 않고 하나로 통일 — GA에서 글 상세를 한 줄로 본다 */
export const metadata: Metadata = { title: "아티클" };

export default async function ArticlePage({ params }: PageProps<"/articles/[id]">) {
  await connection();
  const { id } = await params;
  await requireUser(`/articles/${id}`); // 글 상세는 로그인한 사람만 — proxy 가 먼저 막고, 여기서 한 번 더
  const a = await getArticle(Number(id));
  if (!a) notFound();
  const l = a.learning;
  const c = companyById(a.companyId);
  const logo = companyLogo(a.companyId);
  const k = cls(a);
  const headline = headlineOf(a);
  // 칩은 쉬운 말인 경험 이름 하나만 — 영어 제품 패턴 이름은 상세 첫 화면에서 뺀다
  const experience = k?.experience && k.fit !== "NONE" ? EXPERIENCE_META[k.experience].short : null;

  // 원문 전체는 싣지 않는다(저작권) — 서버에서 짧은 발췌만 만들어 화면으로 보낸다. 원문은 "원문에서 보기"로 원래 블로그에서 읽는다.
  const anns = l && SHOW_ANALYSIS ? collectAnnotations(l) : [];
  // AI 가 고른 핵심 문장 중 원문에 실제로 있는 것만 인용으로 보여 준다(없는 문장은 인용 부호 없이 설명만)
  const keyLines = anns.map((x) => ({ ...x, quoted: !!x.excerpt && excerptExists(a.contentHtml, x.excerpt) }));
  const blocks = SHOW_ANALYSIS ? splitBlocks(a.contentHtml) : [];
  const guideQuotes = (a.guide?.sections ?? []).map((s) =>
    s.blocks
      .map((n) => blocks[n - 1])
      .filter((b) => b && !b.heading && b.text.length >= 25)
      .map((b) => shortQuote(b.text)),
  );
  const concepts = l?.concepts ?? [];
  const tools = l?.tools ?? [];
  // 한눈에 보기(overview) · 기획 포인트(points) — 글 상세 요약이 있으면 그것으로, 없으면 예전 가이드(reading_guide)의 lead·points 로
  const o = l?.overview;
  const digest: ReadingGuide | null = o
    ? {
        lead: { what: o.what, why: o.why, how: o.actions, soWhat: o.results },
        points: pointsOf(l),
        sections: a.guide?.sections ?? [],
        terms: a.guide?.terms ?? [],
      }
    : a.guide;

  return (
    <article className="mx-auto max-w-[720px]">
      <MarkRead id={a.id} />
      {/* 읽는 순서: 어느 회사 글인지 → 원제목 → 핵심 카피 → AI 정리 안내 → 경험 태그 → 한눈에 보기 → 읽기 전에 알아두면 좋은 개념 → 글에 나온 사내 도구 → 읽은 후에 얻어가는 기획 포인트 → 원문에서 보기 */}
      <div className="flex items-center justify-between gap-3">
        {/* 회사 로고·이름 → 피드에서 이 회사 글만(회사 필터가 켜진 채로). 원래 블로그는 아래 "원문에서 보기"로 간다 */}
        <Link href={`/feed?company=${a.companyId}`} className="flex min-w-0 items-center gap-2.5">
          <span
            className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-white text-sm font-bold"
            style={{ color: c.color }}
          >
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="" className="size-6 object-contain" />
            ) : (
              c.name.slice(0, 1)
            )}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold">{c.name} 기술 블로그</span>
            <span className="block text-xs text-ink-3">{formatDate(a.publishedAt)} 발행</span>
          </span>
        </Link>
        <span className="flex shrink-0 items-center gap-1.5">
          <ReadToggle id={a.id} />
          <BookmarkButton id={a.id} />
        </span>
      </div>

      {a.status === "excluded" && (
        <p className="mt-4 rounded-xl bg-before p-3 text-sm text-ink-2">
          AI가 기획 관점이 부족하다고 판단해 제외한 글이에요 — {a.exclusionReason}
        </p>
      )}
      {a.status === "pending" && (
        <p className="mt-4 rounded-xl bg-brand-soft p-3 text-sm text-brand">아직 AI 분석 전인 글이에요. 원문만 보여드려요.</p>
      )}

      {/*
        제목 = 목록 카드와 같은 제목 문장(headlineOf — 없으면 원제목). 2026-11-16 목록·상세 통일.
        원문 제목은 출처 정보로 회사 줄 바로 아래에 — 제목 문장이 원제목과 같으면(규칙에 걸려 원제목을 쓰는 글) 한 번만
      */}
      {headline !== a.title && <p className="mt-5 text-sm leading-relaxed text-ink-3">{a.title}</p>}
      <h1 className={`${headline !== a.title ? "mt-1.5" : "mt-6"} text-[26px] font-bold leading-snug tracking-tight md:text-[30px]`}>
        {headline}
      </h1>

      {l && (
        <>
          <p className="mt-4 flex items-center gap-1.5 text-sm text-ink-3">
            <span className="text-brand">✦</span> AI가 원문을 분석해서 정리했어요 · {l.readingTime}분
          </p>
          {/* 경험 칩 + 태그 — 태그를 누르면 피드에서 그 태그 글만(피드 태그 필터와 같은 주소). 검색도 태그를 기준으로 찾는다 */}
          {(experience || l.tags.length > 0) && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {experience && (
                <span className="rounded-full bg-brand-soft px-3 py-1 text-sm font-semibold text-brand">{experience}</span>
              )}
              {l.tags.map((t) => (
                <Link
                  key={t}
                  href={`/feed?tag=${encodeURIComponent(t)}`}
                  className="rounded-full border border-line bg-surface px-3 py-1 text-sm text-ink-2 transition hover:border-ink-3 hover:text-ink"
                >
                  #{t}
                </Link>
              ))}
            </div>
          )}
        </>
      )}

      {/* 한눈에 보기는 늘 보이고, 그 아래 "더 들어가 볼까요?" 칸만 SHOW_ANALYSIS 를 따른다 */}
      {digest && (
        <div className="mt-6">
          <ReadingDigest guide={digest} quotes={guideQuotes} sourceUrl={a.url} showSections={SHOW_ANALYSIS} />
        </div>
      )}

      {/*
        한눈에 보기 · 개념 · 기획 포인트는 같은 틀(DetailCard) — 흰 박스 안에 영문 머리말 → 제목 → 안내 → 회색 칸들.
        개념 칸은 개념 이름 → 무슨 뜻이에요? → 이 글에서 왜 나와요?, 사내 도구는 개념 박스 아래쪽에 각주처럼 한 줄씩
      */}
      {(concepts.length > 0 || tools.length > 0) && (
        <div className="mt-5">
          <DetailCard eyebrow="CONCEPTS" ga="concepts" title="읽기 전에 알아두면 좋은 개념" desc="이 글을 따라가는 데 꼭 필요한 개념만 골랐어요.">
            {concepts.length > 0 && (
              <ul className="grid gap-3">
                {concepts.map((x) => (
                  <DetailItem key={x.term} as="li">
                    <p className="font-bold">{x.term}</p>
                    <dl className="mt-2.5 space-y-2.5">
                      <DetailQA q="무슨 뜻이에요?">{x.what}</DetailQA>
                      <DetailQA q="이 글에서 왜 나와요?">{x.why}</DetailQA>
                    </dl>
                  </DetailItem>
                ))}
              </ul>
            )}
            {/* 사내 도구 — 외부 서비스인지 사내 전용인지 헷갈릴 이름만. 개념 칸보다 가볍게 */}
            {tools.length > 0 && (
              <TrackView
                event="content_section_view"
                params={{ content_section: "tools" }}
                className={concepts.length > 0 ? "mt-5 border-t border-line pt-4" : ""}
              >
                <h3 className="text-xs font-bold text-ink-3">글에 나온 사내 도구</h3>
                <ul className="mt-2 space-y-1.5">
                  {tools.map((t) => (
                    <li key={t.name} className="text-sm leading-relaxed text-ink-2">
                      <b className="font-semibold text-ink">{t.name}</b> — {t.description}
                    </li>
                  ))}
                </ul>
              </TrackView>
            )}
          </DetailCard>
        </div>
      )}

      {/* 기획 포인트 — 원래 한눈에 보기 박스 안에 있던 것을 글을 다 읽은 뒤의 자리(개념 다음)로 옮겼다 */}
      {digest && digest.points.length > 0 && (
        <div className="mt-5">
          <DetailCard eyebrow="POINTS" ga="points" title="읽은 후에 얻어가는 기획 포인트" desc="내 서비스를 기획할 때 가져가 볼 만한 점이에요.">
            <ul className="grid gap-3">
              {digest.points.map((p) => (
                <DetailItem key={p} as="li">
                  <p className="flex gap-2 leading-relaxed">
                    <span className="font-bold text-brand">✓</span>
                    {p}
                  </p>
                </DetailItem>
              ))}
            </ul>
          </DetailCard>
        </div>
      )}

      {l && SHOW_ANALYSIS && (
        <>
          <section className="mt-7 border-t border-line pt-6">
            <h2 className="text-sm font-bold text-ink-3">핵심 내용</h2>
            <ul className="mt-2.5 space-y-1.5">
              {l.quickView.summary.map((s) => (
                <li key={s} className="flex gap-2 leading-relaxed text-ink-2">
                  <span className="mt-2.5 size-1 shrink-0 rounded-full bg-ink-3" />
                  {s}
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-8">
            <h2 className="text-sm font-bold text-ink-3">결론부터 말하면</h2>
            <p className="mt-1.5 text-[18px] font-semibold leading-relaxed">
              {l.conclusion.replace(/^결론부터 말하면[,\s]*/, "")}
            </p>
            <div className="mt-4 rounded-2xl bg-before p-4">
              <p className="text-xs font-bold tracking-wide text-ink-3">BEFORE</p>
              <p className="mt-1 leading-relaxed">{l.before}</p>
            </div>
            <div className="my-1 text-center text-ink-3" aria-hidden>
              ↓
            </div>
            <div className="rounded-2xl bg-after p-4">
              <p className="text-xs font-bold tracking-wide text-[var(--exp-ink)]">AFTER</p>
              <p className="mt-1 leading-relaxed">{l.after}</p>
            </div>
          </section>

          <div className="mt-6">
            <PerspectiveSheet l={l} />
          </div>
        </>
      )}


      {keyLines.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-bold">원문에서 짚어 볼 문장</h2>
          <p className="mt-1 text-sm text-ink-3">원문의 핵심 문장과, 기획자 관점에서 왜 중요한지예요.</p>
          <ul className="mt-4 space-y-3">
            {keyLines.map((m) => (
              <li key={m.id} className="rounded-2xl border border-line bg-surface p-4">
                <span className={`rounded px-1.5 py-0.5 text-[11px] font-bold ${KIND_LABEL[m.kind].chip}`}>{KIND_LABEL[m.kind].label}</span>
                {m.quoted && (
                  <blockquote className="mt-2 border-l-2 border-ink/20 pl-3 text-[15px] leading-relaxed text-ink">
                    &ldquo;{m.excerpt}&rdquo;
                  </blockquote>
                )}
                <p className="mt-2 text-sm leading-relaxed text-ink-2">
                  <b className="text-ink">{m.title}</b> — {m.body}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 원문에서 보기 CTA — 스크롤하는 동안 하단 탭바(약 57px) 바로 위에 붙어 있다가 글 끝에서 제자리에 놓인다.
          탭바 높이가 기기마다 조금 달라도 사이로 본문이 비치지 않게 아래 12px 를 배경색 그림자로 채운다(아래 링크의 mt-3 만큼) */}
      <div className="sticky bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-20 mt-6 bg-linear-to-t from-bg from-60% to-bg/0 pb-2 pt-6 shadow-[0_12px_0_0_var(--bg)]">
        <a
          href={a.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center rounded-2xl bg-ink py-4 font-bold text-white transition hover:brightness-125"
        >
          원문에서 보기 ↗
        </a>
        <p className="mt-2 text-center text-xs text-ink-3">전체 글은 {c.name} 기술 블로그에서 읽어요</p>
      </div>
      {/* 들어온 화면(검색 결과·피드·홈)으로 — 맨 위 고정 바 왼쪽의 "이전"과 같다 */}
      <BackLink className="mx-auto mt-3 block text-center text-sm text-ink-3" />
    </article>
  );
}

/** 근거 문장 발췌 — 문단 앞부분을 문장 단위로 120자 안에서 자른다 */
function shortQuote(text: string, max = 120): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("다. "), cut.lastIndexOf("요. "));
  return end > 40 ? cut.slice(0, end + 1).trim() : `${cut.trim()}…`;
}
