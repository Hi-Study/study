/** 공용 — 단계 사이를 오가는 데이터 모양 */
import type {
  ArticleType,
  Beneficiary,
  Burden,
  ExperienceKey,
  ExperiencePattern,
  Fit,
  ProductPatternKey,
  TechKey,
} from "../2-classify/taxonomy";

export type Audience = "PM" | "기획자" | "디자이너" | "데이터분석가" | "프로덕트오너";

/**
 * 경험 분류 — 피그마 구조화 프로세스를 단계별로 담는다.
 * experience 는 burden 에서 코드가 정한다(1:1). fit=NONE 이면 burden/experience 가 비고 articleType 이 붙는다.
 */
export interface Classification {
  /** 분류 프롬프트 버전 — 기준이 바뀌면 낮은 버전만 다시 돌린다 */
  version?: number;
  facts: { problem: string; change: string; technology: string; result: string };
  burden: Burden | null;
  beneficiary: Beneficiary;
  /** 사용자 관점 해석 — 부담을 사용자의 행동으로 쓴 문장 ("결과가 나올 때까지 기다림") */
  interpretation: string;
  fit: Fit;
  /** fit 판단 근거 — 원문 그대로의 문장. 원문에서 못 찾으면 STRONG 은 WEAK 로 내려간다 */
  evidence: string;
  experience: ExperienceKey | null;
  secondary: ExperienceKey[];
  productPattern: ProductPatternKey | null;
  technologies: TechKey[];
  articleType: ArticleType | null;
  /** v3: "더 들어가 볼까요?" 칸별 매핑 — 홈 분류의 근거를 상세 화면의 칸으로 추적할 수 있다 */
  sections?: SectionMapping[];
  /** 대표 경험을 정한 칸 번호(1부터) */
  primarySection?: number | null;
  /** 단어 사전 교차 확인에서 AI 판단과 어긋난 칸 — 자동으로 바꾸지 않고 점검용으로만 남긴다 */
  review?: string[];
}

/**
 * 칸 하나의 경험 사슬:
 * ① 누가(사람·팀·기술적 문제) 어떤 어려움을 겪었고 → ② 그 어려움으로 어떤 부담이 생겨서
 * → ③ 어떤 기술로 어떻게 좋은 방향으로 개선했다 → 그 경험(burden → experience)
 * 세 고리 중 하나라도 비면 그 칸은 경험이 없다(burden=null).
 */
export interface SectionMapping {
  n: number;
  /** ① 누가 — 사람·팀 또는 기술적 문제 */
  subject: string;
  /** ① 어떤 어려움 */
  difficulty: string;
  /** ② 그 어려움으로 생긴 부담 (사람이 하게 된 일) */
  burdenText: string;
  /** ③ 어떤 기술로 어떻게 개선했나 */
  improvement: string;
  burden: Burden | null;
  /** 결말이 실제 결과인가 (의도·필요·시작이 아니고, 숫자가 근거 블록에 있음) */
  result: boolean;
}

/** 2차 상세 분석 결과 — articles.learning_json */
export interface Learning {
  /**
   * 제목 문장 — 목록 카드와 글 상세 맨 위에 똑같이 쓴다(1-analyze/headline.ts). 규칙에 걸려 버렸으면 비어 있고 화면은 원제목.
   * 2026-11-16 전에는 분류 단계에서 만들었다.
   */
  cardHeadline?: string;
  /** 제목 문장을 몇 번째 기준으로 만들었나 — 2 = 상세 분석 단계 통일 기준 */
  headlineVersion?: number;
  /** 홈 "이런 문제를 어떻게 풀었을까요?" 카드 — 문제 제목 + 어떻게 풀었는지 요약 (쉬운 말) */
  problemCard?: { title: string; summary: string };
  classification?: Classification;
  /** 예전 상세 제목(미끼 문장) — 2026-11-16 제목 문장(cardHeadline)으로 통일하며 더 만들지 않는다. 예전 글에만 남아 있다 */
  hook?: string;
  tags: string[];
  audience: Audience;
  difficulty: "입문" | "중급" | "심화";
  readingTime: number;
  conclusion: string;
  before: string;
  after: string;
  experiencePattern: ExperiencePattern;
  productPatterns: string[];
  plannerQuestions: string[];
  tradeoffs: { benefits: string[]; considerations: string[] };
  quickView: { summary: string[]; whyItMatters: string[]; keywords: string[] };
  problem: { items: { title: string; description: string; originalExcerpt: string }[] };
  technology: {
    name: string;
    simpleExplanation: string;
    plannerExplanation: string;
    originalExcerpt: string;
  }[];
  experienceImpact: {
    technology: string;
    capability: string;
    uxImpact: string;
    description: string;
    originalExcerpt: string;
  }[];
  discussionQuestions: { question: string; options: string[] }[];
  /** 글 상세 "한눈에 보기" 요약 — 따로 만든다(없는 글은 npm run backfill-detail). 없으면 화면은 가이드의 lead·points 를 쓴다 */
  overview?: Overview;
  /** "읽기 전에 알아두면 좋은 개념" — overview 와 한 번에 만든다 */
  concepts?: Concept[];
  /** 글에 나온 그 회사의 자체 도구·프로그램 — v2 부터. 없으면 화면에서 숨긴다 */
  tools?: ArticleTool[];
  /**
   * "읽은 후에 얻어가는 기획 포인트" — 2~3개. 2026-11-24 이름 통일(overview / concepts / tools / points)로
   * overview.takeaways 에서 여기로 옮겼다. 옮기기 전 글은 overview.takeaways 에 있다 — 읽을 때는 pointsOf() 를 쓴다
   */
  points?: string[];
  /** overview·concepts·tools 를 만든 프롬프트 버전 — 없으면 v1(hyeran/techblog-article-detail-prompt.md) */
  detailPromptVersion?: 2;
  /**
   * overview·concepts·tools·points 를 누가 어떤 모델로 만들었는지 — 2026-12-03 부터 기록.
   * 자동 처리는 by "자동 처리", 손으로 가져온 백필(import-detail-v2)은 넣은 사람 이름. 없으면 기록 전에 만든 글.
   * 다시 백필할 글을 고를 때 쓴다(예: model 이 gemini 로 시작하는 글).
   */
  detailSource?: DetailSource;
  /** 상세 요약을 못 만들었을 때 — 이유·시각·실패 횟수(한도 초과는 세지 않음). 성공하면 지운다. 자동 처리는 3번까지 다시 한다 */
  detailError?: { reason: string; at: string; attempts: number };
}

/** 글 상세 요약을 만든 사람·모델·시각 */
export interface DetailSource {
  /** "자동 처리" 또는 백필한 사람 이름 */
  by: string;
  /** 예: gemini-flash-lite-latest, claude-opus-5.5 */
  model: string;
  /** 만든(넣은) 시각 ISO */
  at: string;
}

/** 기획 포인트 — 새 자리(points)가 없으면 예전 자리(overview.takeaways) */
export const pointsOf = (l: Learning | null | undefined): string[] => l?.points ?? l?.overview?.takeaways ?? [];

/** 글 상세 "한눈에 보기"(overview) — 프롬프트·DB·GA 모두 overview */
export interface Overview {
  /** 무슨 이야기야? */
  what: string;
  /** 왜 했어? */
  why: string;
  /** 어떻게 했어? */
  actions: string;
  /** 어떤 결과가 있었어? */
  results: string;
  /** 예전 자리 — 이제 learning.points. 옮기기 전 글에만 남아 있다(scripts/run/migrate-points.mts) */
  takeaways?: string[];
}

/** 글을 이해하는 데 실제로 필요한 개념 하나 — 사전식 정의가 아니라 이 글 안에서의 쓰임 */
export interface Concept {
  term: string;
  /** 무슨 뜻이에요? — 비전문가가 이해할 수 있는 말 */
  what: string;
  /** 이 글에서 왜 나와요? — 이 글에서 맡은 역할 */
  why: string;
}

/** 그 회사가 직접 만든 도구·프로그램 — 개념 카드가 아니라 각주처럼 짧게 보여 준다 */
export interface ArticleTool {
  name: string;
  /** 누가 무엇을 위해 만들었는지 한 문장 */
  description: string;
}

/** "더 들어가 볼까요?" — articles.reading_guide_json */
export interface ReadingGuide {
  lead: { what: string; why: string; how: string; soWhat: string };
  points: string[];
  sections: GuideSection[];
  terms: { term: string; plain: string }[];
}

export interface GuideSection {
  question: string;
  problem: string;
  paras: string[];
  outcome: string;
  /** 근거 원문 블록 번호 (1부터) */
  blocks: number[];
  terms: string[];
}

export type ArticleStatus = "pending" | "included" | "excluded";

export interface Company {
  id: string;
  name: string;
  color: string;
  blogUrl: string;
  feedUrl: string | null;
  /** 로고를 받을 회사 공식 사이트 — 블로그가 Medium 처럼 플랫폼에 있어 로고가 없을 때 */
  homeUrl?: string;
  /** RSS 가 없는 블로그: 목록 페이지에서 글 링크를 찾는다 */
  listPage?: { url: string; linkPattern: string };
}

export interface ArticleRow {
  id: number;
  companyId: string;
  title: string;
  url: string;
  publishedAt: string;
  contentHtml: string;
  status: ArticleStatus;
  exclusionReason: string | null;
  learning: Learning | null;
  guide: ReadingGuide | null;
  /** 대표 이미지 — 없으면 null (화면이 회사 로고·색으로 대신한다) */
  thumbnail: string | null;
}

/** 직군별 개인화 온보딩 — articles.user_preferences 한 행. 스키마: supabase/schema.sql 5번 */
export type OnboardingStatus = "not_started" | "in_progress" | "completed" | "skipped";
export interface UserPreferences {
  role: string | null;
  interests: string[];
  onboardingStatus: OnboardingStatus;
  onboardingVersion: number;
  onboardingCompletedAt: string | null;
}
