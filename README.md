# 둥실둥실 프론트엔드

React와 Vite로 제작 화면을 제공하고 Vercel에서 정적 사이트를 배포합니다. 운영 호스트의 `/api/*` 요청은 Vercel을 통해 EC2의 Nginx·Gunicorn·Django로 전달됩니다. Django가 브라우저 세션과 CSRF를 확인하고 MySQL, AI Worker, 비공개 S3 결과물을 관리합니다.

## 로컬 실행

Node.js 22.12 이상을 사용합니다.

```bash
npm ci
npm run dev
```

[로컬 프론트엔드](http://localhost:5173)

기본 개발 모드에서는 모의 생성이 동작합니다. 로컬 Django와 연결하려면 `.env.generation.example`을 참고해 `.env.local`에 `VITE_PODCAST_API_BASE_URL=/`를 설정합니다. Vite 프록시는 기본적으로 `http://127.0.0.1:8000`으로 요청을 전달합니다. 개발 서버의 주소가 다르면 `PODCAST_DEV_BACKEND_ORIGIN`에 해당 HTTP 출처를 설정하고 Vite를 재시작합니다.

## Vercel Production과 Preview

1. Vercel에서 `ax-podcast-automation/frontend`를 가져옵니다. 루트는 레포 최상위이고 프리셋은 **Vite**입니다. Node.js 22.x, 설치 `npm ci`, 빌드 `npm run build`, 출력 `dist`를 사용합니다.
2. Vercel의 **Production Branch**를 `main`으로 설정하고, 프로젝트의 Production 도메인이 `ax-podcast-fe.vercel.app`인지 확인합니다.
3. **Settings → Environment Variables → Production**에서 `VITE_PODCAST_API_BASE_URL=/`를 설정합니다. 운영 빌드는 같은 출처의 API를 사용합니다. 백엔드 주소는 `vercel.json`에서 관리합니다. AI 키, DB 비밀번호, AWS 자격 증명은 백엔드 서버에서 관리합니다.

Preview 및 개별 배포 URL에서는 화면과 SPA 라우팅을 검증할 수 있습니다. 운영 API를 포함한 기능은 `https://ax-podcast-fe.vercel.app`에서 확인합니다. 운영 도메인은 Preview에 할당하지 않습니다.

[환경변수 적용 방법](https://vercel.com/docs/environment-variables/managing-environment-variables)

### API 프록시

`vercel.json`은 호스트가 `ax-podcast-fe.vercel.app`일 때만 `/api/*`를 `https://ax-podcast.duckdns.org/api/*`로 전달합니다. Django API 경로 끝의 슬래시를 보존합니다. API와 `/assets/`는 SPA fallback에서 제외됩니다. 따라서 Preview에서 API를 호출하면 Vercel의 404 응답을 받습니다. `/api/*`에는 외부 rewrite 캐시 비활성화와 `no-store` 헤더를 적용합니다.

Django의 `CSRF_TRUSTED_ORIGINS`에 `https://ax-podcast-fe.vercel.app`을 등록합니다. 브라우저는 같은 출처에 요청하므로 해당 프록시 경로에 별도 CORS 허용은 필요 없습니다. `CORS_ALLOWED_ORIGINS`는 허용된 교차 출처 직접 호출에 사용합니다. Django가 발급하는 Secure 세션·CSRF 쿠키는 호스트 전용으로 유지합니다. 배포 후 프록시가 `Set-Cookie`, `Cookie`, `X-CSRFToken`, `Range`를 전달하는지 확인합니다.

[Vercel Rewrite와 캐시](https://vercel.com/docs/routing/rewrites)

### 배포 후 확인

- 운영 도메인에서 `/api/podcasts/session/`이 JSON과 쿠키를 반환하고, Preview에서는 같은 경로가 404인지 확인합니다.
- 기사를 입력한 뒤 생성과 상태 조회가 되는지 확인합니다. 다른 브라우저에서는 같은 작업의 결과 접근이 거부돼야 합니다.
- 결과 화면을 같은 탭에서 새로고침해 대본과 작업이 복원되는지 확인합니다. 브라우저의 임시 초안과 작업 정보가 남아 있어야 합니다.
- MP3 재생·일시 정지·탐색, 문장 강조와 클릭 이동, MP3·TXT 다운로드를 확인합니다. 탐색 시 네트워크 도구에서 `Range`와 `206 Partial Content`를 확인합니다.
- 완료 후 1시간이 지나면 결과 접근이 종료되고 직접 호출한 결과 API가 `410`을 반환하는지 확인합니다.
- 입력 크기 초과·사용량 초과 메시지와 `Retry-After` 동작을 확인합니다. POST 응답을 잃은 경우 재시도는 사용자가 직접 수행하며, 새로고침은 요청을 자동으로 재전송하지 않습니다.

## CI와 로컬 검증

GitHub Actions는 `develop`·`main` 대상 PR과 `develop` 변경에 CI를 실행합니다. GitHub의 브랜치 보호에서 **Frontend CI**를 병합 전 확인으로 지정할 수 있습니다. Vercel 프로젝트의 Git 연결은 별도로 설정합니다.

```bash
npm ci
npm test
npm run lint
npm run build
```

테스트는 모의 API를 사용하며 운영·Preview 호스트의 rewrite 조건과 경로를 확인합니다.
