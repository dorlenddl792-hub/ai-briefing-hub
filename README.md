# 일일 AI 연구·기술 PNG 브리핑 아카이브 (`ai-briefing-hub`)

제미나이 예약 작업(`일일 AI 연구·기술 PNG 브리핑`, 매일 오전 07:00 KST)의 **1080×1920 세로형 인포그래픽 PNG 양식**을 그대로 자동 생성·아카이브하고, GitHub Pages에서 날짜별로 열람·검색·다운로드할 수 있는 무료($0) 허브입니다.

## 아키텍처 ($0 무료 티어)
1. **실시간 무료 AI 소식 수집:** OpenAI, Google DeepMind, Google AI, Hugging Face, TechCrunch AI, MIT Tech Review, The Verge AI, VentureBeat, Simon Willison, Hacker News, arXiv(`cs.AI`, `cs.CL`) 무료 피드에서 최근 24~72시간 신규 발표·논문 수집
2. **제미나이 무료 티어 생성 (`gemini-4-hydrogen`):** [prompts/daily_briefing_prompt.txt](./prompts/daily_briefing_prompt.txt) 원본 양식과 직전 5일 중복 제외 규칙을 적용해 4개 카드 맞춤형 SVG/HTML 인포그래픽과 하단 검증 조건 생성
3. **1080×1920 단일 페이지 PNG 렌더링:** `Noto Sans CJK KR` + `WeasyPrint` 1페이지 PDF + `pypdfium2 (scale=2)` + 여백/푸터 간격 자동 QA
4. **GitHub Pages 아카이브:** 날짜별 PNG/HTML 전환 보기, 확대(Lightbox), PNG 저장, 키워드 검색, 즐겨찾기 지원

## 최초 1회 설정 (매일 자동 생성 활성화)
Google AI Studio(https://aistudio.google.com/apikey)에서 무료 `GEMINI_API_KEY`를 발급한 뒤 저장소 Secret으로 등록하면 매일 오전 07:00 KST에 자동 생성됩니다.
```powershell
gh secret set GEMINI_API_KEY --repo dorlenddl792-hub/ai-briefing-hub
```
