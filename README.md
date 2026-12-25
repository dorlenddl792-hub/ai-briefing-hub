# AI Briefing Hub

100% 무료(API 키·유료 구독 없음) GitHub Actions + GitHub Pages 기반 일일 AI 브리핑 대시보드입니다.

## 주요 특징
- **비용 $0:** OpenAI, Google DeepMind, Google AI, Hugging Face, TechCrunch AI, MIT Tech Review, The Verge AI, Hacker News(AI), arXiv(`cs.AI`, `cs.CL`) 공식 무료 피드만 수집합니다.
- **완전 자동화:** `.github/workflows/daily-ai.yml`이 매일 오전 07:00 KST(22:00 UTC)에 자동 실행되며, Actions 탭에서 언제든 `Run workflow`(`workflow_dispatch`)로 수동 갱신할 수 있습니다.
- **아카이브 지원:** 최신 브리핑(`data/briefing.json`)과 일자별 기록(`data/history/YYYY-MM-DD.json`)을 자동 저장합니다.

## 로컬 실행
```bash
python scripts/fetch_briefing.py
```
